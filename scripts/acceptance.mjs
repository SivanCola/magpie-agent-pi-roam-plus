// Exercise Magpie's actual plugin sandbox, catalog sync, merge and restore in a disposable home.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repo = process.env.MAGPIE_PLUGIN_SPEC || fileURLToPath(new URL("../", import.meta.url)).replace(/\/$/, "");
const home = mkdtempSync(join(tmpdir(), "pi-roam-plus-"));
const config = join(home, ".config");
const models = join(config, "pi/server/default/models.json");
const original = { providers: { other: { untouched: true }, magpie: { apiKey: "before" } } };
const read = () => JSON.parse(readFileSync(models, "utf8"));
function run(...args) {
  return execFileSync(process.env.MAGPIE_BIN || "magpie", args, {
    cwd: home, timeout: 30000, encoding: "utf8", stdio: "pipe",
    env: {
      HOME: home, USERPROFILE: home, PATH: process.env.PATH, MAGPIE_NO_ACCOUNTS: "1",
      XDG_CONFIG_HOME: config, XDG_STATE_HOME: join(home, ".state"),
      XDG_DATA_HOME: join(home, ".local/share"), XDG_CACHE_HOME: join(home, ".cache"),
    },
  });
}

try {
  mkdirSync(join(home, "Library/Application Support/Pi/pis/default"), { recursive: true });
  mkdirSync(join(config, "magpie"), { recursive: true });
  mkdirSync(dirname(models), { recursive: true });
  writeFileSync(models, JSON.stringify(original));
  writeFileSync(join(config, "magpie/providers.json"), JSON.stringify({ providers: [{
    id: "fixture", name: "Fixture", key: "fixture-only", chat: "http://127.0.0.1:1/v1/chat/completions",
    models: ["gpt-5", "test-model"], contexts: { "gpt-5": 1048576 },
  }] }));
  run("plugin", "add", repo);
  assert.match(run("agents"), /Pi Roam Plus/);
  run("pi-roam", "magpie");
  const { providers } = read();
  assert.deepEqual(providers.other, original.providers.other);
  const model = providers.magpie.models.find(m => m.id === "fixture/gpt-5");
  assert.equal(model.contextWindow, 1048576);
  assert.ok(model.maxTokens > 16384);
  assert.deepEqual(model.input, ["text", "image"]);
  assert.equal(model.reasoning, true);
  assert.ok(model.cost.input > 0);
  run("provider", "models", "fixture", "test-model");
  assert.deepEqual(read().providers.magpie.models.map(m => m.id), ["fixture/test-model"]);
  run("pi-roam", "disconnect");
  assert.deepEqual(read(), original);
  run("pi-roam", "magpie");
  run("plugin", "off", repo);
  assert.deepEqual(read(), original);
  console.log("Magpie installed, connected, synced, disconnected, reconnected and restored the original configuration on disable.");
} finally {
  rmSync(home, { recursive: true, force: true });
}
