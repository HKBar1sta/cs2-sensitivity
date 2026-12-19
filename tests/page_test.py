"""Runs scenario.js on the page in the system's WebKit and takes screenshots.

Usage: page_test.py <page address> <window width> <screenshot folder>
"""
import json
import sys
from pathlib import Path

import gi

gi.require_version("Gtk", "3.0")
gi.require_version("WebKit2", "4.1")
from gi.repository import GLib, Gtk, WebKit2  # noqa: E402

TIMEOUT_MS = 60_000
TESTS = Path(__file__).parent


class PageTest:
    def __init__(self, address: str, width: int, shots: Path) -> None:
        self.width, self.shots = width, shots
        self.failures: list[str] = ["the page did not finish in time"]
        content = WebKit2.UserContentManager()
        content.add_script(WebKit2.UserScript(
            (TESTS / "fake-mouse.js").read_text(),
            WebKit2.UserContentInjectedFrames.TOP_FRAME,
            WebKit2.UserScriptInjectionTime.START, None, None))
        # Ephemeral: a disk cache kept between runs once served the page's old scripts to this check.
        self.view = WebKit2.WebView(user_content_manager=content, is_ephemeral=True)
        # An off-screen window has no OpenGL, and WebKit stops with an error if it looks for it.
        self.view.get_settings().set_hardware_acceleration_policy(WebKit2.HardwareAccelerationPolicy.NEVER)
        window = Gtk.OffscreenWindow()
        window.set_default_size(width, 900)
        window.add(self.view)
        window.show_all()
        self.view.connect("load-changed", self.on_load)
        self.view.load_uri(address)
        GLib.timeout_add(TIMEOUT_MS, Gtk.main_quit)

    def on_load(self, _view, event) -> None:
        if event == WebKit2.LoadEvent.FINISHED:
            GLib.timeout_add(1000, lambda: self.snapshot("start", self.run_scenario))

    def snapshot(self, name: str, then) -> bool:
        def taken(view, result) -> None:
            view.get_snapshot_finish(result).write_to_png(str(self.shots / f"{name}-{self.width}.png"))
            then()
        self.view.get_snapshot(WebKit2.SnapshotRegion.FULL_DOCUMENT, WebKit2.SnapshotOptions.NONE, None, taken)
        return False  # GLib: do not repeat

    def run_scenario(self) -> None:
        def finished(view, result) -> None:
            try:
                self.failures = json.loads(view.call_async_javascript_function_finish(result).to_string())
            except GLib.Error as error:
                self.failures = [f"the scenario stopped: {error.message}"]
            self.snapshot("result", Gtk.main_quit)
        self.view.call_async_javascript_function(
            (TESTS / "scenario.js").read_text(), -1, None, None, None, None, finished)


def main() -> None:
    test = PageTest(sys.argv[1], int(sys.argv[2]), Path(sys.argv[3]))
    Gtk.main()
    for failure in test.failures:
        print(f"FAILED at width {test.width}: {failure}")
    sys.exit(1 if test.failures else 0)


if __name__ == "__main__":
    main()
