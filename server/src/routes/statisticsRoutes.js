import { Router } from 'express'
import { getStatistics } from '../controllers/statisticsController.js'

const statisticsRouter = Router()

statisticsRouter.get('/', getStatistics)

export default statisticsRouter
