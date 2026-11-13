// 零依赖静态服务器：根目录设为仓库根，这样 web/ 页面里的 ../js/index.js 才能被浏览器加载
// 用法：node web/serve.mjs [端口]   然后打开 http://localhost:5173/web/

import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const port = Number(process.argv[2] || process.env.PORT || 5173)

const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.map': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.png': 'image/png',
}

async function resolveFile(pathname) {
    const target = path.normalize(path.join(root, pathname))
    if (target !== root && !target.startsWith(root + path.sep)) return null
    const info = await stat(target).catch(() => null)
    if (!info) return null
    if (info.isDirectory()) {
        const index = path.join(target, 'index.html')
        const indexInfo = await stat(index).catch(() => null)
        if (!indexInfo || indexInfo.isDirectory()) return null
        return index
    }
    return target
}

const server = createServer(async (req, res) => {
    let pathname
    try {
        pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    } catch (e) {
        res.writeHead(400).end('bad request')
        return
    }
    if (pathname === '/') pathname = '/web/'
    const file = await resolveFile(pathname).catch(() => null)
    if (!file) {
        res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end(`404 ${pathname}`)
        return
    }
    const body = await readFile(file)
    res.writeHead(200, {
        'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
        'cache-control': 'no-store',
    }).end(body)
})

server.listen(port, () => {
    const base = `http://localhost:${port}`
    console.log(`CSL 库根目录: ${root}`)
    console.log(`页面地址:     ${base}/web/`)
})
