// Stands in for the browser's mouse capture, which needs a real mouse. Injected before the page loads.
window.pageErrors = [];
addEventListener("error", (event) => pageErrors.push(event.message));
addEventListener("unhandledrejection", (event) => pageErrors.push(String(event.reason)));
addEventListener("securitypolicyviolation", (event) => pageErrors.push(`blocked: ${event.blockedURI}`));

const realMatchMedia = window.matchMedia.bind(window);
window.matchMedia = (query) => query.includes("any-pointer") ? { matches: true } : realMatchMedia(query);

window.fakeMouse = {
  /** "raw", "option refused", "option unknown", "capture refused" or "never answers" */
  mode: "raw",
  lockedElement: null,
  delayUnlock: false,
  setLock(element) {
    this.lockedElement = element;
    document.dispatchEvent(new Event("pointerlockchange"));
  },
};
Object.defineProperty(document, "pointerLockElement", { get: () => fakeMouse.lockedElement });
Element.prototype.requestPointerLock = async function (options) {
  if (fakeMouse.mode === "never answers") return new Promise(() => {});
  if (fakeMouse.mode === "capture refused") throw new DOMException("refused", "NotAllowedError");
  // Reading the option is what tells the page that the browser knows it.
  const wantsRaw = fakeMouse.mode !== "option unknown" && options?.unadjustedMovement;
  if (wantsRaw && fakeMouse.mode === "option refused") {
    throw new DOMException("no raw movement", "NotSupportedError");
  }
  fakeMouse.setLock(this);
};
Document.prototype.exitPointerLock = () => { if (!fakeMouse.delayUnlock) fakeMouse.setLock(null); };
