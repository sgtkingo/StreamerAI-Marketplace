// The marketplace never has to reach the household. Only the local browser
// sees the address, and opening a link is never permission to install.
export function serverOrigin(input) {
  const raw = input.trim();
  if (!/^https?:\/\/[^\s\\/?#@]+\/?$/i.test(raw)) {
    throw new Error(
      "Enter the server address only, including http:// or https://.",
    );
  }
  const url = new URL(raw);
  if (!url.hostname || url.username || url.password) {
    throw new Error("Remove credentials from the server address.");
  }
  return url.origin;
}

const serviceId = /^[a-z][a-z0-9-]{0,79}$/;

export function installationLink(input, plugin, bundledId) {
  const target = new URL("/admin", serverOrigin(input));
  target.searchParams.set(
    "tab",
    !plugin && bundledId === "cloudflare-sync" ? "cloud" : "services",
  );
  if (plugin) {
    if (
      typeof plugin.id !== "string" ||
      typeof plugin.version !== "string" ||
      !serviceId.test(plugin.id) ||
      !/^(?:0|[1-9]\d{0,8})(?:\.(?:0|[1-9]\d{0,8})){2}$/.test(plugin.version)
    ) {
      throw new Error("Invalid service ID or version.");
    }
    target.searchParams.set("plugin", plugin.id);
    target.searchParams.set("version", plugin.version);
    target.searchParams.set("repo", "official");
  } else if (bundledId !== undefined && bundledId !== "cloudflare-sync") {
    if (typeof bundledId !== "string" || !serviceId.test(bundledId))
      throw new Error("Invalid bundled service ID.");
    // The local server supplies the exact version from its own distribution.
    target.searchParams.set("bundle", bundledId);
  }
  return target.href;
}
