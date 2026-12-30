import { extract_types } from './processor.js'

function ts_type_define(type) {
    function unionType(type) {
        return type.types.map(t => t.name || t).join(' | ')
    }
    function arrayType(type) {
        if(!type.item)
            throw new Error("array without item:" + JSON.stringify(type))
        else if(!type.item.name && !type.item.type)
            throw new Error("array item without name or type:" + JSON.stringify(type))
        return `${type.item.name || type.item.type}[]`
    }
    function attributeType(a) {
        if(a.type === 'index')
            return unionType(a)
        else if(a.type === 'array')
            return arrayType(a)
        else if(a.type === 'bytes')
            return 'number[]'
        else
            return a.type;
    }
    if(type.type === 'object' || type.type === 'bitmask') {
        if(type.attributes && type.attributes.length > 1) {
            if(type.attributes.find(a => a.name === undefined || a.type === undefined))
                throw new Error("object with attribute of undefined name or type:" + JSON.stringify(type))
            return `export type ${type.name} = {\n${type.attributes.map(a => `    ${a.name}${a.optional ? '?' : ''}: ${attributeType(a)}`).join('\n')}\n}`
        }
    }
    else if(type.type === 'number') {
        if(type.values && type.values.length > 1) {
            if(type.values.find(a => a.name === undefined || a.value === undefined))
                throw new Error("number with value of undefined name or value:" + JSON.stringify(type))
            return `export enum ${type.name} {\n${type.values.map(v => `    ${v.name} = ${v.value}`).join(',\n')}\n}`
        }
    }
    else if(type.type === 'array') {
        return `export type ${type.name} = ${arrayType(type)}`
    }

    if(type.types)
        return `export type ${type.name} = ${unionType(type)}`
    
    if(type.name && type.type)
        return `export type ${type.name} = ${type.type}`
    
    throw new Error("unknown supported type:" + JSON.stringify(type))
}

export function csl_generate_code(configs, types) {
    types = types.reduce(extract_types, types)
    types = configs.reduce(extract_types, types)
    return types.map(ts_type_define).join('\n')
}
