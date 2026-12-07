import { createMentor } from '../../back/mentor.mjs'

const mentor = createMentor()
export default (req, res) => mentor.handle(req, res, '/api/config')
