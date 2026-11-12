function addType(types, type) {
    if(!type.name)
        return types
    else if(!type.type)
        throw new Error("type without base type:" + JSON.stringify(type))
    else if(type.name === type.type)
        return types
    else if(types.find(t => t.name === type.name))
        return types
    else
        return [...types, type]
}

function extractTypes(types, config) {
    if(config.attributes)
        types = config.attributes.reduce(extractTypes, types)
    if(config.types) {
        types = config.types.reduce(extractTypes, types)
        types = config.types.reduce(addType, types)
    }
    if(config.item) {
        types = extractTypes(types, config.item)
        types = addType(types, config.item)
    }
    return types
}

function tsTypeDefine(type) {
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
        else
            return a.type;
    }
    if(type.type === 'object' || type.type === 'bitmask') {
        if(type.attributes && type.attributes.length > 1) {
            if(type.attributes.find(a => a.name === undefined || a.type === undefined))
                throw new Error("object with attribute of undefined name or type:" + JSON.stringify(type))
            return `type ${type.name} = {\n${type.attributes.map(a => `    ${a.name}: ${attributeType(a)}`).join('\n')}\n}`
        }
    }
    else if(type.type === 'number') {
        if(type.values && type.values.length > 1) {
            if(type.values.find(a => a.name === undefined || a.value === undefined))
                throw new Error("number with value of undefined name or value:" + JSON.stringify(type))
            return `enum ${type.name} {\n${type.values.map(v => `    ${v.name} = ${v.value}`).join(',\n')}\n}`
        }
    }
    else if(type.type === 'array') {
        return `type ${type.name} = ${arrayType(type)}`
    }

    if(type.types)
        return `type ${type.name} = ${unionType(type)}`
    
    if(type.name && type.type)
        return `type ${type.name} = ${type.type}`
    
    throw new Error("unknown supported type:" + JSON.stringify(type))
}

export function generateTypeScriptCode(configs, types) {
    types = types.reduce(extractTypes, types)
    types = configs.reduce(extractTypes, types)
    return types.map(tsTypeDefine).join('\n')
}
