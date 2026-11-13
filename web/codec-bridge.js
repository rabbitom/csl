// 桥接 ../js 下的 CSL 库：准备配置、编码、解码、生成代码、配置检查
// 该文件不依赖 DOM，可被 Node 直接导入用于测试

import {
    csl_prepare_config,
    csl_encode,
    csl_decode,
    csl_generate_code,
    csl_util_parse_hex_string,
    csl_util_build_hex_string,
} from '../js/index.js'

export const BUILTIN_TYPES = ['number', 'string', 'bytes', 'boolean', 'object', 'bitmask', 'index', 'array']

const MAX_DEPTH = 64

// ---------- JSON ----------

export function parseJson(text, what = 'JSON') {
    if (text === undefined || String(text).trim() === '') return { ok: true, value: undefined, empty: true }
    try {
        return { ok: true, value: JSON.parse(text) }
    } catch (e) {
        return { ok: false, error: `${what} 格式错误: ${e.message}` }
    }
}

export function stringifyJson(value, indent = 2) {
    return JSON.stringify(value, hexBytesReplacer, indent) ?? ''
}

// bytes 类型解码结果是 Uint8Array，展示为十六进制字符串，便于再次编辑
function hexBytesReplacer(key, value) {
    if (value instanceof Uint8Array) return csl_util_build_hex_string(Array.from(value))
    if (Array.isArray(value) && value.some(v => v instanceof Uint8Array))
        return value.map(v => (v instanceof Uint8Array ? csl_util_build_hex_string(Array.from(v)) : v))
    return value
}

// ---------- 十六进制 ----------

export function hexToBytes(text) {
    const cleaned = String(text ?? '').trim()
    if (cleaned === '') return new Uint8Array(0)
    return new Uint8Array(csl_util_parse_hex_string(cleaned))
}

export function bytesToHex(bytes, glue = '') {
    return csl_util_build_hex_string(Array.from(bytes ?? []), glue)
}

// ---------- 配置准备 ----------

export function prepare(config, types = []) {
    return csl_prepare_config(config, Array.isArray(types) ? types : [])
}

// 沿自定义类型名向下解析，得到真正的字段定义
function resolveConfig(config, types, limit = MAX_DEPTH) {
    let current = config
    let steps = 0
    while (current && !BUILTIN_TYPES.includes(current.type) && types && types[current.type]) {
        current = types[current.type]
        if (++steps > limit) throw new Error(`类型引用层级过深: ${config.type}`)
    }
    return current
}

// 把数据里的十六进制字符串还原成 bytes 字段需要的数组，例如 "F480" -> [244, 128]
export function hydrateValue(value, config, preparedTypes, depth = 0) {
    if (value === null || value === undefined || config === null || config === undefined) return value
    if (depth > MAX_DEPTH) throw new Error('字段层级过深，可能存在循环引用')
    if (value instanceof Uint8Array) return value

    const resolved = resolveConfig(config, preparedTypes)
    if (!resolved) return value

    switch (resolved.type) {
        case 'bytes':
            if (typeof value === 'string') return csl_util_parse_hex_string(value)
            if (Array.isArray(value)) return value.map(item => (typeof item === 'string' ? csl_util_parse_hex_string(item) : item))
            return value
        case 'object':
        case 'bitmask': {
            if (Array.isArray(value) || typeof value !== 'object') return value
            const result = { ...value }
            for (const attribute of resolved.attributes || []) {
                const name = attribute.name
                if (name === undefined || !(name in result)) continue
                if (attribute.type === 'index') {
                    const indexed = pickIndexType(attribute, result[name])
                    result[name] = hydrateValue(result[name], indexed, preparedTypes, depth + 1)
                } else
                    result[name] = hydrateValue(result[name], attribute, preparedTypes, depth + 1)
            }
            return result
        }
        case 'array': {
            if (!Array.isArray(value)) return value
            return value.map(item => hydrateValue(item, resolved.item, preparedTypes, depth + 1))
        }
        default:
            return value
    }
}

