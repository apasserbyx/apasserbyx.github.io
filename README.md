# Passerby · 漫游实验室

[在线访问](https://apasserbyx.github.io/) · [改版设计](DESIGN.md) · [RSS](https://apasserbyx.github.io/feed.xml)

Jekyll 负责生成静态页面，浏览器原生模块负责搜索、收藏和互动工具。GitHub Pages 从 `main` 构建并发布。保留旧版的哈希网址和原始插画，旧文章仍在归档里。

## 发一篇文章

点击网站页脚的「写文章」进入 GitHub，或在 `_posts/` 新建 `YYYY-MM-DD-slug.md`。仓库和网站都是公开的，请勿放入私人草稿或密钥。文章末尾的「编辑文章」会打开对应的源文件。

```markdown
---
title: 如何给海浪配音
topic: 技术笔记
description: 两层滤波噪声怎样变成一阵听得见的潮汐。
minutes: 3
tool: focus
---

正文从这里开始。

## 第一节
```

- 主题可用「技术笔记」「AI 探索」「生活随笔」。标题和导语含特殊符号时请加引号。建议写导语，省略时使用第一段。
- `minutes` 和 `tool` 可省略。工具可填 `focus`、`image`、`motion` 或 `postcard`。可用 `cover` 指向站内的自定义图片。
- `sample: true` 的文章保留在归档和搜索中，不进首页与 RSS。源文件名参与旧链接解析。发布后优先修改正文，保持文件名和永久地址不变。
- 首页按日期倒序显示四篇，筛选主题后再取四篇。同一天发多篇可显式填写带时区的 `date`。当前站点沿用 `future: true`，未来日期也会立即公开。

## 改页面与工具

| 位置 | 内容 |
| --- | --- |
| `_layouts/`、`_includes/` | 导航、文章、卡片和图标 |
| `_data/tools.yml`、`_data/projects.yml` | 工具目录和手选的公开仓库 |
| `tools/`、`assets/` | 工具界面、交互脚本、样式和插画 |
| `posts.json`、`feed.xml`、`sitemap.xml` | 由 Jekyll 生成的全文索引、订阅和站点地图 |

全站搜索支持 Ctrl 或 Command 加 K、斜杠、上下键、回车和 Esc。正文索引首次打开搜索时加载。项目页会向 GitHub 请求其他公开仓库，接口不可用时保留精选项目。收藏、主题与计时状态保存在浏览器中。图片转换器只处理单张静态图像，输出上限为 1600 万像素、单边 8192 像素。明信片内容仅在当前页面中使用。海浪声由 Web Audio 在手动开启后合成。

## 本地检查

用带有 `github-pages` 和 `webrick` 的 Ruby 环境，在仓库中运行以下命令。直接打开模板文件无法渲染 Liquid。

```sh
jekyll build
python tests/check_build.py
jekyll serve
```

构建检查只需要 Python 3.9 以上的标准库，覆盖站内链接、锚点、文章地址、JSON、XML 和站点地图。用本地服务器验证昼夜主题和小屏布局。交互回归可依次测试旧链接、收藏与全站检索、专注钟暂停和刷新、动画逐帧、透明图转换、明信片导出。

- [旧文章入口](https://apasserbyx.github.io/#post/_posts%2F2026-12-15-sample0.md)
- [第 11 帧](https://apasserbyx.github.io/tools/motion/?frame=11)
- [透明云朵示例](https://apasserbyx.github.io/tools/image/?demo=cloud)
