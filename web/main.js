// 入口：从 CDN 加载 Vue 3 与 Element Plus（带备用镜像），再挂载页面
// 页面本体在 app.js，编解码逻辑在 codec-bridge.js -> ../js/*.js

const CDN = [
    'https://unpkg.com',
    'https://cdn.jsdelivr.net/npm',
]
const VUE_VERSION = '3.5.13'
const ELEMENT_PLUS_VERSION = '2.9.11'

function loadScript(src) {
    return new Promise((resolve, reject) => {
        const el = document.createElement('script')
        el.src = src
        el.onload = () => resolve(src)
        el.onerror = () => { el.remove(); reject(new Error(`无法加载 ${src}`)) }
        document.head.appendChild(el)
    })
}

function loadStyle(href) {
    return new Promise(resolve => {
        const el = document.createElement('link')
        el.rel = 'stylesheet'
        el.href = href
        el.onload = () => resolve(href)
        el.onerror = () => resolve(href)
        document.head.appendChild(el)
    })
}

async function loadFromCdn(path) {
    let lastError
    for (const base of CDN) {
        try {
            return await loadScript(`${base}/${path}`)
        } catch (e) {
            lastError = e
        }
    }
    throw lastError
}

function setBoot(message, failed) {
    const el = document.getElementById('booting')
    if (!el) return
    if (message === null) el.remove()
    else {
        el.textContent = message
        el.classList.add('visible')
        el.classList.toggle('failed', !!failed)
    }
}

async function boot() {
    await loadFromCdn(`vue@${VUE_VERSION}/dist/vue.global.prod.js`)
    await loadFromCdn(`element-plus@${ELEMENT_PLUS_VERSION}/dist/index.full.min.js`)
    await Promise.all([
        loadStyle(`${CDN[0]}/element-plus@${ELEMENT_PLUS_VERSION}/dist/index.css`),
        loadStyle(`${CDN[0]}/element-plus@${ELEMENT_PLUS_VERSION}/theme-chalk/dark/css-vars.css`),
    ])
    let locale
    try {
        await loadFromCdn(`element-plus@${ELEMENT_PLUS_VERSION}/dist/locale/zh-cn.min.js`)
        locale = window.ElementPlusLocaleZhCn
    } catch (e) {
        locale = undefined
    }

    const { createApp } = await import('./app.js')
    const app = createApp(window.Vue, window.ElementPlus)
    app.use(window.ElementPlus, locale ? { locale } : {})
    app.mount('#app')
    setBoot(null)
}

boot().catch(err => {
    setBoot(`加载依赖失败：${err.message}。本页面的 Vue 与 Element Plus 来自 CDN，需要网络访问 unpkg.com 或 cdn.jsdelivr.net； CSL 库本身从本地 js 目录读取。`, true)
    console.error(err)
})
