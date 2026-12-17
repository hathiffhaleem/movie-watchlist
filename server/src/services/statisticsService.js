import { MOVIE_GENRES, MOVIE_STATUSES } from '../validators/movieValidator.js'

function monthKey(year, month) {
  return `${year}-${String(month + 1).padStart(2, '0')}`
}

export function calculateStatistics(movies, now = new Date()) {
  const watchedMovies = movies.filter((movie) => movie.status === 'WATCHED')
  const ratedMovies = movies.filter((movie) => Number.isInteger(movie.rating) && movie.rating >= 1 && movie.rating <= 10)
  const statusCounts = Object.fromEntries(MOVIE_STATUSES.map((status) => [
    status,
    movies.filter((movie) => movie.status === status).length,
  ]))
  const genreCounts = new Map(MOVIE_GENRES.map((genre) => [genre, 0]))

  for (const movie of movies) {
    if (genreCounts.has(movie.genre)) genreCounts.set(movie.genre, genreCounts.get(movie.genre) + 1)
  }

  const currentMonth = new Date(now.getFullYear(), now.getMonth(), 1)
  const monthCounts = new Map()
  for (let offset = 11; offset >= 0; offset -= 1) {
    const month = new Date(currentMonth.getFullYear(), currentMonth.getMonth() - offset, 1)
    monthCounts.set(monthKey(month.getFullYear(), month.getMonth()), 0)
  }

  for (const movie of watchedMovies) {
    const date = typeof movie.watchedDate === 'string' ? movie.watchedDate : ''
    const key = date.slice(0, 7)
    if (monthCounts.has(key)) monthCounts.set(key, monthCounts.get(key) + 1)
  }

  const totalRatedScore = ratedMovies.reduce((sum, movie) => sum + movie.rating, 0)
  const totalWatchTimeMinutes = watchedMovies.reduce((sum, movie) =>
    sum + (Number.isInteger(movie.duration) && movie.duration > 0 ? movie.duration : 0), 0)

  return {
    totalMovies: movies.length,
    byStatus: statusCounts,
    favoriteCount: movies.filter((movie) => movie.isFavorite === true).length,
    averageRating: ratedMovies.length ? totalRatedScore / ratedMovies.length : null,
    genreDistribution: [...genreCounts]
      .filter(([, count]) => count > 0)
      .map(([genre, count]) => ({ genre, count })),
    watchedPerMonth: [...monthCounts].map(([month, count]) => ({ month, count })),
    totalWatchTimeMinutes,
    watchedMoviesMissingDuration: watchedMovies.filter((movie) =>
      !Number.isInteger(movie.duration) || movie.duration <= 0).length,
  }
}
