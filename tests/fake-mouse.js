// Stands in for the browser's mouse capture, which needs a real mouse. Injected before the page loads.
window.pageErrors = [];
addEventListener("error", (event) => pageErrors.push(event.message));
addEventListener("unhandledrejection", (event) => pageErrors.push(String(event.reason)));
addEventListener("securitypolicyviolation", (event) => pageErrors.push(`blocked: ${event.blockedURI}`));

const realMatchMedia = window.matchMedia.bind(window);
window.matchMedia = (query) => query.includes("any-pointer") ? { matches: true } : realMatchMedia(query);

window.fakeMouse = {
  /**
   * "raw", "option refused", "option unknown", "capture refused", "never answers",
   * "error event only", or "held": each request waits until the test answers it by its number.
   */
  mode: "raw",
  lockedElement: null,
  delayUnlock: false,
  /** Every request made, in order: whether it asked for raw movement, and, when held, its answers. */
  requests: [],
  setLock(element) {
    this.lockedElement = element;
    document.dispatchEvent(new Event("pointerlockchange"));
  },
  grant(number) {
    const request = this.requests[number];
    this.setLock(request.element);
    request.resolve();
  },
  refuse(number, errorName) {
    this.requests[number].reject(new DOMException("refused", errorName));
  },
  refuseByEventOnly() {
    document.dispatchEvent(new Event("pointerlockerror"));
  },
};
Object.defineProperty(document, "pointerLockElement", { get: () => fakeMouse.lockedElement });
Element.prototype.requestPointerLock = async function (options) {
  // Reading the option is what tells the page that the browser knows it.
  const wantsRaw = fakeMouse.mode !== "option unknown" && Boolean(options?.unadjustedMovement);
  const request = { element: this, wantsRaw };
  fakeMouse.requests.push(request);
  if (fakeMouse.mode === "held") {
    return new Promise((resolve, reject) => Object.assign(request, { resolve, reject }));
  }
  if (fakeMouse.mode === "never answers") return new Promise(() => {});
  if (fakeMouse.mode === "error event only") {
    setTimeout(() => document.dispatchEvent(new Event("pointerlockerror")), 0);
    return new Promise(() => {});
  }
  if (fakeMouse.mode === "capture refused") throw new DOMException("refused", "NotAllowedError");
  if (wantsRaw && fakeMouse.mode === "option refused") {
    throw new DOMException("no raw movement", "NotSupportedError");
  }
  fakeMouse.setLock(this);
};
Document.prototype.exitPointerLock = () => { if (!fakeMouse.delayUnlock) fakeMouse.setLock(null); };
