function add_type(types, type) {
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

export function extract_types(types, config) {
    if(config.attributes)
        types = config.attributes.reduce(extract_types, types)
    if(config.types) {
        types = config.types.reduce(extract_types, types)
        types = config.types.reduce(add_type, types)
    }
    if(config.item) {
        types = extract_types(types, config.item)
        types = add_type(types, config.item)
    }
    return types
}

export function object_by_name(arr) {
    return arr.reduce((acc, item) => ({ ...acc, [item.name]: item }), {})
}

export function extract_constants(constants, config) {
    constants = constants || {}
    if(config.name && config.values)
        constants = {
            ...constants,
            [config.name]: config.values.reduce((acc, item) => ({...acc, [item.name]: item.value}), {})
        }
    if(config.attributes)
        constants = config.attributes.reduce(extract_constants, constants)
    if(config.types)
        constants = config.types.reduce(extract_constants, constants)
    if(config.item)
        constants = extract_constants(constants, config.item)
    return constants
}

export function parse_hex_numbers(config) {
    if(typeof config.value === 'string' && config.value.match(/^0x[0-9A-Fa-f]+$/))
        config = {
            ...config,
            value: parseInt(config.value)
        }
    if(typeof config.indexValue === 'string' && config.indexValue.match(/^0x[0-9A-Fa-f]+$/))
        config = {
            ...config,
            indexValue: parseInt(config.indexValue)
        }
    if(config.values)
        config = {
            ...config,
            values: config.values.map(item => parse_hex_numbers(item))
        }
    if(config.attributes)
        config = {
            ...config,
            attributes: config.attributes.map(attr => parse_hex_numbers(attr))
        }
    if(config.types)
        config = {
            ...config,
            types: config.types.map(type => parse_hex_numbers(type))
        }
    if(config.item)
        config = {
            ...config,
            item: parse_hex_numbers(config.item)
        }
    return config
}

export function csl_prepare_config(config, types) {
    config = parse_hex_numbers(config)
    types = types.map(type => parse_hex_numbers(type))
    return {
        config,
        types: object_by_name(types),
        constants: types.reduce(extract_constants, extract_constants({}, config))
    }
}