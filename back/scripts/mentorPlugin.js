import { createMentor } from '../mentor.mjs'

export default function mentorPlugin(env) {
  const mount = (server) => {
    const mentor = createMentor(env)
    server.httpServer?.once('close', mentor.close)
    server.middlewares.use((req, res, next) => {
      const url = req.url || '/'
      const path = url.split('?')[0]
      if (path === '/adam-lesson-voice' && req.method === 'POST') {
        return mentor.handle(req, res, '/api/voice')
      }
      if (path === '/mentor') {
        res.writeHead(308, { Location: '/mentor/' + url.slice(path.length) })
        return res.end()
      }
      if (path.startsWith('/mentor/')) return mentor.handle(req, res, url.slice('/mentor'.length))
      return next()
    })
  }

  return { name: 'hurouf-mentor', configureServer: mount, configurePreviewServer: mount }
}
