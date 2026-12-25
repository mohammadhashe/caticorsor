const { contextBridge, ipcRenderer: ipc } = require('electron');
const on = ch => fn => ipc.on(ch, (_, v) => fn(v));
contextBridge.exposeInMainWorld('api', {
  onConfig: on('config'), onCursor: on('cursor'), onClick: on('click'), onToy: on('toy'), toy: t => ipc.send('toy', t),
  move: (x, y) => ipc.send('move', x, y),
  set: patch => ipc.send('set', patch),
  joy: v => ipc.send('joy', v), action: name => ipc.send('action', name),
  ready: () => ipc.send('ready'),
});
