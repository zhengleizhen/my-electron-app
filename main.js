const { app, BrowserWindow, ipcMain, dialog, Menu, autoUpdater } = require('electron')
const path = require('node:path')

// ========== 更新逻辑：查版本和下载分开，中间让用户决定 ==========
const REPO = 'zhengleizhen/my-electron-app'

// 版本比较：a 比 b 新返回 1，相等返回 0，a 比 b 旧返回 -1
function compareVersion (a, b) {
  const av = String(a).replace(/^v/, '').split('.').map(Number)
  const bv = String(b).replace(/^v/, '').split('.').map(Number)
  const len = Math.max(av.length, bv.length)
  for (let i = 0; i < len; i++) {
    const x = av[i] || 0
    const y = bv[i] || 0
    if (x > y) return 1
    if (x < y) return -1
  }
  return 0
}

// 第一步：查 GitHub 最新 Release。只读取信息，不下载安装包
async function checkUpdate () {
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 15000) // 15 秒超时
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
      headers: {
        'User-Agent': 'my-electron-app',
        Accept: 'application/vnd.github+json'
      },
      signal: controller.signal
    })
    clearTimeout(timer)
    if (!res.ok) throw new Error(`GitHub API 返回 ${res.status}`)
    const data = await res.json()
    const version = String(data.tag_name || '').replace(/^v/, '')
    const current = app.getVersion()
    if (compareVersion(version, current) <= 0) {
      return { hasUpdate: false, current }
    }
    return {
      hasUpdate: true,
      current,
      version,
      notes: data.body || '（本次更新暂无说明）', // Release 里写的更新日志
      date: data.published_at ? data.published_at.slice(0, 10) : ''
    }
  } catch (err) {
    return { hasUpdate: false, error: err.message }
  }
}

// 第二步：用户点了"立即更新"才调用，这一步才开始真正下载
function startDownload () {
  autoUpdater.setFeedURL({
    url: `https://update.electronjs.org/${REPO}/win32-x64/${app.getVersion()}`,
    headers: { 'User-Agent': 'my-electron-app' }
  })
  autoUpdater.checkForUpdates()
}

// 把更新进度/结果推给窗口（模式三）
function sendToWindow (channel, payload) {
  const win = BrowserWindow.getAllWindows()[0]
  if (win) win.webContents.send(channel, payload)
}

autoUpdater.on('download-progress', (progress) => {
  sendToWindow('update:progress', Math.round(progress.percent))
})
autoUpdater.on('update-downloaded', () => {
  sendToWindow('update:downloaded')
})
autoUpdater.on('error', (err) => {
  sendToWindow('update:error', err.message || String(err))
})

// ========== 以下是原有教程代码 ==========

// 模式一的处理函数：接收网页发来的标题，改当前窗口标题
function handleSetTitle (event, title) {
  const webContents = event.sender
  const win = BrowserWindow.fromWebContents(webContents)
  win.setTitle(title)
}

// 模式二的处理函数：打开原生文件对话框，把选中的路径返回给渲染进程
async function handleFileOpen () {
  const { canceled, filePaths } = await dialog.showOpenDialog({ properties: ['openFile'] })
  if (!canceled) {
    return filePaths[0]   // return 的值会沿 IPC 回传，页面 await 拿到
  }
}

const createWindow = () => {
  const win = new BrowserWindow({
    width: 800,
    height: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js')   // ① 挂上预加载脚本
    }
  })

  // 模式三：构建原生菜单，点击时由主进程主动推消息给页面
  // const menu = Menu.buildFromTemplate([
  //   {
  //     label: '计数器',
  //     submenu: [
  //       { label: '加 1', click: () => win.webContents.send('update-counter', 1) },
  //       { label: '减 1', click: () => win.webContents.send('update-counter', -1) }
  //     ]
  //   }
  // ])
  // Menu.setApplicationMenu(menu)

  win.loadFile('index.html')
  //win.webContents.openDevTools()
}

app.whenReady().then(() => {
  ipcMain.handle('pingw', () => 'pong')              // 练习：请求-响应
  ipcMain.on('set-title', handleSetTitle)           // 模式一：单向监听
  ipcMain.handle('dialog:openFile', handleFileOpen) // 模式二：请求-响应，打开文件对话框
  ipcMain.on('counter-value', (_event, value) => {  // 模式三可选：接收页面回传的新值
    console.log('页面当前计数:', value)
  })

  // 更新相关：模式二查版本（有返回值），模式一发指令（不用返回值）
  ipcMain.handle('update:check', checkUpdate)
  ipcMain.on('update:download', startDownload)
  ipcMain.on('update:install', () => autoUpdater.quitAndInstall())

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
