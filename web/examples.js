// 页面内置示例：每个示例都可直接编码 / 解码 / 生成代码
// 表达式约定（见 SPEC.md 与 js/codec.js 中的 csl_evaluate）：
//   len(字段名) 取字节长度、sum(字段名) 取字节之和、val(字段名) 取已解码的值
//   运算符只有 + - x &，其中 & 优先级最高，其次是 x、+、-
//   十六进制字面量必须使用大写字母（如 0xFF），乘法写成 x
//   只用于分组的括号不要包住含数字的表达式，库会把括号里的第一个数字当作整个表达式的值

export const EXAMPLES = [
    {
        key: 'frame',
        label: '帧：长度 + 数据 + 校验和',
        note: '固定帧头 header；length 编码时由 valueFunc 计算，解码时 payload 用 lengthFunc 求长度；checksum 由 sum 表达式算出。',
        config: {
            name: 'frame',
            type: 'object',
            attributes: [
                { name: 'header', type: 'bytes', byteLength: 2, value: [244, 128] },
                { name: 'length', type: 'number', numberType: 'uint8', valueFunc: 'len(payload)+2' },
                { name: 'command', type: 'number', numberType: 'uint8', values: [
                    { name: 'read', value: 1 },
                    { name: 'write', value: 2 },
                ] },
                { name: 'payload', type: 'bytes', lengthFunc: 'val(length)-2' },
                { name: 'checksum', type: 'number', numberType: 'uint8', valueFunc: '0x100-sum(header,length,command,payload)&0xFF' },
            ],
        },
        types: [],
        data: { command: 1, payload: '010203' },
    },
    {
        key: 'index',
        label: '索引类型：同一字段不同结构',
        note: 'info 的类型由同级的 category 值决定，index 必须写在 object 的 attributes 里。',
        config: {
            name: 'media',
            type: 'object',
            attributes: [
                { name: 'category', type: 'number', numberType: 'uint8', values: [
                    { name: 'book', value: 1 },
                    { name: 'movie', value: 2 },
                ] },
                { name: 'count', type: 'number', numberType: 'uint8' },
                { name: 'info', type: 'index', indexName: 'category', types: [
                    { indexValue: 1, name: 'bookInfo', type: 'object', attributes: [
                        { name: 'pages', type: 'number', numberType: 'uint16be' },
                        { name: 'title', type: 'string', byteLength: 8 },
                    ] },
                    { indexValue: 2, name: 'movieInfo', type: 'object', attributes: [
                        { name: 'minutes', type: 'number', numberType: 'uint8' },
                        { name: 'quality', type: 'string', byteLength: 8 },
                    ] },
                ] },
            ],
        },
        types: [],
        data: { category: 1, count: 1, info: { pages: 320, title: 'CSL' } },
    },
    {
        key: 'bitmask',
        label: '位掩码：一个字节里的多个字段',
        note: 'mask 指定各字段的位，shift 可省略（由 mask 推算）；byteLength 大于 1 时必须给出 endian。',
        config: {
            name: 'flags',
            type: 'bitmask',
            byteLength: 2,
            endian: 'little',
            attributes: [
                { name: 'enabled', type: 'boolean', mask: 0x01 },
                { name: 'mode', type: 'number', numberType: 'uint8', mask: 0x06, values: [
                    { name: 'slow', value: 1 },
                    { name: 'fast', value: 2 },
                    { name: 'turbo', value: 3 },
                ] },
                { name: 'reserved', type: 'number', numberType: 'uint8', mask: 0xF0 },
                { name: 'urgent', type: 'boolean', mask: 0x0100 },
            ],
        },
        types: [],
        data: { enabled: true, mode: 2, reserved: 5, urgent: true },
    },
    {
        key: 'types',
        label: '类型复用：数组与自定义类型',
        note: 'version 之外的字段都引用 types 中的定义，point 被数组元素复用；bytes 值写成十六进制字符串即可。',
        config: {
            name: 'packet',
            type: 'object',
            attributes: [
                { name: 'version', type: 'number', numberType: 'uint8' },
                { name: 'id', type: 'hexId' },
                { name: 'name', type: 'text' },
                { name: 'points', type: 'array', byteLength: 8, item: { type: 'point' } },
                { name: 'kind', type: 'kind' },
            ],
        },
        types: [
            { name: 'hexId', type: 'string', encoding: 'hex', byteLength: 4 },
            { name: 'text', type: 'string', byteLength: 6 },
            { name: 'point', type: 'object', attributes: [
                { name: 'x', type: 'number', numberType: 'int16le' },
                { name: 'y', type: 'number', numberType: 'int16le' },
            ] },
            { name: 'kind', type: 'number', numberType: 'uint8', values: [
                { name: 'normal', value: 0 },
                { name: 'urgent', value: 1 },
            ] },
        ],
        data: {
            version: 1,
            id: 'DEADBEEF',
            name: 'demo',
            points: [ { x: 1, y: -2 }, { x: 300, y: 400 } ],
            kind: 1,
        },
    },
    {
        key: 'basic',
        label: '基础类型速查',
        note: 'number 的各 numberType、string 的 hex/utf8 编码、boolean 与 bytes。',
        config: {
            name: 'basic',
            type: 'object',
            attributes: [
                { name: 'bcdValue', type: 'number', numberType: 'bcd' },
                { name: 'count', type: 'number', numberType: 'uint16be' },
                { name: 'delta', type: 'number', numberType: 'int16le' },
                { name: 'ratio', type: 'number', numberType: 'float32be' },
                { name: 'code', type: 'string', byteLength: 4, encoding: 'hex', glue: ':' },
                { name: 'label', type: 'string', byteLength: 8 },
                { name: 'ready', type: 'boolean' },
                { name: 'raw', type: 'bytes', byteLength: 3 },
            ],
        },
        types: [],
        data: {
            bcdValue: 28,
            count: 258,
            delta: -2,
            ratio: 6.5,
            code: 'FF:12',
            label: 'csl',
            ready: true,
            raw: '0A0B0C',
        },
    },
]

// 内置示例之外的一份空模板，方便从零开始
export const BLANK = {
    config: {
        name: 'message',
        type: 'object',
        attributes: [
            { name: 'field', type: 'number', numberType: 'uint8' },
        ],
    },
    types: [],
    data: { field: 0 },
}
