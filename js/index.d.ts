/**
 * csl/js 的类型声明（index.js 的聚合入口：codec.js + processor.js + generator.js）
 * 声明写成自包含的内联形式，因此无需再为 codec.js / processor.js / generator.js 单独建 .d.ts。
 */

/**
 * CSL 配置节点：结构完全由 protocol/app.json、rx.json、types.json 决定，
 * 字段随 type 不同而不同（offset/length/format/endian/encoding/values/attributes/item...），
 * 这里用宽松的 Record 承载，避免与 JSON 推导出的字面量类型互相不兼容。
 */
export type CSLConfigNode = Record<string, any>

/** types.json 经 object_by_name 转换后的「类型名 -> 类型定义」映射 */
export type CSLTypeMap = Record<string, CSLConfigNode>

/** csl_prepare_config 的返回值 */
export interface CSLPreparedConfig {
    config: CSLConfigNode
    types: CSLTypeMap
    constants: Record<string, Record<string, unknown>>
}

/** csl_decode 的返回值：解出的值 + 实际消耗的字节数 */
export interface CSLDecodeResult<T = any> {
    value: T
    byteLength: number
}

/** 解码输入允许 Uint8Array / number[] / ArrayBuffer（见 codec.js 的入参归一化） */
export type CSLBytes = Uint8Array | number[] | ArrayBuffer

// ---- codec.js ----
export function csl_decode(
    data: CSLBytes,
    offset: number,
    config: CSLConfigNode,
    types: CSLTypeMap,
): CSLDecodeResult

export function csl_encode(
    value: any,
    config: CSLConfigNode,
    types: CSLTypeMap,
): Uint8Array

/** "0xA1B2" / "a1 b2" -> [0xA1, 0xB2] */
export function csl_util_parse_hex_string(str: string): number[]

/** [0xA1, 0xB2] -> "A1B2" / "A1 B2" */
export function csl_util_build_hex_string(arr: Uint8Array | readonly number[], glue?: string): string

/** 找到返回匹配起始下标，找不到返回 -1 */
export function csl_util_find_subarr(arr: CSLBytes, offset: number, subarr: CSLBytes): number

/** 取值为真（非 0 / 非空）的键名列表 */
export function csl_util_keys_array<T extends Record<string, any>>(obj: T): (Extract<keyof T, string>)[]

// ---- processor.js ----
export function extract_types(types: CSLConfigNode[], config: CSLConfigNode): CSLConfigNode[]

export function object_by_name(arr: CSLConfigNode[]): CSLTypeMap

export function extract_constants(
    constants: Record<string, Record<string, unknown>> | undefined,
    config: CSLConfigNode,
): Record<string, Record<string, unknown>>

export function parse_hex_numbers(config: CSLConfigNode): CSLConfigNode

export function csl_prepare_config(config: CSLConfigNode, types: CSLConfigNode[]): CSLPreparedConfig

// ---- generator.js ----
/** 生成 TypeScript 类型定义源码（protocol/generate_types.js 使用） */
export function csl_generate_code(configs: CSLConfigNode[], types: CSLConfigNode[]): string