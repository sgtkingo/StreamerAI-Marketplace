import assert from "node:assert/strict";
import test from "node:test";
import { connectToOpener } from "../site/link.js";

const service = { id: "hellspy", version: "1.0.0" };
const origin = "http://cinema.local:8080";
const ready = { type: "streamerai.marketplace.ready" };
const bound = { type: "streamerai.marketplace.bound" };
const accepted = { type: "streamerai.marketplace.accepted" };

function setup(hash = "#streamer", parent = {}) {
  const messages = [];
  const states = [];
  let closed = false;
  let listener;
  let timer;
  let lost = 0;
  const browser = {
    location: { hash, search: "?server=https://wrong.example&token=secret" },
    opener: parent,
    addEventListener(type, cb) {
      assert.equal(type, "message");
      listener = cb;
    },
    removeEventListener(type, cb) {
      assert.equal(listener, cb);
      listener = undefined;
    },
    setTimeout(cb) {
      timer = cb;
      return 42;
    },
    clearTimeout(id) {
      if (id === 42) timer = undefined;
    },
    close() {
      closed = true;
    },
  };
  if (parent)
    parent.postMessage = (data, origin) => messages.push({ data, origin });
  const send = connectToOpener(browser, (state) => states.push(state));
  return {
    browser,
    messages,
    states,
    receive: (data, overrides) =>
      listener?.({ source: parent, origin, data, ...overrides }),
    choose: () =>
      send(service, () => {
        lost++;
      }),
    timeout: () => timer?.(),
    get closed() {
      return closed;
    },
    get lost() {
      return lost;
    },
  };
}

test("direct visits, forged hash parameters and missing openers never start a handshake", () => {
  for (const t of [
    setup(""),
    setup("#streamer?url=https://wrong.example"),
    setup("#streamer", null),
    setup("#streamer", { closed: true }),
  ]) {
    t.receive(bound);
    assert.equal(t.choose(), false);
    assert.deepEqual(t.messages, []);
  }
});

test("only readiness is public, only a deliberate click sends a relative selection", () => {
  const t = setup();
  assert.deepEqual(t.messages, [{ data: ready, origin: "*" }]);
  t.receive(bound);
  t.receive(accepted);
  assert.equal(t.closed, false);
  assert.equal(t.messages.length, 1);
  assert.equal(t.choose(), true);
  t.choose();
  assert.deepEqual(t.messages.slice(1), [
    {
      origin,
      data: {
        type: "streamerai.marketplace.select",
        path: "/admin?tab=services&plugin=hellspy&version=1.0.0&repo=official",
      },
    },
  ]);
  t.receive(accepted, { source: {} });
  t.receive(accepted, { origin: "https://other.example" });
  assert.equal(t.closed, false);
  t.receive(accepted);
  assert.equal(t.closed, true);
  t.timeout();
  assert.equal(t.lost, 0);
  assert.deepEqual(t.states, ["linked", "waiting", "accepted"]);
});

test("the first valid opener origin wins and unrelated messages have no effect", () => {
  const t = setup();
  t.receive(bound, { source: {} });
  t.receive({ ...bound, token: "secret" });
  for (const value of [
    "null",
    "file://local",
    "chrome-extension://example",
    "https://host/path",
    "data:test",
    "https://a@b",
    "https://host?key",
  ]) {
    t.receive(bound, { origin: value });
  }
  assert.equal(t.choose(), false);
  const actual = "https://other.example";
  t.receive(bound, { origin: actual });
  t.receive(bound);
  t.choose();
  assert.equal(t.messages[1].origin, actual);
  t.receive(accepted);
  assert.equal(t.closed, false);
  t.receive(accepted, { origin: actual });
  assert.equal(t.closed, true);
});

test("closing, navigating, losing the callback and postMessage failures fall back once", () => {
  for (const edit of [
    () => {},
    (t) => {
      t.browser.opener.closed = true;
    },
    (t) => {
      t.browser.opener.postMessage = () => {
        throw Error("closed");
      };
    },
    (t) => {
      t.browser.opener = null;
    },
  ]) {
    const t = setup();
    t.receive(bound);
    edit(t);
    t.choose();
    t.timeout();
    t.timeout();
    t.receive(accepted);
    assert.equal(t.closed, false);
    assert.equal(t.lost, 1);
    assert.equal(t.choose(), false);
    assert.equal(t.states.at(-1), "offline");
  }
});
