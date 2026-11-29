# 先声

本地轻量工具：按关键词从多来源找消息，OpenRouter 过滤，再通过 Webhook / 邮件 / 浏览器通知。

文档：

- [docs/需求.md](docs/需求.md)
- [docs/方案.md](docs/方案.md)
- [docs/接口对照.md](docs/接口对照.md)

## 启动

```bash
npm install
npm run dev
```

打开 http://localhost:3000 ，在「设置」里配置 OpenRouter 等密钥。

## 流程

1. 「关键词」加词 → 「立即扫描」
2. 首页看已通过消息与简报
3. 「设置」配密钥并测通知
