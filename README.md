# Awecean

一个可以「敬畏某个人、某个形象或某个象征」的邀请制网站。

视觉使用深钴蓝、月黄与星夜作为主调。站点包含敬畏对象、根号12星系签名墙、站内信箱、军衔会员、FX 模拟交易、排行榜、帮助与后台管理。

## 支持这个项目

Awecean 由个人独立维护，服务器、对象存储和开发时间都由站长个人承担。

如果你想支持它继续运行，可以到爱发电：

**爱发电主页：<https://afdian.com/a/qwq000111>**

爱发电页面会说明每一档支持对应的军衔时长。付款时请在备注中填写你的 Awecean 用户名，订单会通过 Webhook 自动发放军衔。

## 功能

- 敬畏对象：real / fun 分类、主图与图集、简介、名言、别名、标签
- 根号12星系：登记签名星体，非会员外围天体、军衔会员恒星级天体
- 站内信箱：管理员邮件、附件、认领奖励、星标、一键回邮、全部已读
- 军衔会员：图片额度、每日根号数、自定义封面、头像框、挂件
- 邀请码申请：填写用户名和密码提交申请，管理员审核后创建账号并发放邀请码
- FX 模拟交易：简单/标准模式、排行榜、我的当前排名
- 后台：用户、对象、举报、邮件、帮助、申请码、根号数管理
- 双实现：Node.js 本地服务 + Cloudflare Workers/D1 正式部署

## 技术

- 前端：原生 ES Modules、HTML、CSS
- 本地服务：Node.js 原生 HTTP、JSON 持久化
- 正式部署：Cloudflare Workers、D1、对象存储（S3 兼容）
- 图片：按显示尺寸请求缩略图，Cloudflare Cache API，静态资源 WebP
- 会员：爱发电 Webhook + 金额/天数累计，订单幂等

## 预览

| 手机封面 | 桌面封面 |
|---|---|
| ![手机封面](preview/cover-mobile.png) | ![桌面封面](preview/cover-desktop.png) |

| 桌面发现 | 桌面管理台 |
|---|---|
| ![桌面发现](preview/explore-desktop.png) | ![桌面管理台](preview/admin-desktop.png) |

| 登录 | 根号12星系 |
|---|---|
| ![登录](preview/login-desktop.png) | ![根号12星系](preview/galaxy-desktop.png) |

| 设置 | 站内信箱 |
|---|---|
| ![设置](preview/settings-desktop.png) | ![站内信箱](preview/mail-desktop.png) |

## 本地启动

```bash
node server.js
```

或 Windows：

```powershell
.\start.ps1
```

打开 <http://127.0.0.1:4173>。端口可通过 `PORT` 修改：

```powershell
$env:PORT=4174; node server.js
```

## Cloudflare 部署

正式部署使用 Workers + D1，详细步骤见 [README-CLOUDFLARE.md](README-CLOUDFLARE.md)。

主要环境变量：

```text
S3_ENDPOINT
S3_BUCKET
S3_REGION
S3_ACCESS_KEY_ID
S3_SECRET_ACCESS_KEY
AFDIAN_WEBHOOK_SECRET
```

爱发电 Webhook：

```text
https://awecean.top/api/afdian/webhook?token=<AFDIAN_WEBHOOK_SECRET>
```

## 目录

```text
public/       前端资源与页面
server.js     本地 Node.js 服务
worker.mjs    Cloudflare Worker 入口
schema.sql    D1 初始化
preview/      页面截图
docs/         GitHub Pages 宣传页
```

## 安全

- 密码使用 PBKDF2 哈希
- 会话 Cookie：HttpOnly / Secure / SameSite=Lax
- 会话 token 作为兼容层，支持严格 Cookie 环境
- 管理员修改根号数需要重新输入站长密码并记录审计
- 媒体地址做路径穿越校验；上传大小限制；Webhook token 校验
- 不在仓库中保存生产数据、用户密码、S3 密钥或 Webhook 密钥

## License

MIT，见 [LICENSE](LICENSE)。
