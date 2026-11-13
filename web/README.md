# CSL Web 编辑器

配置编辑 + 在线编解码 + 代码生成的单页工具，四个区域分别是：config 与 types、十六进制字符串（编码结果）、数据（解码结果）、代码（由 config 与 types 生成）。
所有编解码和代码生成都直接调用 `../js` 目录下的库（`csl_encode` / `csl_decode` / `csl_generate_code` / `csl_prepare_config`），页面本身不重复实现协议逻辑。

## 运行

页面用 ES Module 引入 `../js/index.js`，浏览器的 `file://` 协议不允许这样做，所以需要一个本地静态服务器（仓库根目录为站点根）：

```bash
node web/serve.mjs          # 默认端口 5173，也可以 node web/serve.mjs 8080
```

然后打开 http://localhost:5173/web/ 。其他等价方式：

```bash
npx serve .                 # 打开 http://localhost:3000/web/
python -m http.server       # 打开 http://localhost:8000/web/
```

Vue 3 与 Element Plus 从 CDN（unpkg，备用 jsdelivr）加载，首次打开需要网络；CSL 库来自本地 `js` 目录，改完刷新页面即可生效。

## 文件

- `index.html` — 页面骨架，只引用 `main.js` 与 `style.css`
- `main.js` — 加载 CDN 依赖并挂载应用
- `app.js` — Vue 组件（模板 + 交互逻辑）
- `codec-bridge.js` — 对 `js` 库的封装：准备配置、bytes 与十六进制字符串互转、配置检查
- `examples.js` — 内置示例（帧校验和、索引类型、位掩码、类型复用、基础类型）
- `serve.mjs` — 零依赖静态服务器
- `selftest.mjs` — 在 Node 里验证桥接逻辑：`node web/selftest.mjs`

## 使用要点

- 四个区域都可以编辑。改「数据」自动编码写入「十六进制字符串」；改「十六进制字符串」自动解码写入「数据」；关掉顶栏的「自动」开关后只能用按钮手动触发。
- `bytes` 字段的值可以写成十六进制字符串（`"0A0B0C"`，也接受 `0x` 前缀和空格/冒号分隔），也可以写成十进制数组；解码结果里的 `bytes` 会以十六进制字符串显示。
- 值的优先级由库决定：config 里写了 `value` 的字段以 config 为准；数据里已经给出值的字段不会再执行 `valueFunc`。所以想看到表达式重新计算，就把对应的 `length`、`checksum` 从数据里删掉。
- 顶栏「根配置」可以选择 config 本身或 `types` 里的某个命名类型，选谁就以谁为编解码入口。
- 「分隔符」只影响十六进制字符串的展示形式，不影响字节内容。
- 「检查配置」会给出 JSON 之外的语义问题，例如 `string` 缺少 `byteLength`、`number` 缺少 `numberType`、未知类型名、表达式写法错误等；表达式规则见 `examples.js` 顶部注释（运算符只有 `+ - x &`，十六进制必须大写，`&` 优先级最高）。
- 编辑内容保存在 localStorage，刷新后自动恢复；「配置文件」菜单可以导入或导出 `{ config, types }` 的 JSON 文件。
