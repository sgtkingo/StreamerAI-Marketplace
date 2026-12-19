import { connectToOpener, installationPath } from "./link.js";

const select = (query) => document.querySelector(query);
const cards = [...document.querySelectorAll("article")];
const categories = [...document.querySelectorAll(".categories button")];
const search = select("#search");
const publisher = select("#publisher");
const storage = select("#network-storage");

function filter() {
  const query = search.value.trim().toLowerCase();
  const category = select('button[aria-pressed="true"]').dataset.category;
  let count = 0;
  for (const card of cards) {
    card.hidden =
      (publisher.value && publisher.value !== card.dataset.publisher) ||
      (category &&
        category !== card.dataset.category &&
        category !== card.dataset.group) ||
      !card.textContent.toLowerCase().includes(query);
    if (!card.hidden) count++;
  }
  select("#count").textContent =
    count === 1 ? "1 service" : count + " services";
  select("#empty").hidden = count !== 0;
  storage.hidden = !storage.querySelector("article:not([hidden])");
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

const dialog = select("dialog");
const manual = select("#manual");
const copy = select("#copy");
const status = select("#status");
const states = {
  linked: "StreamerAI tab linked",
  waiting: "Returning to StreamerAI…",
  accepted: "Continue in your StreamerAI tab",
  offline: "",
};
const sendSelection = connectToOpener(window, (state) => {
  status.hidden = !states[state];
  status.textContent = states[state];
  for (const card of cards) {
    const button = card.querySelector("button");
    button.disabled = state === "waiting";
    if (state === "linked") button.removeAttribute("aria-haspopup");
    else button.setAttribute("aria-haspopup", "dialog");
  }
});

function showOptions(card, lost = false) {
  const { access } = card.dataset;
  const path = installationPath(card.dataset);
  select("#dialog-title").textContent =
    card.querySelector("h2, h3").textContent;
  select("#mark").src = card.querySelector("img").src;
  select("#details").textContent =
    card.querySelector(".byline").textContent +
    " · " +
    card.querySelector(".release").textContent;
  select("#access").hidden = !access;
  select("#access").textContent = access;
  select("#lost").hidden = !lost;
  select("#local").href = "http://localhost:8080" + path;
  manual.value = path;
  manual.hidden = true;
  copy.querySelector("span").textContent = "Copy installation link";
  dialog.showModal();
}

for (const card of cards) {
  card.querySelector("button").onclick = () => {
    if (!sendSelection(card.dataset, () => showOptions(card, true))) {
      showOptions(card);
    }
  };
}
select("#close").onclick = () => dialog.close();

copy.onclick = async () => {
  const path = manual.value;
  let copied = false;
  try {
    await navigator.clipboard.writeText(path);
    copied = true;
  } catch {
    // HTTP previews and restricted browsers can block clipboard access.
  }
  if (!dialog.open || path !== manual.value) return;
  copy.querySelector("span").textContent = copied
    ? "Link copied"
    : "Select and copy the link below";
  manual.hidden = copied;
  if (!copied) {
    manual.focus();
    manual.select();
  }
};
