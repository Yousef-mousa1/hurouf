import { createAgentMiddleware } from '../back/scripts/agentPlugin.js'

const handle = createAgentMiddleware(process.env)
export default (req, res) => handle(req, res, () => res.status(405).end())
