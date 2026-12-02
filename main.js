require('update-electron-app')()
const { app, BrowserWindow, ipcMain, dialog, Menu } = require('electron')
const path = require('node:path')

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
