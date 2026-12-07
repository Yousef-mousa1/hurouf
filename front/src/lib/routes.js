import { useCallback, useEffect, useState } from 'react'

const paths = {
  home: '/', onboarding: '/welcome', login: '/login', upload: '/books', lesson: '/lessons',
  exam: '/exams', examAdmin: '/exam-admin', teacher: '/teacher', writing: '/writing', focus: '/focus',
  break: '/break', dashboard: '/progress', avatar: '/characters', avatarLive: '/live-avatar',
}
const tabs = ['exams', 'upload', 'students', 'results']

export function parseRoute(pathname) {
  const path = pathname.replace(/\/+$/, '') || '/'
  const lesson = path.match(/^\/lessons\/([^/]+)$/)
  if (lesson) {
    try { return { screen: 'lesson', detail: decodeURIComponent(lesson[1]) } } catch { return { screen: 'home' } }
  }
  if (path.startsWith('/teacher/')) {
    const tab = path.slice('/teacher/'.length)
    if (tabs.includes(tab)) return { screen: 'teacher', detail: tab }
  }
  return { screen: Object.entries(paths).find(([, value]) => value === path)?.[0] || 'home' }
}

export function useRoute() {
  const [route, setRoute] = useState(() => parseRoute(window.location.pathname))
  useEffect(() => {
    const sync = () => setRoute(parseRoute(window.location.pathname))
    window.addEventListener('popstate', sync)
    return () => window.removeEventListener('popstate', sync)
  }, [])

  const navigate = useCallback((screen, detail, replace = false) => {
    let path = paths[screen]
    if (!path) return
    if (detail && (screen === 'lesson' || screen === 'teacher')) path += '/' + encodeURIComponent(detail)
    if (window.location.pathname !== path) {
      if (replace) window.history.replaceState(null, '', path)
      else window.history.pushState(null, '', path)
    }
    setRoute(parseRoute(path))
  }, [])
  return [route, navigate]
}
