// Stands in for the browser's mouse capture, which needs a real mouse. Injected before the page loads.
window.pageErrors = [];
addEventListener("error", (event) => pageErrors.push(event.message));
addEventListener("unhandledrejection", (event) => pageErrors.push(String(event.reason)));
addEventListener("securitypolicyviolation", (event) => pageErrors.push(`blocked: ${event.blockedURI}`));

const realMatchMedia = window.matchMedia.bind(window);
window.matchMedia = (query) => query.includes("any-pointer") ? { matches: true } : realMatchMedia(query);

// The answers come as the Pointer Lock 2.0 draft sends them: in a later task, the event first and the
// promise's settlement after it, in the same task.
window.fakeMouse = {
  /**
   * "raw", "option refused", "option unknown", "capture refused", "never answers",
   * or "held": each request waits until the test answers it by its number.
   */
  mode: "raw",
  /** True: requestPointerLock returns nothing, as in browsers without the promise; events answer. */
  events: false,
  lockedElement: null,
  delayUnlock: false,
  /** How many times the page has asked to give the capture back. */
  exits: 0,
  /** Every request made, in order: whether it asked for raw movement, and, when held, its answers. */
  requests: [],
  setLock(element) {
    this.lockedElement = element;
    document.dispatchEvent(new Event("pointerlockchange"));
  },
  grant(number) {
    const request = this.requests[number];
    setTimeout(() => {
      this.setLock(request.element);
      request.resolve?.();
    }, 0);
  },
  refuse(number, errorName) {
    const request = this.requests[number];
    setTimeout(() => {
      document.dispatchEvent(new Event("pointerlockerror"));
      request.reject?.(new DOMException("refused", errorName));
    }, 0);
  },
  /** A rejection with no event, as some browsers send. */
  rejectOnly(number, errorName) {
    const request = this.requests[number];
    setTimeout(() => request.reject(new DOMException("refused", errorName)), 0);
  },
  /** Event mode: the browser hands over the mouse, announced by the event alone. */
  grantByEvent() {
    const { element } = this.requests[this.requests.length - 1];
    setTimeout(() => this.setLock(element), 0);
  },
  refuseByEventOnly() {
    document.dispatchEvent(new Event("pointerlockerror"));
  },
};
Object.defineProperty(document, "pointerLockElement", { get: () => fakeMouse.lockedElement });
Element.prototype.requestPointerLock = function (options) {
  // Reading the option is what tells the page that the browser knows it.
  const wantsRaw = fakeMouse.mode !== "option unknown" && Boolean(options?.unadjustedMovement);
  const request = { element: this, wantsRaw };
  fakeMouse.requests.push(request);
  if (fakeMouse.events) return undefined;
  const number = fakeMouse.requests.length - 1;
  const answer = new Promise((resolve, reject) => Object.assign(request, { resolve, reject }));
  if (fakeMouse.mode === "held" || fakeMouse.mode === "never answers") return answer;
  if (fakeMouse.mode === "capture refused") {
    fakeMouse.refuse(number, "NotAllowedError");
  } else if (wantsRaw && fakeMouse.mode === "option refused") {
    fakeMouse.refuse(number, "NotSupportedError");
  } else {
    fakeMouse.grant(number);
  }
  return answer;
};
Document.prototype.exitPointerLock = () => {
  fakeMouse.exits += 1;
  if (fakeMouse.lockedElement === null || fakeMouse.delayUnlock) return; // the draft: nothing held, nothing to do
  setTimeout(() => fakeMouse.setLock(null), 0);
};
