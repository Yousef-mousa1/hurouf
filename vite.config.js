import { defineConfig, loadEnv } from 'vite'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import agentPlugin from './back/scripts/agentPlugin.js'
import chatterboxPlugin from './back/scripts/chatterboxPlugin.js'
import elevenlabsPlugin from './back/scripts/elevenlabsPlugin.js'
import ocrAssetsPlugin from './back/scripts/ocrAssetsPlugin.js'
import mentorPlugin from './back/scripts/mentorPlugin.js'
import { createTeacherAuth } from './back/teacherAuth.js'
import { createTeacherWorkspace } from './back/teacherWorkspace.js'
import { createArrowLeaderboard } from './back/arrowLeaderboard.js'
import { createStudentAuth } from './back/studentAuth.js'

const projectRoot = fileURLToPath(new URL('.', import.meta.url))
const frontRoot = fileURLToPath(new URL('./front/', import.meta.url))
const outDir = fileURLToPath(new URL('./dist/', import.meta.url))
export default defineConfig(({ mode }) => {
  // Load every variable from .env / .env.local (not only VITE_*). These stay on the dev
  // server; only VITE_* variables are ever sent to the browser.
  const env = loadEnv(mode, projectRoot, '')
  const mountTeachers = (server) => {
    server.middlewares.use('/api/teachers', createTeacherAuth(env))
    server.middlewares.use('/api/teacher-workspace', createTeacherWorkspace(env))
    server.middlewares.use('/api/student-accounts', createStudentAuth(env))
    server.middlewares.use('/api/arrow-leaderboard', createArrowLeaderboard(env))
  }
  return {
    root: frontRoot,
    envDir: projectRoot,
    build: {
      outDir,
      emptyOutDir: true,
      rollupOptions: {
        input: {
          app: fileURLToPath(new URL('./front/index.html', import.meta.url)),
          'speech-worker': fileURLToPath(new URL('./front/src/services/browserSpeechWorker.js', import.meta.url)),
        },
        output: {
          entryFileNames: (entry) => entry.name === 'speech-worker' ? 'speech/worker.js' : 'assets/[name]-[hash].js',
        },
      },
    },
    server: {
      port: 5173,
      host: true,
      fs: { allow: [projectRoot] },
    },
    plugins: [react(), mentorPlugin(env), ocrAssetsPlugin(), elevenlabsPlugin(env), chatterboxPlugin(), agentPlugin(env),
      { name: 'hurouf-teachers', configureServer: mountTeachers, configurePreviewServer: mountTeachers },
    ],
  }
})
