# 单机部署模板

适用于全新的 Debian 或 Ubuntu 主机，Caddy 直接接收公网请求。示例使用 `www.example.com` 为主域名，根域名保留路径和查询参数跳转。请在服务器上的配置副本中将所有 `example.com` 替换成实际根域名。

## 准备

- 安装带 systemd 服务的 Caddy 和兼容的 Node.js。确认 `/usr/local/bin/node` 可用，项目曾用 Node.js 24.14.0 验证。
- 将根域名和 www 解析到主机，开放 TCP 80 和 443。仅允许受信任的管理来源连接 SSH。应用端口 8765 仅供本机代理使用。
- 在 `/opt/glowsec/current` 放置只读发布文件，保留 `frontend/public/`、`backend/` 和 `database/schema.sql` 的相对位置。服务用户需能读取文件及遍历父目录。不要复制开发库。

## 首次启动

以下命令在仓库根目录执行。模板仅用于尚未托管其他站点的新服务器。有其他站点时应合并 Caddy 配置。

```sh
sudo useradd --system --user-group --no-create-home --home-dir /var/lib/glowsec --shell /usr/sbin/nologin glowsec
sudo install -d -m 0750 /etc/glowsec
sudo install -m 0600 deploy/env.example /etc/glowsec/env
sudo install -m 0644 deploy/glowsec.service /etc/systemd/system/glowsec.service
sudo install -m 0644 deploy/Caddyfile /etc/caddy/Caddyfile
sudoedit /etc/glowsec/env /etc/caddy/Caddyfile
```

确认 `PUBLIC_ORIGIN` 和主域名匹配，结尾不带斜杠。Caddy 使用直接连接方的地址覆盖客户端传来的 IP 头。若增加 CDN 或其他上游代理，须重新配置可信代理范围及真实访客地址。

```sh
sudo systemd-analyze verify /etc/systemd/system/glowsec.service
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl daemon-reload
sudo systemctl enable --now glowsec.service
sudo systemctl enable --now caddy.service
sudo systemctl reload caddy.service
```

## 验收与维护

用外部网络验证根域名跳转、HTTPS 证书、注册、登录和学习进度。公网模式禁止上传题图到服务端识别。更新代码或环境配置后重启 `glowsec.service`。systemd 为应用用户管理 `/var/lib/glowsec`，发布新版本时保留该目录。备份及恢复见[数据库说明](../database/README.md)。
