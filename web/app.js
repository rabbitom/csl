// CSL Web 编辑器：Vue 3 + Element Plus，编解码与代码生成全部调用 ../js 下的库

import {
    prepare,
    encode,
    decode,
    generateCode,
    checkConfig,
    parseJson,
    hexToBytes,
} from './codec-bridge.js'
import { EXAMPLES, BLANK } from './examples.js'

const STORAGE_KEY = 'csl-web-state-v1'

const ROOT_CONFIG = '__config__'

// ---------- 应用 ----------

const template = `
<div class="page">
  <header class="topbar">
    <div class="title">
      <h1>CSL 编解码工作台</h1>
      <span class="sub">config / types · 十六进制 · 数据 · 代码 —— 调用 js 目录下的 CSL 库</span>
    </div>
    <div class="controls">
      <el-select v-model="exampleKey" placeholder="示例" size="small" class="w-180" @change="applyExample">
        <el-option v-for="item in EXAMPLES" :key="item.key" :label="item.label" :value="item.key" />
        <el-option label="空白模板" value="__blank__" />
      </el-select>
      <el-select v-model="root" placeholder="根配置" size="small" class="w-150">
        <el-option label="config" :value="ROOT_CONFIG" />
        <el-option v-for="name in typeNames" :key="name" :label="'types: ' + name" :value="name" />
      </el-select>
      <el-select v-model="glue" placeholder="分隔符" size="small" class="w-110">
        <el-option label="无分隔" value="" />
        <el-option label="空格" value=" " />
        <el-option label="冒号" value=":" />
      </el-select>
      <el-tooltip content="输入变化时自动重新编解码并生成代码" placement="bottom">
        <el-switch v-model="auto" size="small" active-text="自动" />
      </el-tooltip>
      <el-tooltip content="切换深色主题" placement="bottom">
        <el-switch v-model="dark" size="small" active-text="深色" />
      </el-tooltip>
    </div>
    <div class="actions">
      <el-button type="primary" size="small" @click="doEncode">数据 → 十六进制</el-button>
      <el-button type="primary" size="small" plain @click="doDecode">十六进制 → 数据</el-button>
      <el-button size="small" @click="doGenerate()">生成代码</el-button>
      <el-button size="small" @click="doCheck()">检查配置</el-button>
      <el-dropdown trigger="click" size="small" @command="onFileCommand">
        <el-button size="small">配置文件 ▾</el-button>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item command="export">导出 config + types</el-dropdown-item>
            <el-dropdown-item command="import">导入 config + types</el-dropdown-item>
            <el-dropdown-item command="format">格式化所有 JSON</el-dropdown-item>
            <el-dropdown-item command="reset">清空所有输入</el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
    </div>
  </header>

  <div v-if="exampleNote" class="note">{{ exampleNote }}</div>

  <main class="grid">
    <section class="pane">
      <div class="pane-head">
        <span class="pane-title">1 · config 与 types</span>
        <div class="pane-tools">
          <el-tag v-if="issues.length" size="small" :type="issueTagType" effect="dark">{{ issues.length }} 个问题</el-tag>
          <el-tag v-else-if="checked" size="small" type="success" effect="dark">配置可用</el-tag>
          <el-button link size="small" @click="formatJson('config')">格式化</el-button>
        </div>
      </div>
      <div class="pane-body">
        <el-tabs v-model="configTab" class="fill-tabs">
          <el-tab-pane label="config" name="config">
            <el-input v-model="configText" type="textarea" :autosize="textSize" spellcheck="false"
                      class="mono" placeholder="{ &quot;type&quot;: &quot;object&quot;, &quot;attributes&quot;: [] }"
                      @input="onConfigInput" />
          </el-tab-pane>
          <el-tab-pane name="types">
            <template #label>types<span v-if="typeNames.length"> ({{ typeNames.length }})</span></template>
            <el-input v-model="typesText" type="textarea" :autosize="textSize" spellcheck="false"
                      class="mono" placeholder="[ { &quot;name&quot;: &quot;point&quot;, &quot;type&quot;: &quot;object&quot; } ]"
                      @input="onConfigInput" />
          </el-tab-pane>
        </el-tabs>
      </div>
      <div class="pane-foot">
        <div v-if="configError || typesError" class="err">{{ configError || typesError }}</div>
        <ul v-if="issues.length" class="issues">
          <li v-for="(issue, i) in issues" :key="i" :class="issue.level">
            <span class="issue-path">{{ issue.path }}</span> {{ issue.message }}
          </li>
        </ul>
        <div v-if="constantsText" class="consts">
          <span class="consts-label">constants</span><code>{{ constantsText }}</code>
        </div>
      </div>
    </section>

    <section class="pane">
      <div class="pane-head">
        <span class="pane-title">2 · 十六进制字符串（编码结果）</span>
        <div class="pane-tools">
          <el-tag size="small" type="info">{{ hexBytes.length }} 字节</el-tag>
          <el-button link size="small" @click="copy(hexText)">复制</el-button>
        </div>
      </div>
      <div class="pane-body">
        <el-input v-model="hexText" type="textarea" :autosize="bigSize" spellcheck="false"
                  class="mono" placeholder="F480050101020380" @input="onHexInput" />
        <div v-if="hexBytes.length" class="byte-grid">
          <span v-for="(b, i) in visibleBytes" :key="i" class="byte" :title="'偏移 ' + i">{{ hex2(b) }}</span>
          <span v-if="hiddenBytes" class="byte more">+{{ hiddenBytes }} 字节</span>
        </div>
      </div>
      <div class="pane-foot">
        <div v-if="decodeError" class="err">{{ decodeError }}</div>
        <div v-else-if="decodedInfo" class="ok">解码消耗 {{ decodedInfo.byteLength }} 字节{{ decodedInfo.leftoverBytes ? '，剩余 ' + decodedInfo.leftoverBytes + ' 字节未使用' : '' }}</div>
        <div v-else class="hint">支持空格、冒号、0x 前缀等混合写法；此区域可编辑，改动后自动解码。</div>
      </div>
    </section>

    <section class="pane">
      <div class="pane-head">
        <span class="pane-title">3 · 数据（解码结果）</span>
        <div class="pane-tools">
          <el-button link size="small" @click="formatJson('data')">格式化</el-button>
          <el-button link size="small" @click="copy(dataText)">复制</el-button>
        </div>
      </div>
      <div class="pane-body">
        <el-input v-model="dataText" type="textarea" :autosize="textSize" spellcheck="false"
                  class="mono" placeholder="{ &quot;command&quot;: 1, &quot;payload&quot;: &quot;010203&quot; }"
                  @input="onDataInput" />
      </div>
      <div class="pane-foot">
        <div v-if="dataError" class="err">{{ dataError }}</div>
        <div v-else-if="encodeError" class="err">{{ encodeError }}</div>
        <div v-else-if="encodedInfo" class="ok">编码得到 {{ encodedInfo.byteLength }} 字节：{{ encodedInfo.hex }}</div>
        <div v-else class="hint">bytes 值可写成十六进制字符串或数组；config 里给了 value 的字段以 config 为准，数据里给了值的字段不会再执行 valueFunc。</div>
      </div>
    </section>

    <section class="pane">
      <div class="pane-head">
        <span class="pane-title">4 · 代码（由 config 与 types 生成）</span>
        <div class="pane-tools">
          <el-tag size="small" type="info">TypeScript</el-tag>
          <el-button link size="small" @click="copy(codeText)">复制</el-button>
        </div>
      </div>
      <div class="pane-body">
        <el-input :model-value="codeText || codePlaceholder" type="textarea" :autosize="bigSize" spellcheck="false"
                  readonly class="mono code-view" :class="{ placeholder: !codeText }" />
      </div>
      <div class="pane-foot">
        <div v-if="generateError" class="err">{{ generateError }}</div>
        <div v-else class="hint">csl_generate_code 输出类型定义与枚举；object/bitmask 需 attributes 都有 name 与 type 才能生成。</div>
      </div>
    </section>
  </main>

  <footer class="statusbar">
    <span class="dot" :class="status.level"></span>
    <span class="status-text">{{ status.message }}</span>
    <span class="status-time">{{ status.time }}</span>
  </footer>

  <input ref="fileInput" type="file" accept="application/json,.json" style="display:none" @change="onFileChosen" />
</div>
`

