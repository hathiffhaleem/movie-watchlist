import express from 'express'
import { errorHandler, notFoundHandler } from './middleware/apiErrors.js'
import moviesRouter from './routes/moviesRoutes.js'
import statisticsRouter from './routes/statisticsRoutes.js'

const app = express()

app.use(express.json())

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok' })
})

app.use('/api/movies', moviesRouter)
app.use('/api/statistics', statisticsRouter)

app.use(notFoundHandler)
app.use(errorHandler)

export default app
