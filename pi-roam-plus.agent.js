// Keep the existing agent ID so Magpie applies the same model visibility rules.
// Only one Pi Roam integration may own providers.magpie at a time.
export const agent = {
  id: "pi-roam",
  name: "Pi Roam Plus",
  icon: "https://radius.earendil.com/assets/pi/favicon.svg",
  website: "https://docs.earendil.com/pi/latest/roam",
  dir: "~/Library/Application Support/Pi/pis/default",
  config: "~/.config/pi/server/default/models.json",
  format: "json",
  merge: ["providers"],
  description: "Sync visible models, token limits, image support, thinking levels and prices to Pi Roam.",
  descriptions: {
    zh: "将可见模型、上下文与输出上限、图片输入、推理档位和价格同步到 Pi Roam。",
  },
  notice: "Use only one Pi Roam plugin at a time. Choose your model in Pi Roam.",
};

// Pi offers omitted levels through high. Explicit null hides an unsupported level.
function thinkingLevels(efforts) {
  if (!Array.isArray(efforts)) return;
  const levels = {
    off: null, minimal: null, low: null, medium: null, high: null, xhigh: null, max: null,
  };
  for (const effort of efforts) {
    if (typeof effort !== "string") continue;
    const key = effort === "none" ? "off"
      : effort === "light" ? "low"
      : effort === "extra_high" ? "xhigh" : effort;
    if (Object.prototype.hasOwnProperty.call(levels, key) && (!levels[key] || key === effort)) {
      levels[key] = effort;
    }
  }
  if (Object.keys(levels).some(key => key !== "off" && levels[key])) return levels;
}

// Magpie sends decimal USD per token. Pi uses USD per million tokens.
function rate(value) {
  if (typeof value !== "string" || !/^\d+(\.\d+)?$/.test(value)) return;
  const amount = Number(value + "e6");
  if (Number.isFinite(amount)) return amount;
}

function modelCost(pricing) {
  if (!pricing) return;
  const input = rate(pricing.prompt);
  const output = rate(pricing.completion);
  const cacheRead = rate(pricing.input_cache_read ?? "0");
  const cacheWrite = rate(pricing.input_cache_write ?? "0");
  if ([input, output, cacheRead, cacheWrite].every(Number.isFinite)) {
    return { input, output, cacheRead, cacheWrite };
  }
}

function modelEntry(model) {
  const entry = { id: model.id };
  if (typeof model.name === "string" && model.name.trim()) entry.name = model.name.trim();
  if (Number.isSafeInteger(model.context) && model.context > 0) entry.contextWindow = model.context;
  if (Number.isSafeInteger(model.output) && model.output > 0) {
    entry.maxTokens = Math.min(model.output, entry.contextWindow ?? model.output);
  }
  if (model.images === true) entry.input = ["text", "image"];
  const levels = thinkingLevels(model.efforts);
  if (levels) {
    entry.reasoning = true;
    entry.thinkingLevelMap = levels;
  }
  const cost = modelCost(model.pricing);
  if (cost) entry.cost = cost;
  return entry;
}

export function connect({ gateway, models }) {
  const entries = [];
  const seen = new Set();
  for (const model of Array.isArray(models) ? models : []) {
    if (!model || typeof model.id !== "string" || !model.id.trim() || seen.has(model.id)) continue;
    seen.add(model.id);
    entries.push(modelEntry(model));
  }
  // Pi rejects an empty compatible provider. Abort before Magpie edits the file.
  if (!entries.length) throw new Error("No models visible to Pi Roam. Share a model or disconnect Pi Roam.");
  return {
    providers: {
      magpie: {
        baseUrl: gateway.v1,
        api: "openai-completions",
        apiKey: gateway.key,
        models: entries,
      },
    },
  };
}
