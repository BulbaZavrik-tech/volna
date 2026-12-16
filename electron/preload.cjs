'use strict'

/**
 * Volna — preload-скрипт.
 *
 * Единственный мост между renderer'ом и главным процессом. Наружу отдаём только
 * `window.volna` с узким набором методов; ipcRenderer и Node-модули renderer'у недоступны
 * (contextIsolation: true, nodeIntegration: false).
 */

const { contextBridge, ipcRenderer, webUtils } = require('electron')

/**
 * Подписка на событие main-процесса. Возвращает функцию отписки.
 * mapPayload позволяет привести payload к ожидаемой форме и защититься от мусора.
 */
function subscribe(channel, callback, mapPayload) {
  if (typeof callback !== 'function') return () => {}
  const listener = (_event, payload) => {
    callback(mapPayload ? mapPayload(payload) : payload)
  }
  ipcRenderer.on(channel, listener)
  return () => {
    ipcRenderer.removeListener(channel, listener)
  }
}

function normalizeScanProgress(payload) {
  const source = payload && typeof payload === 'object' ? payload : {}
  const progress = {
    done: Number.isFinite(source.done) ? source.done : 0,
    total: Number.isFinite(source.total) ? source.total : 0,
  }
  if (typeof source.current === 'string') progress.current = source.current
  return progress
}

function normalizeUpdateProgress(payload) {
  const source = payload && typeof payload === 'object' ? payload : {}
  return {
    received: Number.isFinite(source.received) ? source.received : 0,
    total: Number.isFinite(source.total) ? source.total : 0,
    percent: Number.isFinite(source.percent) ? source.percent : 0,
  }
}

/** Пропускаем только строки; остальную валидацию (абсолютность и т.п.) делает main-процесс. */
function toPathList(value) {
  return Array.isArray(value) ? value.filter((item) => typeof item === 'string') : []
}

const volna = {
  isElectron: true,
  platform: process.platform,

  // ── Окно ──
  minimize: () => ipcRenderer.invoke('window:minimize'),
  toggleMaximize: () => ipcRenderer.invoke('window:toggleMaximize'),
  close: () => ipcRenderer.invoke('window:close'),
  isMaximized: () => ipcRenderer.invoke('window:isMaximized'),
  onMaximizedChange: (callback) =>
    subscribe('window:maximized-changed', callback, (value) => value === true),

  // ── Приложение и ссылки ──
  getAppInfo: () => ipcRenderer.invoke('app:info'),
  openExternal: (url) => ipcRenderer.invoke('shell:openExternal', url),

  // ── Локальная библиотека ──
  pickFolder: () => ipcRenderer.invoke('local:pickFolder'),
  scanFolders: (folders) => ipcRenderer.invoke('local:scanFolders', toPathList(folders)),
  scanPaths: (paths) => ipcRenderer.invoke('local:scanPaths', toPathList(paths)),
  watchFolders: (folders) => ipcRenderer.invoke('local:watchFolders', toPathList(folders)),
  onScanProgress: (callback) => subscribe('local:scan-progress', callback, normalizeScanProgress),
  onLocalChanged: (callback) => {
    if (typeof callback !== 'function') return () => {}
    const listener = () => callback()
    ipcRenderer.on('local:changed', listener)
    return () => {
      ipcRenderer.removeListener('local:changed', listener)
    }
  },
  // webUtils.getPathForFile работает только здесь, в preload: для File из drag&drop
  // возвращает абсолютный путь на диске (в renderer такого API нет).
  pathForFile: (file) => {
    try {
      return webUtils.getPathForFile(file)
    } catch {
      // Передан не File (или объект из другого контекста) — не роняем обработчик drop.
      return ''
    }
  },

  // ── Обновление ──
  downloadUpdate: (url, fileName) => ipcRenderer.invoke('update:download', url, fileName),
  onUpdateProgress: (callback) => subscribe('update:progress', callback, normalizeUpdateProgress),
}

contextBridge.exposeInMainWorld('volna', volna)
