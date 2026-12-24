import importlib.util
import io
import json
from pathlib import Path
import tarfile
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("hosting", Path(__file__).with_name("publish-edition.py"))
hosting = importlib.util.module_from_spec(spec)
spec.loader.exec_module(hosting)


class EditionHostingTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)

    def run_metadata(self, edition):
        return {"id": 123, "run_number": 10, "status": "completed", "conclusion": "success",
                "head_branch": "main", "path": ".github/workflows/" + hosting.EDITIONS[edition].get("workflows", ["pages.yml"])[0],
                "repository": {"full_name": "emmettl/" + edition}, "event": "push",
                "head_sha": "a" * 40, "html_url": "https://github.com/emmettl/" + edition + "/actions/runs/123"}

    def archive(self, edition, extra=None, observed=False):
        files = {"index.html": b"<html>edition</html>", "assets/index-BC56FVMz.js": b"export {}"}
        files.update({name: b"{}" for name in hosting.EDITIONS[edition]["required"]})
        if edition == "manifest":
            files["data/demo-study.json"] = json.dumps({"source": {
                "evidence": "observed" if observed else "synthetic", "publication": "synthetic-only"
            }}).encode()
        path = self.root / "artifact.tar"
        with tarfile.open(path, "w") as tar:
            for name, value in files.items():
                member = tarfile.TarInfo("./" + name)
                member.size = len(value)
                tar.addfile(member, io.BytesIO(value))
            if extra is not None:
                tar.addfile(extra, io.BytesIO(b"x" * extra.size) if extra.isfile() else None)
        return path

    def test_all_editions_preserve_payload_and_provenance(self):
        for edition in hosting.EDITIONS:
            with self.subTest(edition=edition):
                publisher = hosting.Publisher(edition)
                destination = self.root / edition
                release = publisher.stage_artifact(self.archive(edition), destination, self.run_metadata(edition))
                self.assertEqual((destination / edition / "assets/index-BC56FVMz.js").read_bytes(), b"export {}")
                self.assertEqual(json.loads((destination / edition / "_release.json").read_text()), release)
                self.assertEqual(release["repository"], "emmettl/" + edition)
                headers = (destination / "_headers").read_text()
                self.assertIn(f"/{edition}/assets/*\n  Cache-Control: public, max-age=31536000, immutable", headers)
                self.assertNotIn("noindex", headers)

    def test_workflow_and_repository_gates(self):
        publisher = hosting.Publisher("allchange")
        run = self.run_metadata("allchange")
        for field, value in [("status", "in_progress"), ("conclusion", "failure"), ("head_branch", "feature"),
                             ("path", ".github/workflows/checks.yml"), ("event", "pull_request"),
                             ("repository", {"full_name": "emmettl/correspondances"})]:
            with self.subTest(field=field), self.assertRaises(ValueError):
                publisher.validate_run({**run, field: value})
        self.assertTrue(publisher.is_superseded(run, {**run, "id": 124, "run_number": 11}))
        self.assertFalse(publisher.is_superseded(run, run))
        with self.assertRaises(KeyError):
            hosting.Publisher("local-express")

    def test_luft_daily_pages_runs_share_release_order(self):
        publisher = hosting.Publisher("luft")
        run = self.run_metadata("luft")
        daily = {**run, "id": 124, "run_number": 1, "path": ".github/workflows/daily-feed.yml", "event": "schedule"}
        publisher.validate_run(daily)
        self.assertTrue(publisher.is_superseded(run, daily))
        self.assertFalse(publisher.is_superseded(daily, run))
        unrelated = {**daily, "id": 125, "path": ".github/workflows/cloudflare.yml"}
        with patch.object(hosting, "github_json", return_value={"workflow_runs": [unrelated, daily, run]}):
            self.assertEqual(publisher.latest_successful_run(), daily)
        with self.assertRaises(ValueError):
            hosting.Publisher("allchange").validate_run({**daily, "repository": {"full_name": "emmettl/allchange"}})

    def test_archive_rejects_unsafe_foreign_reserved_and_unhashed_files(self):
        publisher = hosting.Publisher("allchange")
        for name in ["../escape", "/absolute", "dir\\escape", "_headers", "_redirects", "_release.json",
                     "_worker.js", "index.html", "data/swiss-rail-morning.json", "assets/config.json"]:
            with self.subTest(name=name), self.assertRaises(ValueError):
                publisher.stage_artifact(self.archive("allchange", tarfile.TarInfo(name)), self.root / "output", self.run_metadata("allchange"))
            self.assertFalse((self.root / "output").exists())
        member = tarfile.TarInfo("link")
        member.type = tarfile.SYMTYPE
        member.linkname = "../escape"
        with self.assertRaises(ValueError):
            publisher.stage_artifact(self.archive("allchange", member), self.root / "output", self.run_metadata("allchange"))

    def test_luft_accepts_compiled_chunks_and_rejects_other_data(self):
        publisher = hosting.Publisher("luft")
        member = tarfile.TarInfo("data/chunk-143.json.gz.bin")
        member.size = 1
        publisher.stage_artifact(self.archive("luft", member), self.root / "valid", self.run_metadata("luft"))
        for name in ["data/raw-traces.json", "data/chunk-144.json", "data/foreign/manifest.json"]:
            with self.subTest(name=name), self.assertRaisesRegex(ValueError, "Unapproved edition data"):
                publisher.stage_artifact(self.archive("luft", tarfile.TarInfo(name)), self.root / "invalid", self.run_metadata("luft"))

    def test_pfad_accepts_versioned_chunks_and_rejects_sources_and_unversioned_data(self):
        publisher = hosting.Publisher("pfad")
        for name in ["manifest.json", "nodes-000-abcdef123456.bin.gz.bin", "edges-001-abcdef123456.bin.gz.bin",
                     "geometry-005-abcdef123456.bin.gz.bin", "evidence-abcdef123456.json.gz.bin"]:
            member = tarfile.TarInfo("data/pfad/ch-20260929-abcdef123456/" + name)
            member.size = 1
            publisher.stage_artifact(self.archive("pfad", member), self.root / name, self.run_metadata("pfad"))
        for name in ["data/pfad/source.osm.pbf", "data/pfad/ch-latest/manifest.json",
                     "data/pfad/ch-20260929-abcdef123456/raw.json", "data/pfad/geometry.bin.gz"]:
            with self.subTest(name=name), self.assertRaisesRegex(ValueError, "Unapproved edition data"):
                publisher.stage_artifact(self.archive("pfad", tarfile.TarInfo(name)), self.root / "invalid", self.run_metadata("pfad"))

    def test_underfall_accepts_dated_study_directories_and_rejects_other_data(self):
        publisher = hosting.Publisher("underfall")
        for name in ["data/bristol-water/manifest.json", "data/avon-2026-09-11/levels.json",
                     "data/west-of-england-bus-day/2026-09-17/packs/FBRI/part-0.json.gz", "data/library/coverage/2026-09-14.json"]:
            member = tarfile.TarInfo(name)
            member.size = 1
            publisher.stage_artifact(self.archive("underfall", member), self.root / name.replace("/", "_"), self.run_metadata("underfall"))
        for name in ["data/work/raw.parquet", "data/../escape.json", "data/bristol-feed-health.parquet", "data/keys/bods.txt"]:
            with self.subTest(name=name), self.assertRaises(ValueError):
                publisher.stage_artifact(self.archive("underfall", tarfile.TarInfo(name)), self.root / "invalid", self.run_metadata("underfall"))
        with self.assertRaises(ValueError):
            publisher.validate_run(self.run_metadata("underfall") | {"path": ".github/workflows/pages.yml"})

    def test_manifest_stays_synthetic_only(self):
        with self.assertRaisesRegex(ValueError, "synthetic fixture"):
            hosting.Publisher("manifest").stage_artifact(self.archive("manifest", observed=True), self.root / "output", self.run_metadata("manifest"))
        self.assertFalse((self.root / "output").exists())

    def test_file_size_and_count_limits(self):
        archive = self.archive("allchange")
        for key, limit in [("MAX_FILE_BYTES", 1), ("MAX_FILES", 4)]:
            with patch.object(hosting, key, limit), self.assertRaises(ValueError):
                hosting.Publisher("allchange").stage_artifact(archive, self.root / "output", self.run_metadata("allchange"))

    def test_pfad_verifies_both_addresses_for_each_release(self):
        publisher = hosting.Publisher("pfad")
        release = {"run_id": 123}
        output = self.root / "output"
        with patch.object(publisher, "verify_url") as verify:
            publisher.verify_deployment(release, output)
        self.assertEqual([call.args[2] for call in verify.call_args_list],
                         ["https://motionstudies.app/pfad/", "https://pfad.motionstudies.app/"])

    def test_zenit_is_bounded_to_its_audited_releases_and_verifies_both_addresses(self):
        publisher = hosting.Publisher("zenit")
        destination = self.root / "zenit"
        publisher.stage_artifact(self.archive("zenit"), destination, self.run_metadata("zenit"))
        member = tarfile.TarInfo("data/stellar/hyg-v44-bright-d874dfa7da5f.json")
        member.size = 1
        publisher.stage_artifact(self.archive("zenit", member), self.root / "stellar", self.run_metadata("zenit"))
        member = tarfile.TarInfo("data/orbital/iss-b1c62cd01d58.json")
        member.size = 1
        publisher.stage_artifact(self.archive("zenit", member), self.root / "iss", self.run_metadata("zenit"))
        member = tarfile.TarInfo("data/orbital/cohorts-8ceb46133139.json")
        member.size = 1
        publisher.stage_artifact(self.archive("zenit", member), self.root / "cohorts", self.run_metadata("zenit"))
        member = tarfile.TarInfo("data/orbital/window-56773faa0a8b.json")
        member.size = 1
        publisher.stage_artifact(self.archive("zenit", member), self.root / "window", self.run_metadata("zenit"))
        for filename in ["constellation-d909e54f48fb.json", "constellation-fecda3965828.json", "constellation-005f4ac83fc1.json", "crowd-35cdaad06166.json"]:
            member = tarfile.TarInfo("data/orbital/" + filename)
            member.size = 1
            publisher.stage_artifact(self.archive("zenit", member), self.root / filename, self.run_metadata("zenit"))
        for name in ["data/raw-gp.json", "data/hyg.csv", "data/keys.json", "data/foreign/manifest.json", "data/stellar/hyg_v44.csv.gz", "data/stellar/hyg-v44-bright-latest.json", "data/stellar/hyg-v42-bright-abcdef123456.json", "data/orbital/gp.json", "data/orbital/iss-latest.json", "data/orbital/stations-abcdef123456.json", "data/orbital/cohorts-latest.json", "data/orbital/crowd-latest.json", "data/orbital/raw-stations-gp.json", "data/orbital/window-latest.json", "data/orbital/window-56773faa0a8b-extra.json", "data/orbital/window-56773faa0a8.json", "data/orbital/constellation-latest.json", "data/orbital/constellation-fecda396582.json", "data/orbital/constellation-fecda3965828-extra.json", "data/orbital/raw-starlink.json", "data/orbital/constellation-FECDA3965828.json"]:
            with self.subTest(name=name), self.assertRaisesRegex(ValueError, "Unapproved edition data"):
                publisher.stage_artifact(self.archive("zenit", tarfile.TarInfo(name)), self.root / "invalid", self.run_metadata("zenit"))
        with patch.object(publisher, "verify_url") as verify:
            publisher.verify_deployment({"run_id": 123}, destination / "zenit")
        self.assertEqual([call.args[2] for call in verify.call_args_list],
                         ["https://motionstudies.app/zenit/", "https://zenit.motionstudies.app/"])

    def test_live_verification_rejects_stale_release_bad_cache_and_noindex(self):
        publisher = hosting.Publisher("allchange")
        output = self.root / "output"
        (output / "assets").mkdir(parents=True)
        (output / "assets/index-BC56FVMz.js").write_text("export {}")
        release = {"run_id": 123}

        def response_for(request, **kwargs):
            response = io.BytesIO(json.dumps(release).encode())
            cache = "public, max-age=0, must-revalidate"
            if "/assets/" in request.full_url:
                cache = "public, max-age=31536000, immutable"
            elif request.full_url.endswith("_release.json"):
                cache = "no-cache"
            response.headers = {"Cache-Control": cache, "X-Motion-Studies-Hosting": "cloudflare-static", **overrides}
            return response

        overrides = {}
        with patch.object(hosting.urllib.request, "urlopen", side_effect=response_for):
            publisher.verify_deployment(release, output)
        for overrides in [{"Cache-Control": "public, max-age=600"}, {"X-Robots-Tag": "noindex"}, {"X-Motion-Studies-Hosting": "proxy"}]:
            with patch.object(hosting.urllib.request, "urlopen", side_effect=response_for), patch.object(hosting.time, "sleep"), self.assertRaises(ValueError):
                publisher.verify_deployment(release, output)
        overrides = {}
        with patch.object(hosting.urllib.request, "urlopen", side_effect=response_for), patch.object(hosting.time, "sleep"), self.assertRaises(ValueError):
            publisher.verify_deployment({"run_id": 999}, output)


if __name__ == "__main__":
    unittest.main()