function pickIndexType(attribute, value) {
    const types = attribute.types || []
    if (value && typeof value === 'object') {
        const indexValue = value[attribute.indexName]
        const found = types.find(t => Number(t.indexValue) === Number(indexValue))
        if (found) return found
    }
    return types[0]
}

// ---------- 编码 / 解码 / 生成代码 ----------

function build(config, types, rootName) {
    if (config === undefined) throw new Error('config 不能为空')
    const typeList = Array.isArray(types) ? types : []
    const prepared = prepare(config, typeList)
    let rootConfig = prepared.config
    if (rootName && rootName !== '__config__') {
        const named = prepared.types[rootName]
        if (!named) throw new Error(`找不到根类型: ${rootName}`)
        rootConfig = named
    }
    return { prepared, rootConfig, typeList }
}

export function encode({ config, types, value, root, glue = '' }) {
    const { prepared, rootConfig } = build(config, types, root)
    const hydrated = hydrateValue(value, rootConfig, prepared.types)
    const bytes = csl_encode(hydrated, rootConfig, prepared.types)
    return {
        bytes,
        byteLength: bytes.length,
        hex: bytesToHex(bytes, glue),
        constants: prepared.constants,
    }
}

export function decode({ config, types, hex, root, glue = '' }) {
    const { prepared, rootConfig } = build(config, types, root)
    const bytes = hexToBytes(hex)
    const result = csl_decode(bytes, 0, rootConfig, prepared.types)
    return {
        value: result.value,
        byteLength: result.byteLength,
        usedBytes: bytes.length,
        leftoverBytes: bytes.length - result.byteLength,
        json: stringifyJson(result.value),
        constants: prepared.constants,
    }
}

export function generateCode({ config, types, root }) {
    const { prepared, rootConfig, typeList } = build(config, types, root)
    void prepared
    // 把根配置一起交给生成器，输出中才包含根类型定义
    return csl_generate_code([rootConfig], [rootConfig, ...typeList])
}

// ---------- 配置检查 ----------

const FUNC_REF = /(?:len|sum|val)\(([A-Za-z_,]+)\)/g
const FUNC_REF_SOURCE = /(?:len|sum|val)\([A-Za-z_,]+\)/g

function expressionProblems(expr) {
    const problems = []
    if (typeof expr !== 'string') return ['表达式必须是字符串']
    if (/[*/%]/.test(expr)) problems.push('不支持的运算符，乘法请写成 x')
    const lowerHex = expr.match(/0x[0-9A-Fa-f]*[a-f][0-9A-Fa-f]*/g)
    if (lowerHex) problems.push(`十六进制字面量需使用大写字母: ${lowerHex.join(', ')}`)
    const open = (expr.match(/\(/g) || []).length
    const close = (expr.match(/\)/g) || []).length
    if (open !== close) problems.push('括号不匹配')
    // csl_evaluate 先用非锚定的 /\d+/ 匹配数字，再处理括号，所以含数字的分组会得到错误结果
    const bare = expr.replace(FUNC_REF_SOURCE, '·')
    const grouped = bare.match(/\([^)]*\d[^)]*\)/)
    if (grouped) problems.push(`分组括号里出现数字时会被误解析（只取括号里的第一个数字），建议去掉这层括号: ${grouped[0]}`)
    return problems
}

function referencedNames(expr) {
    const names = new Set()
    for (const match of String(expr).matchAll(FUNC_REF))
        match[1].split(',').forEach(name => name && names.add(name))
    return names
}

