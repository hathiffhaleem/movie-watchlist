import { readMovies } from '../storage/moviesStore.js'
import { calculateStatistics } from '../services/statisticsService.js'

export async function getStatistics(_request, response) {
  const movies = await readMovies()
  response.json(calculateStatistics(movies))
}
