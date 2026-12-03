const information = document.getElementById('info')
information.innerText = `本应用正在使用 Chrome (v${versions.chrome()}), Node.js (v${versions.node()}), 和 Electron (v${versions.electron()})`

const func = async () => {
  const response = await window.versions.pingx()
  console.log(response) // 打印 'pong'
}
func()

const setButton = document.getElementById('btn')
const titleInput = document.getElementById('title')
setButton.addEventListener('click', () => {
  const title = titleInput.value
  window.electronAPI.setTitle(title)
})

// 模式二：await 等待主进程返回文件路径
const openButton = document.getElementById('btn-open')
const filePathElement = document.getElementById('filePath')
openButton.addEventListener('click', async () => {
  const filePath = await window.electronAPI.openFile()
  filePathElement.innerText = filePath || '已取消'
})

// 模式三：被动接收主进程推来的消息，更新计数器
const counter = document.getElementById('counter')
window.electronAPI.onUpdateCounter((value) => {
  const newValue = Number(counter.innerText) + value
  counter.innerText = newValue.toString()
  window.electronAPI.counterValue(newValue) // 可选：把新值回传给主进程
})

// ===== 更新弹窗逻辑 =====
const updateStatus = document.getElementById('updateStatus')
const modal = document.getElementById('updateModal')
const actions = document.getElementById('updateActions')
const progressBox = document.getElementById('updateProgressBox')
const doneBox = document.getElementById('updateDoneBox')

// 查版本：checkUpdate 只查不下载，返回信息后在页面决定弹不弹窗
const checkForUpdate = async () => {
  updateStatus.innerText = '检查中...'
  const info = await window.electronAPI.checkUpdate()

  if (info.error) {
    updateStatus.innerText = '检查失败：' + info.error
    return
  }
  if (!info.hasUpdate) {
    updateStatus.innerText = '已是最新版本（' + info.current + '）'
    return
  }

  updateStatus.innerText = '发现新版本 ' + info.version

  // 用户之前跳过过这个版本？跳过就不再弹窗
  if (localStorage.getItem('skippedVersion') === info.version) {
    updateStatus.innerText = '已跳过版本 ' + info.version
    return
  }

  // 填内容并显示弹窗
  document.getElementById('updateVersion').innerText = info.version
  document.getElementById('updateCurrent').innerText = info.current
  document.getElementById('updateDate').innerText = info.date || '未知'
  document.getElementById('updateNotes').innerText = info.notes
  actions.classList.remove('hidden')
  progressBox.classList.add('hidden')
  doneBox.classList.add('hidden')
  modal.classList.remove('hidden')
}

document.getElementById('btn-check-update').addEventListener('click', checkForUpdate)

// 跳过：记住版本号，以后不再提示
document.getElementById('btn-skip').addEventListener('click', () => {
  const version = document.getElementById('updateVersion').innerText
  localStorage.setItem('skippedVersion', version)
  modal.classList.add('hidden')
  updateStatus.innerText = '已跳过版本 ' + version
})

// 立即更新：这一步才让主进程开始下载
document.getElementById('btn-update-now').addEventListener('click', () => {
  actions.classList.add('hidden')
  progressBox.classList.remove('hidden')
  window.electronAPI.downloadUpdate()
})

// 下载完成：显示重启安装按钮
document.getElementById('btn-install').addEventListener('click', () => {
  window.electronAPI.installUpdate()
})

// 接收主进程推来的下载进度 / 完成 / 错误
window.electronAPI.onUpdateProgress((percent) => {
  document.getElementById('updatePercent').innerText = percent
  document.getElementById('updateBar').style.width = percent + '%'
})
window.electronAPI.onUpdateDownloaded(() => {
  progressBox.classList.add('hidden')
  doneBox.classList.remove('hidden')
})
window.electronAPI.onUpdateError((msg) => {
  progressBox.classList.add('hidden')
  actions.classList.remove('hidden')
  document.getElementById('updateNotes').innerText = '下载失败：' + msg
})

// 应用启动时自动检查一次
checkForUpdate()
