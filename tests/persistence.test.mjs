import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const match = source.match(/function persist\(\)\s*\{[\s\S]*?\}(?=\nfunction scheduleSave)/);
assert.ok(match, "persist() must remain discoverable for regression testing");

function loadPersist(storageResult) {
  const label = { textContent: "Menyimpan…", style: {} };
  const notices = [];
  const context = vm.createContext({
    S: {},
    STORAGE_KEY: "cakra-test",
    lastSavedAt: 123,
    storeSet: () => storageResult,
    $: () => label,
    toast: (...args) => notices.push(args),
    Date: { now: () => 456 },
  });
  new vm.Script(match[0] + "; globalThis.persist = persist;").runInContext(context);
  return { persist: context.persist, context, label, notices };
}

test("storage failure is not reported as an automatic save", () => {
  const state = loadPersist(false);
  assert.equal(state.persist(), false);
  assert.equal(state.label.textContent, "Hanya tersimpan sementara");
  assert.equal(state.label.style.color, "var(--warning)");
  assert.equal(state.context.lastSavedAt, 123);
  assert.equal(state.notices.length, 1);
});

test("successful storage reports saved and updates the saved timestamp", () => {
  const state = loadPersist(true);
  assert.equal(state.persist(), true);
  assert.equal(state.label.textContent, "Tersimpan otomatis");
  assert.equal(state.label.style.color, "");
  assert.equal(state.context.lastSavedAt, 456);
  assert.equal(state.notices.length, 0);
});
