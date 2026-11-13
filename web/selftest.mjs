// 自检脚本：在 Node 里跑一遍 web 页面用到的桥接逻辑（不依赖浏览器）
// 用法：node web/selftest.mjs

import { encode, decode, generateCode, checkConfig, prepare, hydrateValue } from './codec-bridge.js'
import { EXAMPLES } from './examples.js'

let failures = 0
function check(name, actual, expected) {
    const a = JSON.stringify(actual)
    const e = JSON.stringify(expected)
    if (a !== e) {
        failures++
        console.log(`FAIL ${name}\n  actual:   ${a}\n  expected: ${e}`)
    } else {
        console.log(`ok   ${name} => ${a}`)
    }
}

function expectError(name, fn) {
    try {
        const result = fn()
        failures++
        console.log(`FAIL ${name} 期望抛错，实际得到 ${JSON.stringify(result)}`)
    } catch (e) {
        console.log(`ok   ${name} => ${e.message}`)
    }
}

for (const example of EXAMPLES) {
    console.log(`\n=== ${example.key}: ${example.label} ===`)
    console.log('检查配置:', JSON.stringify(checkConfig(example.config, example.types)))

    const enc = encode({ config: example.config, types: example.types, value: example.data, glue: '' })
    console.log(`编码: ${enc.hex} (${enc.byteLength} 字节)`)

    const dec = decode({ config: example.config, types: example.types, hex: enc.hex })
    console.log(`解码: ${dec.json.replace(/\s+/g, ' ')} 消耗 ${dec.byteLength} 字节，剩余 ${dec.leftoverBytes}`)

    check(`${example.key} 再次编码`, encode({ config: example.config, types: example.types, value: JSON.parse(dec.json) }).hex, enc.hex)
    console.log('生成代码:\n' + generateCode({ config: example.config, types: example.types }))
    console.log('constants:', JSON.stringify(enc.constants))
}

console.log('\n=== 分隔符 / 根类型 / 值转换 ===')
const frame = EXAMPLES[0]
check('帧编码结果', encode({ config: frame.config, types: frame.types, value: frame.data }).hex, 'F480050101020380')
check('空格分隔', encode({ config: frame.config, types: frame.types, value: frame.data, glue: ' ' }).hex, 'F4 80 05 01 01 02 03 80')
check('冒号分隔', encode({ config: frame.config, types: frame.types, value: frame.data, glue: ':' }).hex, 'F4:80:05:01:01:02:03:80')

const reused = EXAMPLES.find(e => e.key === 'types')
const pointHex = encode({ config: reused.config, types: reused.types, value: { x: 1, y: -2 }, root: 'point' }).hex
check('根类型 point 编码', pointHex, '0100FEFF')
check('根类型 point 解码', decode({ config: reused.config, types: reused.types, hex: pointHex, root: 'point' }).value, { x: 1, y: -2 })

const prepared = prepare(reused.config, reused.types)
check('bytes 值用十六进制字符串', hydrateValue('0A0B', { type: 'bytes' }, prepared.types), [10, 11])
const basic = EXAMPLES.find(e => e.key === 'basic')
check('嵌套 bytes', hydrateValue({ raw: '0A0B' }, basic.config, prepare(basic.config, basic.types).types).raw, [10, 11])
check('hex 字符串字段保持不变', hydrateValue({ id: 'deadbeef' }, reused.config, prepared.types).id, 'deadbeef')

console.log('\n=== 错误处理 ===')
expectError('缺少字段值', () => encode({ config: frame.config, types: frame.types, value: {} }))
expectError('字节数不足', () => decode({ config: frame.config, types: frame.types, hex: 'F4' }))
expectError('config 为空', () => encode({ config: undefined, types: [], value: 1 }))
expectError('根类型不存在', () => encode({ config: frame.config, types: [], value: 1, root: 'nope' }))
expectError('语法错误', () => encode({ config: { type: 'object' }, types: [], value: 1 }))

const bracketed = JSON.parse(JSON.stringify(frame.config))
bracketed.attributes[4].valueFunc = '(0x100-sum(header,length,command,payload))&0xFF'
console.log('分组括号的提示:', JSON.stringify(checkConfig(bracketed, [])))
const lowerHex = JSON.parse(JSON.stringify(frame.config))
lowerHex.attributes[4].valueFunc = '0x100-sum(header,length,command,payload)&0xff'
console.log('小写十六进制的提示:', JSON.stringify(checkConfig(lowerHex, [])))
const missingType = JSON.parse(JSON.stringify(frame.config))
missingType.attributes.push({ name: 'extra', type: 'unknownType' })
console.log('未知类型的提示:', JSON.stringify(checkConfig(missingType, frame.types)))

console.log(failures ? `\n${failures} 项失败` : '\n全部通过')
process.exit(failures ? 1 : 0)
