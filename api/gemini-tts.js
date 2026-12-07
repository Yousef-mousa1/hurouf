import { geminiTtsMiddleware } from '../back/scripts/geminiTts.js'

const handle = geminiTtsMiddleware(process.env.GEMINI_API_KEY)
export default (req, res) => handle(req, res, () => res.status(405).end())