export function createApp(Vue, ElementPlus) {
    return Vue.createApp({
        template,
        setup() {
            const { ref, computed, reactive, onMounted, watch, nextTick } = Vue
            const { ElMessage } = ElementPlus

            const EXAMPLE_LIST = EXAMPLES
            const exampleKey = ref('')
            const exampleNote = ref('')
            const root = ref(ROOT_CONFIG)
            const glue = ref('')
            const auto = ref(true)
            const dark = ref(false)
            const configTab = ref('config')

            const configText = ref('')
            const typesText = ref('[]')
            const hexText = ref('')
            const dataText = ref('')
            const codeText = ref('')

            const configError = ref('')
            const typesError = ref('')
            const dataError = ref('')
            const encodeError = ref('')
            const decodeError = ref('')
            const generateError = ref('')

            const issues = ref([])
            const checked = ref(false)
            const constants = ref({})
            const encodedInfo = ref(null)
            const decodedInfo = ref(null)
            const status = reactive({ level: 'idle', message: '就绪', time: '' })
            const fileInput = ref(null)

            const textSize = { minRows: 10, maxRows: 24 }
            const bigSize = { minRows: 12, maxRows: 24 }
            const codePlaceholder = '// 点击“生成代码”或开启自动模式'

            // 避免自动模式下的回写循环：记录最后一次由谁触发
            let applying = false
            let lastSource = 'data'

            const parsedTypes = computed(() => {
                const result = parseJson(typesText.value, 'types')
                if (!result.ok) return null
                const list = result.value === undefined ? [] : result.value
                return Array.isArray(list) ? list : null
            })

            const typeNames = computed(() => parsedTypes.value
                ? parsedTypes.value.map(t => t && t.name).filter(Boolean)
                : [])

            const parsedConfig = computed(() => {
                const result = parseJson(configText.value, 'config')
                return result.ok && result.value && typeof result.value === 'object' ? result.value : null
            })

            const hexBytes = computed(() => {
                try { return Array.from(hexToBytes(hexText.value)) } catch (e) { return [] }
            })
            const visibleBytes = computed(() => hexBytes.value.slice(0, 512))
            const hiddenBytes = computed(() => Math.max(0, hexBytes.value.length - 512))

            const constantsText = computed(() => {
                const keys = Object.keys(constants.value || {})
                if (!keys.length) return ''
                return JSON.stringify(constants.value)
            })

            const issueTagType = computed(() =>
                issues.value.some(i => i.level === 'error') ? 'danger' : 'warning')

            function stamp() {
                const now = new Date()
                return now.toTimeString().slice(0, 8)
            }

            function setStatus(level, message) {
                status.level = level
                status.message = message
                status.time = stamp()
            }

            function hex2(n) {
                return n.toString(16).toUpperCase().padStart(2, '0')
            }

            // ---------- 解析 + 检查 ----------

            function readInputs() {
                configError.value = ''
                typesError.value = ''
                const configResult = parseJson(configText.value, 'config')
                if (!configResult.ok) configError.value = configResult.error
                const typesResult = parseJson(typesText.value, 'types')
                if (!typesResult.ok) typesError.value = typesResult.error
                if (configError.value || typesError.value) return null
                const config = configResult.value
                if (!config || typeof config !== 'object' || Array.isArray(config)) {
                    configError.value = 'config 必须是一个 JSON 对象'
                    return null
                }
                const types = typesResult.value === undefined ? [] : typesResult.value
                if (!Array.isArray(types)) {
                    typesError.value = 'types 必须是一个 JSON 数组'
                    return null
                }
                return { config, types }
            }

            function readData() {
                dataError.value = ''
                const result = parseJson(dataText.value, '数据')
                if (!result.ok) {
                    dataError.value = result.error
                    return { error: true }
                }
                return { value: result.value }
            }

            function doCheck(quiet) {
                const input = readInputs()
                issues.value = []
                checked.value = false
                constants.value = {}
                if (!input) return null
                try {
                    issues.value = checkConfig(input.config, input.types)
                    constants.value = prepare(input.config, input.types).constants || {}
                    checked.value = true
                    if (!quiet) {
                        const errors = issues.value.filter(i => i.level === 'error').length
                        setStatus(errors ? 'error' : 'ok',
                            errors ? `检查完成：${errors} 个错误，${issues.value.length - errors} 个提示`
                                : (issues.value.length ? `检查完成：${issues.value.length} 个提示` : '检查完成：没有发现问题'))
                    }
                } catch (e) {
                    issues.value = [{ path: 'config', level: 'error', message: describe(e) }]
                    setStatus('error', `准备配置失败：${describe(e)}`)
                    return null
                }
                return input
            }

            function describe(e) {
                if (!e) return '未知错误'
                let message = e.message || String(e)
                if (e.cause && typeof e.cause === 'object' && !Array.isArray(e.cause)) {
                    const details = Object.keys(e.cause).filter(k => k !== 'data').map(k => `${k}=${jsonShort(e.cause[k])}`)
                    if (details.length) message += ` (${details.join(', ')})`
                }
                return message
            }

            function jsonShort(v) {
                const s = typeof v === 'string' ? v : (() => { try { return JSON.stringify(v) } catch (e) { return String(v) } })()
                return s && s.length > 80 ? s.slice(0, 80) + '…' : s
            }

            // ---------- 三个动作 ----------

            function doEncode() {
                const input = readInputs()
                encodeError.value = ''
                decodedInfo.value = null
                if (!input) {
                    setStatus('error', configError.value || typesError.value)
                    return false
                }
                const data = readData()
                if (data.error) {
                    setStatus('error', dataError.value)
                    return false
                }
                if (data.value === undefined) {
                    encodeError.value = '数据为空'
                    setStatus('warn', '数据为空，无法编码')
                    return false
                }
                try {
                    const result = encode({ ...input, value: data.value, root: root.value, glue: glue.value })
                    apply(() => { hexText.value = result.hex })
                    constants.value = result.constants
                    encodedInfo.value = { byteLength: result.byteLength, hex: result.hex }
                    decodeError.value = ''
                    setStatus('ok', `编码完成：${result.byteLength} 字节`)
                    return true
                } catch (e) {
                    encodeError.value = describe(e)
                    setStatus('error', `编码失败：${describe(e)}`)
                    return false
                }
            }

            function doDecode() {
                const input = readInputs()
                decodeError.value = ''
                encodedInfo.value = null
                if (!input) {
                    setStatus('error', configError.value || typesError.value)
                    return false
                }
                if (String(hexText.value).trim() === '') {
                    decodeError.value = '十六进制字符串为空'
                    setStatus('warn', '十六进制字符串为空，无法解码')
                    return false
                }
                try {
                    const result = decode({ ...input, hex: hexText.value, root: root.value, glue: glue.value })
                    apply(() => { dataText.value = result.json })
                    constants.value = result.constants
                    decodedInfo.value = result
                    dataError.value = ''
                    setStatus('ok', `解码完成：消耗 ${result.byteLength} 字节 / 共 ${result.usedBytes} 字节`)
                    return true
                } catch (e) {
                    decodeError.value = describe(e)
                    setStatus('error', `解码失败：${describe(e)}`)
                    return false
                }
            }

            function doGenerate(quiet) {
                const input = readInputs()
                generateError.value = ''
                if (!input) {
                    if (!quiet) setStatus('error', configError.value || typesError.value)
                    return false
                }
                try {
                    const code = generateCode({ ...input, root: root.value })
                    apply(() => { codeText.value = code })
                    if (!quiet) {
                        setStatus(code ? 'ok' : 'warn',
                            code ? `代码生成完成：${code.split('\n').length} 行` : '代码生成完成：没有可导出的命名类型，检查 config 与 types 里的 name')
                    }
                    return true
                } catch (e) {
                    generateError.value = describe(e)
                    setStatus('error', `生成代码失败：${describe(e)}`)
                    return false
                }
            }

            function apply(fn) {
                applying = true
                fn()
                nextTick(() => { applying = false })
            }

            // ---------- 自动模式 ----------

            let timer = null
            function scheduleAuto(delay = 250) {
                if (!auto.value) return
                clearTimeout(timer)
                timer = setTimeout(runAuto, delay)
            }

            function runAuto() {
                if (applying) return
                doCheck(true)
                if (configError.value || typesError.value) {
                    setStatus('error', configError.value || typesError.value)
                    return
                }
                if (lastSource === 'hex') doDecode()
                else if (lastSource === 'data') doEncode()
                else if (String(hexText.value).trim() !== '') doDecode()
                else doEncode()
                doGenerate(true)
            }

            function onConfigInput() {
                lastSource = 'config'
                scheduleAuto(400)
            }
            function onHexInput() {
                if (applying) return
                lastSource = 'hex'
                scheduleAuto(400)
            }
            function onDataInput() {
                if (applying) return
                lastSource = 'data'
                scheduleAuto(400)
            }

            watch([root, glue], () => { if (auto.value) scheduleAuto(0) })
            watch(auto, on => { if (on) scheduleAuto(0) })
            watch(dark, on => document.documentElement.classList.toggle('dark', !!on))

            // ---------- 工具 ----------

            function formatJson(which) {
                if (which === 'data') {
                    const result = parseJson(dataText.value, '数据')
                    if (!result.ok) return ElMessage.error(result.error)
                    apply(() => { dataText.value = JSON.stringify(result.value, null, 2) })
                    return
                }
                const source = which === 'types' ? typesText : configText
                const result = parseJson(source.value, which)
                if (!result.ok) return ElMessage.error(result.error)
                apply(() => { source.value = JSON.stringify(result.value, null, 2) })
            }

            async function copy(text) {
                if (!text) return ElMessage.info('没有内容可复制')
                try {
                    await navigator.clipboard.writeText(text)
                    ElMessage.success('已复制到剪贴板')
                } catch (e) {
                    const area = document.createElement('textarea')
                    area.value = text
                    document.body.appendChild(area)
                    area.select()
                    document.execCommand('copy')
                    area.remove()
                    ElMessage.success('已复制到剪贴板')
                }
            }

            function applyExample(key) {
                const example = key === '__blank__' ? BLANK : EXAMPLE_LIST.find(e => e.key === key)
                if (!example) return
                exampleKey.value = key
                exampleNote.value = example.note || ''
                apply(() => {
                    configText.value = JSON.stringify(example.config, null, 2)
                    typesText.value = JSON.stringify(example.types || [], null, 2)
                    dataText.value = JSON.stringify(example.data, null, 2)
                    codeText.value = ''
                })
                root.value = ROOT_CONFIG
                lastSource = 'data'
                doCheck(true)
                doEncode()
                doGenerate()
                setStatus('ok', `已载入示例：${example.label}`)
            }

            function onFileCommand(command) {
                if (command === 'export') exportConfig()
                else if (command === 'import') fileInput.value && fileInput.value.click()
                else if (command === 'format') { formatJson('config'); formatJson('types'); formatJson('data') }
                else if (command === 'reset') {
                    apply(() => {
                        configText.value = ''
                        typesText.value = '[]'
                        hexText.value = ''
                        dataText.value = ''
                        codeText.value = ''
                    })
                    issues.value = []
                    checked.value = false
                    constants.value = {}
                    exampleNote.value = ''
                    setStatus('idle', '已清空')
                }
            }

            function exportConfig() {
                const input = readInputs()
                if (!input) return ElMessage.error(configError.value || typesError.value)
                const blob = new Blob([JSON.stringify({ config: input.config, types: input.types }, null, 2)], { type: 'application/json' })
                const url = URL.createObjectURL(blob)
                const a = document.createElement('a')
                a.href = url
                a.download = 'csl-config.json'
                a.click()
                URL.revokeObjectURL(url)
                ElMessage.success('已导出 csl-config.json')
            }

            function onFileChosen(event) {
                const file = event.target.files && event.target.files[0]
                if (!file) return
                const reader = new FileReader()
                reader.onload = () => {
                    const result = parseJson(String(reader.result), '文件')
                    if (!result.ok) return ElMessage.error(result.error)
                    const data = result.value || {}
                    const config = data.config !== undefined ? data.config : data
                    const types = data.types !== undefined ? data.types : (Array.isArray(data) ? data : [])
                    apply(() => {
                        configText.value = JSON.stringify(config, null, 2)
                        typesText.value = JSON.stringify(types, null, 2)
                    })
                    exampleKey.value = ''
                    exampleNote.value = ''
                    lastSource = 'config'
                    scheduleAuto(0)
                    ElMessage.success(`已导入 ${file.name}`)
                }
                reader.readAsText(file)
                event.target.value = ''
            }

            // ---------- 持久化 ----------

            let saveTimer = null
            function scheduleSave() {
                clearTimeout(saveTimer)
                saveTimer = setTimeout(() => {
                    try {
                        localStorage.setItem(STORAGE_KEY, JSON.stringify({
                            exampleKey: exampleKey.value, root: root.value, glue: glue.value,
                            auto: auto.value, dark: dark.value, configTab: configTab.value,
                            configText: configText.value, typesText: typesText.value,
                            hexText: hexText.value, dataText: dataText.value, codeText: codeText.value,
                        }))
                    } catch (e) { /* 存储不可用时忽略 */ }
                }, 400)
            }

            watch([configText, typesText, hexText, dataText, codeText, root, glue, auto, dark], scheduleSave)

            onMounted(() => {
                let saved = null
                try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null') } catch (e) { saved = null }
                if (saved && saved.configText) {
                    exampleKey.value = saved.exampleKey || ''
                    root.value = saved.root || ROOT_CONFIG
                    glue.value = saved.glue ?? ''
                    auto.value = saved.auto !== false
                    dark.value = !!saved.dark
                    configTab.value = saved.configTab || 'config'
                    apply(() => {
                        configText.value = saved.configText || ''
                        typesText.value = saved.typesText || '[]'
                        hexText.value = saved.hexText || ''
                        dataText.value = saved.dataText || ''
                        codeText.value = saved.codeText || ''
                    })
                    lastSource = String(saved.hexText || '').trim() ? 'hex' : 'data'
                    const restored = EXAMPLE_LIST.find(e => e.key === exampleKey.value)
                    exampleNote.value = restored ? (restored.note || '') : ''
                    doCheck(true)
                    scheduleAuto(0)
                    setStatus('idle', '已恢复上次编辑的内容')
                } else {
                    applyExample(EXAMPLE_LIST[0].key)
                }
            })

            return {
                EXAMPLES: EXAMPLE_LIST, ROOT_CONFIG,
                exampleKey, exampleNote, root, glue, auto, dark, configTab,
                configText, typesText, hexText, dataText, codeText,
                configError, typesError, dataError, encodeError, decodeError, generateError,
                issues, checked, encodedInfo, decodedInfo, status, fileInput,
                textSize, bigSize, codePlaceholder,
                typeNames, hexBytes, visibleBytes, hiddenBytes, constantsText, issueTagType,
                hex2, doEncode, doDecode, doGenerate, doCheck,
                onConfigInput, onHexInput, onDataInput, formatJson, copy,
                applyExample, onFileCommand, onFileChosen,
            }
        },
    })
}

// ---------- 启动 ----------

// 依赖加载与应用挂载在 main.js 中完成
