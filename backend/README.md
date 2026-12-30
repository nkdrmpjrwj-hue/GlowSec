# GlowSec 后端

在仓库根目录运行下面的命令。该服务使用 Node.js 内置模块，已用 Node.js 24.14.0 验证。运行时需要 `node:sqlite` 及 `node:crypto` 的 `argon2`。如果只运行随仓库附带的前端和服务，不需要另装数据库服务。

```sh
node backend/server.cjs
```

打开 [本机首页](http://127.0.0.1:8765/)。首次运行会创建[空数据库](../database/README.md)，没有预置账号。用首页的 **Create account** 注册测试账号。用 Ctrl+C 停止服务。前端文件在启动时读入内存，修改后需要重启。

## 配置

以运行进程的环境变量为准。应用不会主动读取配置文件。

| 变量 | 默认值 | 作用 |
| --- | --- | --- |
| `PORT` | `8765` | 监听 `127.0.0.1` 的 TCP 端口，允许 1 至 65535。 |
| `DATA_DIR` | 仓库内的 `database/local` | 存放 `study.sqlite` 及 SQLite 辅助文件。自定义时须为绝对路径。 |
| `PUBLIC_ORIGIN` | 未设置 | 启用 HTTPS 反向代理模式。示例为 `https://www.example.com`。不能附带路径、末尾斜杠、查询参数或片段。 |

## 本机识别

`GET /api/ocr-status` 要求已登录，响应的 `available` 布尔值表示当前是否提供图片识别。使用 macOS 本机开发模式时，`POST /api/recognize` 可将用户选区的 JPEG 经标准输入交给 `vision.js`，通过系统 Vision 框架读取英文和简体中文，并返回文字与坐标。接口只接受登录后的同源请求，要求当前会话校验值。无法读取的图片可以通过重新裁剪或输入文字处理。

启用 `PUBLIC_ORIGIN` 或在其他操作系统上运行时，图片识别关闭。前端应在可用性检查通过后再发送选区。后端会拒绝禁用状态下的图片识别请求，仍可使用文字题和学习进度接口。不要使用公网隧道或通用端口转发暴露本机开发模式。

## HTTPS 反向代理

服务始终只监听 IPv4 回环地址。公网部署时，由同一台主机上受信任的反向代理终止 TLS。使用单个规范域名，并在代理层将其他允许的域名重定向到该域名。代理应拒绝未知域名，不缓存用户页面或 API 响应，不记录请求体或会话 Cookie。将全部站点路径交由应用处理，以保留资源访问检查。

代理转发请求时须覆盖以下三个请求头。禁止透传访客自行提供的同名值。

| 请求头 | 代理传给应用的值 |
| --- | --- |
| `Host` | 与 `PUBLIC_ORIGIN` 匹配的域名和非默认端口 |
| `X-Forwarded-Proto` | `https` |
| `X-Real-IP` | 单个真实客户端 IP，用于访问频率限制 |

应用会校验写请求的 `Origin`。代理须保留浏览器提供的来源。公网模式使用带 `Secure`、`HttpOnly` 和 `SameSite=Lax` 的 `__Host-glowsec_session`。请限制主机本地服务对该回环端口的访问。本机进程的限流状态在重启后会清空。

生产数据目录应独立于仓库和发布目录。以下只是启动命令示例，实际域名、持久化目录、TLS 证书、反向代理和服务管理需在部署环境中配置。

```sh
PUBLIC_ORIGIN=https://www.example.com DATA_DIR=/var/lib/glowsec node backend/server.cjs
```

## 本机验证

```sh
node --test backend/server.test.cjs
node tests/api.cjs
node tests/migration.cjs
```

测试使用独立的临时数据库。代理测试通过本机请求模拟请求头，检查来源校验、会话 Cookie、不同客户端的限流及图片接口的禁用行为。实际公网 DNS 和 TLS 需在部署后另验。
