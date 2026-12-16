#!/usr/bin/env node
/**
 * Electron 45 больше не скачивает бинарник в dependency-postinstall (в его
 * package.json нет скрипта install). Поэтому после `pnpm install` докачиваем
 * его сами — иначе `pnpm dev` не сможет запустить окно.
 * На CI, где Electron нужен только electron-builder'у, бинарник всё равно
 * пригодится; при желании загрузку можно отключить: ELECTRON_SKIP_BINARY_DOWNLOAD=1.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

if (process.env.ELECTRON_SKIP_BINARY_DOWNLOAD === '1') process.exit(0)

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const electronDir = path.join(root, 'node_modules', 'electron')
const installScript = path.join(electronDir, 'install.js')
if (!existsSync(installScript)) process.exit(0) // electron ещё не установлен (например, prod-only install)

const pathFile = path.join(electronDir, 'path.txt')
const binaryName = existsSync(pathFile)
  ? readFileSync(pathFile, 'utf8').trim()
  : process.platform === 'win32'
    ? 'electron.exe'
    : process.platform === 'darwin'
      ? 'Electron.app/Contents/MacOS/Electron'
      : 'electron'
const binary = path.join(electronDir, 'dist', binaryName)

if (existsSync(binary)) {
  console.log('[volna] Electron binary уже на месте:', path.relative(root, binary))
  process.exit(0)
}

console.log('[volna] Скачиваю бинарник Electron (один раз, ~110 МБ)…')
try {
  execFileSync(process.execPath, [installScript], { cwd: electronDir, stdio: 'inherit', env: process.env })
} catch (error) {
  console.warn('[volna] Не удалось скачать Electron автоматически:', error?.message || error)
  console.warn('[volna] Запустите вручную: node node_modules/electron/install.js')
  process.exit(0) // не валим установку зависимостей: CI может собирать только Android
}
