import { readFileSync, readdirSync } from 'node:fs'
import { createMentor } from '../mentor.mjs'

const mentorFiles = new URL('../../front/mentor/', import.meta.url)
const hostedModules = {
  'local-mic.js': new URL('../../front/src/services/localMic.js', import.meta.url),
  'browser-transcription.js': new URL('../../front/src/services/browserTranscription.js', import.meta.url),
  'wake-phrase.js': new URL('../../front/src/services/wakePhrase.js', import.meta.url),
}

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

  return {
    name: 'hurouf-mentor',
    configureServer: mount,
    configurePreviewServer: mount,
    generateBundle() {
      const emit = (name, url) => this.emitFile({
        type: 'asset', fileName: 'mentor/' + name, source: readFileSync(url),
      })
      const copy = (directory, prefix = '') => {
        for (const entry of readdirSync(directory, { withFileTypes: true })) {
          if (entry.name.startsWith('.')) continue
          if (entry.isDirectory()) copy(new URL(entry.name + '/', directory), prefix + entry.name + '/')
          else if (entry.isFile()) emit(prefix + entry.name, new URL(entry.name, directory))
        }
      }
      copy(mentorFiles)
      for (const [name, url] of Object.entries(hostedModules)) emit(name, url)
    },
  }
}
