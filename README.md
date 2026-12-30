# GlowSec

**Explore Singapore SEC G3 Biology through interactive lessons and experiments.**

GlowSec covers 14 chapters and 127 concepts. Try a short check, investigate a misconception, then revisit the same idea with a new question. The interface supports English and Chinese. This independent educational project is not affiliated with MOE or SEAB.

**Code and content have different terms.** The software is [MIT-licensed](LICENSE). The original lessons, illustrations and question banks are publicly viewable with rights reserved. Read the [scope and examples](CONTENT-LICENSE.md) and [third-party notices](THIRD-PARTY-NOTICES.md) before reusing material.

[Open GlowSec](https://www.glowsecsg.com/) · [Try the osmosis examples](https://www.glowsecsg.com/photo.html)

## Try an experiment

1. Install a current patched Node.js 24 release with built-in SQLite and Argon2 support. Node 24.14.0 and later are targeted.
2. Run `npm start` in the repository root. The prebuilt site runs without installing npm dependencies.
3. Open [the local application](http://127.0.0.1:8765/), create a test account and choose **Photo tutor**.
4. Choose the three-solution example. Compare P, Q and R at 30 minutes. Select R and lower the concentration from 10% to 2%. The simulation changes while the original measurements stay available.
5. Restore the original conditions and choose **I understand** to try three questions.

The model illustrates trends. A concentration alone cannot always determine the direction of water movement. Text experiments and sample data work on Linux. Photo recognition uses Apple Vision when the site runs locally on a Mac. The hosted configuration blocks photo uploads.

## Repository map

| Directory | What to look for |
| --- | --- |
| [frontend/public](frontend/public/) | Student interface, curriculum, question banks and prebuilt interactive lessons |
| [frontend/lab](frontend/lab/) | Editable Three.js source, simulation equations, diagram renderer and build scripts |
| [backend](backend/) | Node.js HTTP service, accounts, authentication, progress tracking and local image recognition |
| [database](database/) | [SQLite schema](database/schema.sql), compatibility migrations and empty database initialization |
| [tests](tests/) | Isolated API, browser, experiment and photo tests using original fixtures |
| [deploy](deploy/) | Linux service and HTTPS reverse proxy templates |

Each installation starts with an empty database. No live accounts, passwords, sessions, personal photos or private server configuration belong in Git. The app stores data outside the web root. Use a dedicated persistent `DATA_DIR` for a hosted deployment.

## Development

Run `npm test` for the core and proxy tests. Run `npm ci` and `npm run test:browser` with Chrome installed. On a compatible Mac, `npm run test:photo` runs the image recognition checks. See [test coverage](tests/README.md).

To rebuild the 3D front end, run `npm ci --prefix frontend/lab` then `npm run build`. Restart the server after changing static assets.

Code fixes and new test cases are welcome through [pull requests](CONTRIBUTING.md). Use invented data in bug reports and screenshots. Never include account details or student submissions.

## 中文说明

GlowSec 是面向新加坡 SEC G3 生物的互动学习站。前端、后端和数据库建表脚本放在同一仓库。运行 `npm start` 后可从本机创建新账号，使用知识地图、渗透实验和三题自测。服务器部署模板见 [deploy](deploy/README.md)。

程序代码以 MIT 许可开放，原创讲解、题库和插图保留版权。欢迎提交代码改进，合并前由维护者审阅。详见[贡献方式](CONTRIBUTING.md)及[授权边界](CONTENT-LICENSE.md)。
