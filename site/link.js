const serviceId = /^[a-z][a-z0-9-]{0,79}$/;
const release = /^(?:0|[1-9]\d{0,8})(?:\.(?:0|[1-9]\d{0,8})){2}$/;

// All paths come from the rendered catalog, never from a URL or message.
export function installationPath({ id, version }) {
  if (typeof id !== "string" || !serviceId.test(id)) {
    throw new Error("Invalid service ID.");
  }
  if (version === "") {
    return id === "cloudflare-sync"
      ? "/admin?tab=cloud"
      : "/admin?tab=services&bundle=" + id;
  }
  if (typeof version !== "string" || !release.test(version)) {
    throw new Error("Invalid service version.");
  }
  return `/admin?tab=services&plugin=${id}&version=${version}&repo=official`;
}

function webOrigin(origin) {
  try {
    const url = new URL(origin);
    return (
      (url.protocol === "https:" || url.protocol === "http:") &&
      url.origin === origin
    );
  } catch {
    return false;
  }
}

// Only the tab that opened this page can receive a selection. The initial
// handshake is public. Once bound, constrain the destination to that origin.
export function connectToOpener(browser, onState) {
  const parent = browser.opener;
  if (browser.location.hash !== "#streamer" || !parent || parent.closed)
    return () => false;

  let origin;
  let timeout;
  let pendingFallback;
  const connected = () => browser.opener === parent && !parent.closed;
  function detach() {
    browser.removeEventListener("message", receive);
    browser.clearTimeout(timeout);
    origin = undefined;
  }
  function fail() {
    detach();
    onState("offline");
    pendingFallback?.();
    pendingFallback = undefined;
  }
  function receive(event) {
    if (
      event.source !== parent ||
      !connected() ||
      !event.data ||
      typeof event.data !== "object" ||
      Object.keys(event.data).length !== 1
    )
      return;
    if (
      !origin &&
      event.data.type === "streamerai.marketplace.bound" &&
      webOrigin(event.origin)
    ) {
      origin = event.origin;
      onState("linked");
    } else if (
      pendingFallback &&
      origin === event.origin &&
      event.data.type === "streamerai.marketplace.accepted"
    ) {
      detach();
      pendingFallback = undefined;
      onState("accepted");
      browser.close();
    }
  }

  browser.addEventListener("message", receive);
  try {
    parent.postMessage({ type: "streamerai.marketplace.ready" }, "*");
  } catch {
    detach();
  }

  // A stale tab, blocked popup or slow response must leave a usable fallback.
  return (service, onLost) => {
    if (pendingFallback) return true;
    if (!origin) return false;
    const path = installationPath(service);
    pendingFallback = onLost;
    if (!connected()) {
      fail();
      return true;
    }
    onState("waiting");
    timeout = browser.setTimeout(fail, 2500);
    try {
      parent.postMessage(
        { type: "streamerai.marketplace.select", path },
        origin,
      );
    } catch {
      fail();
    }
    return true;
  };
}
