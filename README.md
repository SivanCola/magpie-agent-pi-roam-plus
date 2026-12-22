# Pi Roam Plus

Pi Roam Plus 将 Magpie 的可见模型同步到 macOS 版 Pi Roam 的 default 实例。它会按模型填写上下文窗口、输出上限、图片输入、推理档位和价格。Magpie 声明支持 1M 上下文时，Pi Roam 就能识别完整窗口，避免回退到 128K。无需额外运行时依赖。

Sync Magpie’s visible models to Pi Roam on macOS. This independent agent plugin writes each model’s known token limits, image support, thinking levels and prices. If Magpie provides a 1M context window, Pi Roam can use it instead of falling back to 128K.

**Use one integration at a time.** Disable the original `magpie-agent-pi-roam` or a local copy of Plus before installing. Both manage `providers.magpie` in the default Pi’s `models.json`. The file contains your local gateway key. Keep it private.

```sh
magpie plugin add github:SivanCola/magpie-agent-pi-roam-plus
magpie pi-roam magpie
```

Select a Magpie model in Pi Roam. Run `magpie pi-roam disconnect` to restore the previous provider. This plugin uses the local gateway and does not sign in to vendors or send network requests itself.

## 安装和切换

新旧插件共用 Agent ID `pi-roam`，请只启用一个。使用旧插件时，先运行 `magpie plugin off magpie-agent-pi-roam@latest`（如版本不同，用 `magpie plugin list` 中的准确名称）。停用会暂时断开连接并恢复原有设置。

在 Magpie 的「扩展 → 插件 → 发现」搜索 **Pi Roam Plus**，确认作者为 **SivanCola** 后安装。也可直接用上面的 GitHub 安装命令。若已从本地目录安装，请先用 `magpie plugin off <本地插件目录的绝对路径>` 停用本地副本。

从源码安装时，在插件目录执行以下命令。Magpie 会继续从这个目录加载插件，请保留目录。

```sh
magpie plugin add "$PWD"
magpie pi-roam magpie
magpie pi-roam
```

也可以在 Magpie 的 Agents 页面连接 Pi Roam Plus。连接后在 Pi Roam 里选用 magpie 下的模型。模型可见范围仍由 Magpie 管理。保留原会话和默认模型选择。历史回答里提到的旧上限不会自动改写，以状态栏读数为准。

## 同步规则

Magpie 在连接和刷新目录时将可见模型传给插件。插件只返回 `~/.config/pi/server/default/models.json` 中的 `providers.magpie`，使用网关的 `/v1` 和 `openai-completions`。文件包含本机网关密钥，请勿分享。其他提供商由 Magpie 合并保留。请勿手工维护被托管的条目，重新同步时会覆盖它。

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

## 断开与回退

只断开时执行 `magpie pi-roam disconnect`。Magpie 会恢复连接前的条目。要从 GitHub 版切回原先已安装的插件，执行以下命令。若用本地版，请把第一行的 GitHub 地址换成插件目录的绝对路径。

```sh
magpie plugin off github:SivanCola/magpie-agent-pi-roam-plus
magpie plugin on magpie-agent-pi-roam@latest
magpie pi-roam magpie
```

## 源码验证

- `npm run check && npm test` 检查语法和映射边界。
- `npm run test:magpie` 在临时用户目录调用本机 Magpie，验证加载、同步、断开和停用恢复。可用 MAGPIE_BIN 指定程序路径。
- `npm run test:pi` 使用 Node 26 和本机 Pi Roam 1.10.0 自带模块，校验配置并通过模拟流检查实际请求参数。可用 PI_ROAM_RUNTIME 指向含 node_modules 的运行时目录。

这些测试无需真实模型密钥。发行包只包含插件、清单、说明和许可证。

## 致谢与许可

本项目基于 Liu Weifeng 的 [magpie-agent-pi-roam 0.1.0](https://github.com/liuweifeng/magpie-agent-pi-roam) 改写，沿用 [MIT 许可](LICENSE)。