export function checkConfig(config, types = []) {
    const issues = []
    const knownTypes = new Set((Array.isArray(types) ? types : []).map(t => t && t.name).filter(Boolean))
    const push = (path, level, message) => issues.push({ path, level, message })

    const checkField = (field, path, siblingNames, inObject) => {
        if (!field || typeof field !== 'object') {
            push(path, 'error', '字段定义必须是对象')
            return
        }
        const type = field.type
        if (!type) push(path, 'error', '缺少 type')
        else if (!BUILTIN_TYPES.includes(type) && !knownTypes.has(type))
            push(path, 'warn', `未知类型 "${type}"，内置类型中没有它，types 中也没有同名定义`)

        const needsLength = ['string', 'bytes', 'array', 'bitmask']
        if (needsLength.includes(type) && typeof field.byteLength !== 'number') {
            if (type === 'string' || type === 'array' || type === 'bitmask')
                push(path, 'error', `${type} 需要数字类型的 byteLength`)
            else if (!inObject || typeof field.lengthFunc !== 'string')
                push(path, 'warn', 'bytes 需要 byteLength，或放在 object 中并用 lengthFunc 计算')
        }
        if (type === 'number' && !field.numberType) push(path, 'error', 'number 需要 numberType')
        if (type === 'object' && !Array.isArray(field.attributes)) push(path, 'error', 'object 需要 attributes 数组')
        if (type === 'bitmask' && !Array.isArray(field.attributes)) push(path, 'error', 'bitmask 需要 attributes 数组')
        if (type === 'array' && !field.item) push(path, 'error', 'array 需要 item')
        if (type === 'index') {
            if (!field.indexName) push(path, 'error', 'index 需要 indexName')
            else if (siblingNames.length && !siblingNames.includes(field.indexName))
                push(path, 'warn', `indexName "${field.indexName}" 在同级字段中不存在`)
            if (!Array.isArray(field.types) || field.types.length === 0) push(path, 'error', 'index 需要 types 数组')
            else field.types.forEach((t, i) => {
                if (t.indexValue === undefined) push(`${path}.types[${i}]`, 'error', '缺少 indexValue')
            })
        }
        if (Array.isArray(field.values))
            field.values.forEach((v, i) => {
                if (!v || v.name === undefined || v.value === undefined) push(`${path}.values[${i}]`, 'error', '取值项需要同时有 name 和 value')
            })
        if (field.name === undefined && inObject) push(path, 'warn', 'object 中的字段缺少 name，生成的代码与数据键会不完整')

        for (const key of ['valueFunc', 'lengthFunc']) {
            if (field[key] === undefined) continue
            const problems = expressionProblems(field[key])
            problems.forEach(p => push(`${path}.${key}`, 'error', `"${field[key]}" ${p}`))
            const refs = referencedNames(field[key])
            for (const name of refs)
                if (siblingNames.length && !siblingNames.includes(name))
                    push(`${path}.${key}`, 'warn', `引用了同级不存在的字段 "${name}"`)
        }

        if (Array.isArray(field.attributes)) {
            const names = field.attributes.map(a => a && a.name).filter(Boolean)
            field.attributes.forEach((a, i) => checkField(a, `${path}.attributes[${i}]`, names, true))
        }
        if (Array.isArray(field.types))
            field.types.forEach((t, i) => checkField(t, `${path}.types[${i}]`, siblingNames, type !== 'index'))
        if (field.item) checkField(field.item, `${path}.item`, siblingNames, false)
    }

    if (!config || typeof config !== 'object') push('config', 'error', 'config 必须是 JSON 对象')
    else {
        const rootNames = Array.isArray(config.attributes) ? config.attributes.map(a => a && a.name).filter(Boolean) : []
        checkField(config, 'config', rootNames, Array.isArray(config.attributes))
    }
    ;(Array.isArray(types) ? types : []).forEach((t, i) => {
        if (!t || typeof t !== 'object') { push(`types[${i}]`, 'error', '类型定义必须是对象'); return }
        if (!t.name) push(`types[${i}]`, 'error', '复用类型必须有 name')
        const names = Array.isArray(t.attributes) ? t.attributes.map(a => a && a.name).filter(Boolean) : []
        checkField(t, `types[${i}]${t.name ? `(${t.name})` : ''}`, names, Array.isArray(t.attributes))
    })
    return issues
}
