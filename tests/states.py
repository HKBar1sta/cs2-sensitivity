"""Pictures every state of the page (the design brief's step 2) under the fixtures of DESIGN.md's
decision 7, and records each picture's widths so that sideways overflow shows in figures.

Usage: states.py <page address> <picture folder> <width> [height]

Pictures are named <state>--<fixture>[--<variant>]--<width>[x<height>].png. Each one's line in
<picture folder>/overflow.txt gives scrollWidth (sw) and innerWidth (iw); a fixed screen's own
scrolling width is given as capture-sw against capture-cw.
"""
import json
import sys
from pathlib import Path

import gi

gi.require_version("Gtk", "3.0")
gi.require_version("WebKit2", "4.1")
from gi.repository import GLib, Gtk, WebKit2  # noqa: E402

TESTS = Path(__file__).parent
FAKE_MOUSE = (TESTS / "fake-mouse.js").read_text()
STATE_SCRIPT = (TESTS / "states.js").read_text()
TIMEOUT_MS = 20_000

# Decision 7: states are made by fixtures, not by width.
FIXTURES = {
    "capable": FAKE_MOUSE,
    "touch-only": FAKE_MOUSE + "\nwindow.matchMedia = ((real) => (query) =>"
                  " query.includes('any-pointer') ? { matches: false } : real(query))(window.matchMedia);",
    "no-capture-api": FAKE_MOUSE + "\ndelete Element.prototype.requestPointerLock;",
    "no-javascript": None,
}

# WCAG 1.4.12: a reader's own spacing, all at once.
TEXT_SPACING = """* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }
p, li { margin-bottom: 2em !important; }"""
# The fallback face alone, as a cold load would show it before the web font arrives.
FALLBACK_ONLY = """* { font-family: "Schibsted Grotesk fallback", system-ui, sans-serif !important; }"""
VARIANTS = {"text-spacing": TEXT_SPACING, "fallback-font": FALLBACK_ONLY}

CAPTURE_STATES = {"capture-waiting", "capture-placing", "capture-sliding"}
RESULT_STATES = [
    "run-counted", "run-not-counted", "run-stopped", "capture-refused",
    "result-two-runs", "result-three-agree", "result-four-runs", "result-differ-margin",
    "result-differ-off-axis", "result-above-8", "result-not-raw", "result-set-aside",
    "result-no-common", "result-three-decimals", "result-five-characters",
]


def jobs(height: int) -> list[tuple[str, str, str]]:
    """(state, fixture, variant) for one window size."""
    if height != 900:  # the short window: only the capture screen needs it
        return [(state, "capable", "") for state in sorted(CAPTURE_STATES)]
    listed = [("first-screen", fixture, "") for fixture in FIXTURES]
    listed += [(state, "capable", "") for state in [
        "start-disabled", "distance-error", "distance-other", "target-empty", "target-out-of-range",
        *sorted(CAPTURE_STATES), *RESULT_STATES]]
    for variant in VARIANTS:
        listed += [("first-screen", "capable", variant), ("result-three-agree", "capable", variant),
                   ("capture-sliding", "capable", variant)]
    return listed


