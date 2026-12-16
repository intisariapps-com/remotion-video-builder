"""Fail-fast security sterility guard for the PUBLIC showcase repository."""
from pathlib import Path
import json

REPO_ROOT = Path(__file__).resolve().parent.parent

FORBIDDEN_PATHS = (
    "SKILL.md",
    "CHANGELOG.md",
    "assets/template",
    "references",
    "scripts",
    "build_release_zip.bat",
    "Agent.md",
    "memory",
    ".agents",
)


def test_public_repo_contains_zero_pro_skill_files() -> None:
    """Block any accidental commit of proprietary skill code into the PUBLIC showcase repo."""
    for rel in FORBIDDEN_PATHS:
        target = REPO_ROOT / rel
        assert not target.exists(), f"SECURITY BLOCK: Proprietary file/dir `{rel}` must NEVER exist in PUBLIC repo!"


def test_public_showcase_has_no_free_skill_zip_links() -> None:
    html = (REPO_ROOT / "docs" / "index.html").read_text(encoding="utf-8")
    readme = (REPO_ROOT / "README.md").read_text(encoding="utf-8")
    modes_raw = (REPO_ROOT / "docs" / "data" / "modes.json").read_text(encoding="utf-8")

    for name, content in (("docs/index.html", html), ("README.md", readme), ("docs/data/modes.json", modes_raw)):
        assert "remotion-video-builder-v" not in content, f"Free skill ZIP link leaked in {name}"
        assert "/releases/latest" not in content, f"Latest skill release link leaked in {name}"


def test_three_modes_and_mobile_android_ux_present() -> None:
    payload = json.loads((REPO_ROOT / "docs" / "data" / "modes.json").read_text(encoding="utf-8"))
    modes = payload["modes"]
    assert [m["id"] for m in modes] == ["illustrated", "svg-rig", "programmatic"]

    css = (REPO_ROOT / "docs" / "assets" / "showcase.css").read_text(encoding="utf-8")
    assert "repeat(3, minmax(0, 1fr))" in css
    assert "position: static" in css

    wf = (REPO_ROOT / ".github" / "workflows" / "deploy-pages.yml").read_text(encoding="utf-8")
    assert "needs: build" in wf
    assert "actions/upload-pages-artifact@v4" in wf
    assert "actions/deploy-pages@v4" in wf
