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
