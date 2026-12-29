# Pi Roam Plus

[English](README.md) · **简体中文**

> [!WARNING]
> **Pi Roam Plus 已弃用。** 从 [Magpie v0.1.7816](https://github.com/yetone/magpie/blob/v0.1.7816/internal/agent/agents.go#L568) 起，官方已内置 Pi Roam，请在「Agent → Pi Roam」中直接连接。旧版 Magpie 仍可安装 [npm 版 0.1.0](https://www.npmjs.com/package/@sivancola/magpie-agent-pi-roam-plus/v/0.1.0)。

## Magpie v0.1.7816 及以上

如果从未安装过插件，在 Magpie 的「Agent」页面连接 **Pi Roam** 即可。

如果看到 `agent id "pi-roam" is magpie's own agent's`，说明[内置 Agent](https://github.com/yetone/magpie/blob/v0.1.7816/internal/agent/piroam.go#L67) 已使用相同的 ID。升级 Magpie 后，请按以下顺序迁移。

1. 在「扩展 → 插件 → 已安装」中停用 **Pi Roam Plus** 和其他已启用的 Pi Roam 插件。停用时可能会移除原有的 `providers.magpie` 配置，所以请**先停用，再重连**。
2. 在「Agent」页面将 **Pi Roam** 接入 Magpie。也可在终端执行 `magpie pi-roam magpie`，再执行 `magpie pi-roam`，确认显示 `provider magpie`。
3. 在 Pi Roam 中检查 **magpie** 下的模型列表和当前模型的上下文读数。

## 旧版 Magpie（低于 v0.1.7816）

Pi Roam Plus 将 Magpie 的可见模型同步到 macOS 版 Pi Roam 的 default 实例。它会按模型填写上下文窗口、输出上限、图片输入、推理档位和价格。Magpie 声明支持 1M 上下文时，Pi Roam 就能识别完整窗口，避免回退到 128K。无需额外运行时依赖。

### 安装旧版插件

新旧插件共用 Agent ID `pi-roam`，请只启用一个。使用旧插件时，先运行 `magpie plugin off magpie-agent-pi-roam@latest`（如版本不同，用 `magpie plugin list` 中的准确名称）。停用会暂时断开连接并恢复原有设置。

若暂时无法升级 Magpie，可固定安装 0.1.0。安装时出现 npm 弃用提示属于正常现象。若已安装本地副本，请先用 `magpie plugin off <本地插件目录的绝对路径>` 停用它。

```sh
magpie plugin add @sivancola/magpie-agent-pi-roam-plus@0.1.0
magpie pi-roam magpie
magpie pi-roam
```

也可以在 Magpie 的 Agents 页面连接 Pi Roam Plus。连接后在 Pi Roam 里选用 magpie 下的模型。模型可见范围仍由 Magpie 管理。保留原会话和默认模型选择。历史回答里提到的旧上限不会自动改写，以状态栏读数为准。

从 GitHub 安装时，将第一条命令换成 `magpie plugin add github:SivanCola/magpie-agent-pi-roam-plus`。从本地源码安装时，请进入插件目录，将第一条命令换成 `magpie plugin add "$PWD"`，并保留该目录。

### 同步规则

Magpie 在连接和刷新目录时将可见模型传给插件。插件只返回 `~/.config/pi/server/default/models.json` 中的 `providers.magpie`，使用网关的 `/v1` 和 `openai-completions`。插件本身不发起网络请求，也不登录上游服务。文件包含本机网关密钥，请勿分享。其他提供商由 Magpie 合并保留。请勿手工维护被托管的条目，重新同步时会覆盖它。

| Magpie | Pi Roam | 处理 |
| --- | --- | --- |
| id, name | id, name | 保留排序和完整 ID，忽略空 ID 和重复项 |
| context | contextWindow | 保留正整数，未知时使用客户端默认值 |
| output | maxTokens | 已知时写入，不超过已知上下文长度 |
| images | input | 支持图片时声明文本和图片。Magpie 的视觉转述也会使该标志为真 |
| efforts | reasoning, thinkingLevelMap | 只映射能表达的档位，支持 none、light、extra_high。没有已知档位时采用 Pi 默认值 |
| pricing | cost | 从美元每 token 换算为美元每百万 token，含缓存读写基础价。目录不含阶梯价，显示值只供估算 |

Pi Roam 1.10.0 的档位菜单是固定的。请求阶段 Pi AI 将不可用的档位调整到支持的值。例如模型仅有 low、high、max 时，medium 会按 high 请求。插件不改变会话选择。

Pi Roam 拒绝空的兼容提供商。没有有效模型时插件会报错并停止本次写入，已有列表可能仍显示。可在 Magpie 中开放模型后重连，或用 `magpie pi-roam disconnect` 撤下提供商。模型声明的上下文与输出上限不保证上游每次都能接受对应长度。

### 断开与回退

只断开时执行 `magpie pi-roam disconnect`。Magpie 会恢复连接前的条目。要切回原先已安装的插件，执行以下命令。若安装了固定版本、GitHub 版或本地版，请把第一行的包名换成 `magpie plugin list` 中显示的准确标识。

```sh
magpie plugin off @sivancola/magpie-agent-pi-roam-plus@0.1.0
magpie plugin on magpie-agent-pi-roam@latest
magpie pi-roam magpie
```

## 源码验证

- `npm run check && npm test` 检查语法和映射边界。
- `npm run test:magpie` 在临时用户目录验证加载、同步、断开和停用恢复。请用 `MAGPIE_BIN` 指定低于 v0.1.7816 的 Magpie 可执行文件。
- `npm run test:pi` 使用 Node 26 和本机 Pi Roam 1.10.0 自带模块，校验配置并通过模拟流检查实际请求参数。可用 PI_ROAM_RUNTIME 指向含 node_modules 的运行时目录。

这些测试无需真实模型密钥。发行包只包含插件、清单、说明和许可证。

## 致谢与许可

本项目基于 Liu Weifeng 的 [magpie-agent-pi-roam 0.1.0](https://github.com/liuweifeng/magpie-agent-pi-roam) 改写，沿用 [MIT 许可](LICENSE)。
