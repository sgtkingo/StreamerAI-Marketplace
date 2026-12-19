import { installationLink, serverOrigin } from "./link.js";

const select = (query) => document.querySelector(query);
const cards = [...document.querySelectorAll("article")];
const categories = [...document.querySelectorAll(".categories button")];
const search = select("#search");
const publisher = select("#publisher");

function filter() {
  const query = search.value.trim().toLowerCase();
  const category = select('button[aria-pressed="true"]').dataset.category;
  let count = 0;
  for (const card of cards) {
    card.hidden =
      (publisher.value && publisher.value !== card.dataset.publisher) ||
      (category && category !== card.dataset.category) ||
      !card.textContent.toLowerCase().includes(query);
    if (!card.hidden) count++;
  }
  select("#count").textContent =
    count === 1 ? "1 service" : count + " services";
  select("#empty").hidden = count !== 0;
}

for (const category of categories) {
  category.onclick = () => {
    for (const button of categories)
      button.setAttribute("aria-pressed", String(button === category));
    filter();
  };
}
search.oninput = publisher.onchange = filter;
select("#reset").onclick = () => {
  search.value = publisher.value = "";
  categories[0].click();
  search.focus();
};
filter();

const storageKey = "streamer.marketplace.origin";
const dialog = select("dialog");
const server = select("#server");
const remember = select("#remember");
const manage = select("#manage-server");
let origin = "";
let persisted = false;
let selected;

try {
  const previous = localStorage.getItem(storageKey);
  if (previous) {
    origin = serverOrigin(previous);
    persisted = true;
  }
} catch {
  // Storage is optional, including in private browsing.
}

function updateServerButton() {
  manage.querySelector("span").textContent = origin
    ? "Edit server"
    : "Set server";
}
updateServerButton();

function show(card) {
  selected = card?.dataset;
  const service = selected?.version ? selected : null;
  select("#dialog-title").textContent =
    card?.querySelector("h2").textContent ?? "Your StreamerAI server";
  select("#details").textContent = card
    ? card.querySelector(".byline").textContent +
      " · " +
      (service ? "v" + service.version : "Included with StreamerAI")
    : "Enter the address you use to open StreamerAI at home.";
  select("#access").hidden = !service;
  select("#access").textContent = card?.dataset.access ?? "";
  select("#approval").hidden = !card;
  select("dialog .primary").textContent = card
    ? "Continue to StreamerAI ↗"
    : "Use this server";
  select("#forget").hidden = !origin;
  select("#error").textContent = "";
  server.value = origin;
  remember.checked = persisted;
  dialog.showModal();
}

manage.onclick = () => show();
for (const card of cards)
  card.querySelector("button").onclick = () => show(card);
select("#close").onclick = () => dialog.close();
function save(value) {
  origin = value;
  try {
    if (value && remember.checked) localStorage.setItem(storageKey, value);
    else localStorage.removeItem(storageKey);
    persisted = Boolean(value && remember.checked);
  } catch {
    persisted = false;
  }
  updateServerButton();
}
select("#forget").onclick = () => {
  save("");
  dialog.close();
};
select("form").onsubmit = (event) => {
  event.preventDefault();
  let address;
  try {
    address = serverOrigin(server.value);
  } catch {
    select("#error").textContent =
      "Enter an HTTP or HTTPS address without a path, password or query.";
    server.focus();
    return;
  }
  const target = selected
    ? installationLink(address, selected.version ? selected : null, selected.id)
    : null;
  save(address);
  dialog.close();
  if (target) window.location.assign(target);
};
