#!/usr/bin/env node
/**
 * Запуск Gradle-обёртки Android-проекта из корня репозитория.
 * Пример: node scripts/gradle.mjs assembleDebug
 *
 * Требуется JDK 21 и Android SDK (compileSdk 37 для Capacitor 9):
 *   JAVA_HOME, ANDROID_HOME (или ANDROID_SDK_ROOT).
 */
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const androidDir = path.join(root, 'android')
const wrapper = path.join(androidDir, process.platform === 'win32' ? 'gradlew.bat' : 'gradlew')

if (!existsSync(wrapper)) {
  console.error('Android-проект не найден. Сначала выполните: npx cap add android')
  process.exit(1)
}

const env = { ...process.env }
if (!env.ANDROID_HOME && env.ANDROID_SDK_ROOT) env.ANDROID_HOME = env.ANDROID_SDK_ROOT
if (!env.ANDROID_SDK_ROOT && env.ANDROID_HOME) env.ANDROID_SDK_ROOT = env.ANDROID_HOME
if (!env.JAVA_HOME) {
  console.warn('[volna] JAVA_HOME не задан — Gradle попробует найти Java сам. Для Capacitor 9 нужен JDK 21.')
}

const args = process.argv.slice(2)
if (args.length === 0) args.push('assembleDebug')
// --no-watch-fs убирает шумные предупреждения file watcher в ограниченных средах.
if (!args.includes('--no-watch-fs')) args.push('--no-watch-fs')

const result =
  process.platform === 'win32'
    ? spawnSync(wrapper, args, { cwd: androidDir, stdio: 'inherit', env, shell: true })
    : // На Linux/macOS запускаем через sh: скрипт сработает даже в клоне,
      // где у gradlew потерян бит исполняемости (например, после распаковки ZIP).
      spawnSync('/bin/sh', [wrapper, ...args], { cwd: androidDir, stdio: 'inherit', env })

if (result.error) {
  console.error('[volna] Не удалось запустить Gradle:', result.error.message)
  process.exit(1)
}
process.exit(result.status ?? 1)