class StatePictures:
    def __init__(self, address: str, folder: Path, width: int, height: int) -> None:
        self.address, self.folder, self.width, self.height = address, folder, width, height
        self.queue = jobs(height)
        self.lines: list[str] = []
        self.failures: list[str] = []
        self.window = Gtk.OffscreenWindow()
        self.window.set_default_size(width, height)
        self.view = None
        self.next_job()

    def next_job(self) -> bool:
        if not self.queue:
            Gtk.main_quit()
            return False
        self.state, self.fixture, self.variant = self.queue.pop(0)
        content = WebKit2.UserContentManager()
        script = FIXTURES[self.fixture]
        if script:
            content.add_script(WebKit2.UserScript(
                script, WebKit2.UserContentInjectedFrames.TOP_FRAME,
                WebKit2.UserScriptInjectionTime.START, None, None))
        if self.variant:
            content.add_style_sheet(WebKit2.UserStyleSheet(
                VARIANTS[self.variant], WebKit2.UserContentInjectedFrames.TOP_FRAME,
                WebKit2.UserStyleLevel.USER, None, None))
        if self.view is not None:
            self.window.remove(self.view)
        self.view = WebKit2.WebView(user_content_manager=content, is_ephemeral=True)
        settings = self.view.get_settings()
        # An off-screen window has no OpenGL, and WebKit stops with an error if it looks for it.
        settings.set_hardware_acceleration_policy(WebKit2.HardwareAccelerationPolicy.NEVER)
        # Off entirely: with only the page's scripts off, WebKit still counts scripting as on and
        # hides <noscript>. The page's widths then come from the picture itself.
        settings.set_enable_javascript(self.fixture != "no-javascript")
        self.window.add(self.view)
        self.window.show_all()
        self.done = False
        self.view.connect("load-changed", self.on_load)
        self.view.load_uri(self.address)
        self.timer = GLib.timeout_add(TIMEOUT_MS, self.on_timeout)
        return False

    def name(self) -> str:
        size = f"{self.width}" if self.height == 900 else f"{self.width}x{self.height}"
        parts = [self.state, self.fixture] + ([self.variant] if self.variant else []) + [size]
        return "--".join(parts)

    def on_timeout(self) -> bool:
        self.timer = None  # returning False removes it
        self.failures.append(f"{self.name()}: did not finish in time")
        self.finish_job()
        return False

    def on_load(self, _view, event) -> None:
        if event == WebKit2.LoadEvent.FINISHED:
            GLib.timeout_add(900, self.run_state)  # the web font and the opening

    def run_state(self) -> bool:
        if self.fixture == "no-javascript":
            self.view.get_snapshot(WebKit2.SnapshotRegion.FULL_DOCUMENT, WebKit2.SnapshotOptions.NONE,
                                   None, self.on_snapshot, None)
            return False
        script = f"const stateName = {json.dumps(self.state)};\n{STATE_SCRIPT}"
        self.view.call_async_javascript_function(script, -1, None, None, None, None, self.on_state)
        return False

    def on_state(self, view, result) -> None:
        try:
            figures = json.loads(view.call_async_javascript_function_finish(result).to_string())
        except GLib.Error as error:
            self.failures.append(f"{self.name()}: {error.message}")
            self.finish_job()
            return
        region = (WebKit2.SnapshotRegion.VISIBLE if self.state in CAPTURE_STATES
                  else WebKit2.SnapshotRegion.FULL_DOCUMENT)
        view.get_snapshot(region, WebKit2.SnapshotOptions.NONE, None, self.on_snapshot, figures)

    def on_snapshot(self, view, result, figures) -> None:
        picture = view.get_snapshot_finish(result)
        picture.write_to_png(str(self.folder / f"{self.name()}.png"))
        if figures is None:  # no JavaScript: the full-page picture is as wide as the page
            figures = {"sw": picture.get_width(), "iw": self.width, "captureSw": None, "errors": []}
        line = f"{self.name()}.png sw={figures['sw']} iw={figures['iw']}"
        if figures["captureSw"] is not None:
            line += f" capture-sw={figures['captureSw']} capture-cw={figures['captureCw']}"
        overflow = figures["sw"] > figures["iw"] or (
            figures["captureSw"] is not None and figures["captureSw"] > figures["captureCw"])
        line += " OVERFLOW" if overflow else " ok"
        self.lines.append(line)
        if overflow:
            self.failures.append(f"{self.name()}: scrolls sideways")
        self.failures += [f"{self.name()}: page error: {error}" for error in figures["errors"]]
        self.finish_job()

    def finish_job(self) -> None:
        if self.done:
            return
        self.done = True
        if self.timer is not None:
            GLib.source_remove(self.timer)
            self.timer = None
        GLib.idle_add(self.next_job)


def main() -> None:
    address, folder, width = sys.argv[1], Path(sys.argv[2]), int(sys.argv[3])
    height = int(sys.argv[4]) if len(sys.argv) > 4 else 900
    folder.mkdir(parents=True, exist_ok=True)
    pictures = StatePictures(address, folder, width, height)
    Gtk.main()
    with (folder / "overflow.txt").open("a", encoding="utf-8") as record:
        record.write("".join(f"{line}\n" for line in pictures.lines))
    for failure in pictures.failures:
        print(f"FAILED: {failure}")
    print(f"{len(pictures.lines)} pictures at {width}x{height}")
    sys.exit(1 if pictures.failures else 0)


if __name__ == "__main__":
    main()
