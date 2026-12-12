import { useSyncExternalStore } from 'react'
import { parseProgress, type Progress } from './progress'

const key = 'nans-meadow.progress.v1'
let memoryOnly = false
function read() {
  try {
    return parseProgress(localStorage.getItem(key))
  } catch {
    memoryOnly = true
    return parseProgress(null)
  }
}
let current = read()
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((fn) => fn())
window.addEventListener('storage', (e) => {
  if (e.key === key || e.key === null) {
    current = read()
    notify()
  }
})
export function useProgress() {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn)
      return () => {
        listeners.delete(fn)
      }
    },
    () => current,
  )
}
export const isSessionOnly = () => memoryOnly
export const snapshot = () => current
let pending: Promise<unknown> = Promise.resolve()
export function commit<T>(change: (draft: Progress) => T): Promise<T> {
  function save() {
    const draft = memoryOnly ? structuredClone(current) : read()
    const result = change(draft)
    try {
      localStorage.setItem(key, JSON.stringify(draft))
      memoryOnly = false
    } catch {
      memoryOnly = true
    }
    current = draft
    notify()
    return result
  }
  const next = pending.then(() => (navigator.locks ? navigator.locks.request(key, save) : save()))
  pending = next.catch(() => undefined)
  return next
}
