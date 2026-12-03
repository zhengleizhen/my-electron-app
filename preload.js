const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('versions', {
  node: () => process.versions.node,
  chrome: () => process.versions.chrome,
  electron: () => process.versions.electron,
  pingx: () => ipcRenderer.invoke('pingw')
})

// 白名单：只暴露这几个方法，不暴露整个 ipcRenderer
contextBridge.exposeInMainWorld('electronAPI', {
  // 模式一：单向，发完不管
  setTitle: (title) => ipcRenderer.send('set-title', title),
  // 模式二：invoke 返回 Promise，页面 await 拿结果
  openFile: () => ipcRenderer.invoke('dialog:openFile'),
  // 模式三：主进程推来的消息。包装一层，只把 value 给页面，不暴露 event
  onUpdateCounter: (callback) => ipcRenderer.on('update-counter', (_event, value) => callback(value)),
  // 模式三可选：页面把新值回传给主进程
  counterValue: (value) => ipcRenderer.send('counter-value', value),

  // ===== 更新相关 =====
  // 模式二：查版本，返回 Promise（只查不下载）
  checkUpdate: () => ipcRenderer.invoke('update:check'),
  // 模式一：用户同意后，通知主进程开始下载
  downloadUpdate: () => ipcRenderer.send('update:download'),
  // 模式一：下载完成，通知主进程重启安装
  installUpdate: () => ipcRenderer.send('update:install'),
  // 模式三：主进程推来的下载进度（丢掉 _event，只把数字给页面）
  onUpdateProgress: (callback) => ipcRenderer.on('update:progress', (_event, percent) => callback(percent)),
  onUpdateDownloaded: (callback) => ipcRenderer.on('update:downloaded', () => callback()),
  onUpdateError: (callback) => ipcRenderer.on('update:error', (_event, msg) => callback(msg))
})
