# apasserbyx

[博客](https://apasserbyx.github.io/) · [项目](https://apasserbyx.github.io/projects/) · [RSS](https://apasserbyx.github.io/feed.xml)

Jekyll / GitHub Pages。主页字标可重播。项目元数据来自 GitHub，首创观察作为独立应用维护。旧工具路径仅提供相关文章入口。



点击网站页脚的「写文章」进入 GitHub，或在 `_posts/` 新建 `YYYY-MM-DD-slug.md`。仓库和网站都是公开的，请勿放入私人草稿或密钥。文章末尾的「编辑文章」会打开对应的源文件。

```markdown
---
title: 如何给海浪配音
topic: 技术笔记
description: 两层滤波噪声怎样变成一阵听得见的潮汐。
minutes: 3

---

正文从这里开始。

## 第一节
```

- 主题可用「技术笔记」「AI 探索」「生活随笔」。标题和导语含特殊符号时请加引号。建议写导语，省略时使用第一段。
- `sample: true` 的文章保留在归档和搜索中，不进首页与 RSS。源文件名参与旧链接解析。发布后优先修改正文，保持文件名和永久地址不变。
- 首页按日期倒序显示三篇。同一天发多篇可显式填写带时区的 `date`。当前站点沿用 `future: true`，未来日期也会立即公开。



## 检查
运行 jekyll build 后执行 python tests/check_build.py。确认站内搜索、收藏、旧文章链接、手机导航及减少动态效果设置。