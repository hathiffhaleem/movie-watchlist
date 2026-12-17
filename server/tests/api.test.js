import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import request from 'supertest'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import app from '../src/app.js'

const temporaryDirectory = await mkdtemp(join(tmpdir(), 'movie-watchlist-api-'))
const dataFile = join(temporaryDirectory, 'movies.json')
const validMovie = {
  title: 'Arrival',
  releaseYear: 2016,
  genre: 'Science Fiction',
  status: 'PLANNED',
}

function localDate(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function dateForMonthOffset(offset) {
  const current = new Date()
  return localDate(new Date(current.getFullYear(), current.getMonth() + offset, 10))
}

async function createMovie(overrides = {}) {
  return request(app)
    .post('/api/movies')
    .send({ ...validMovie, ...overrides })
    .expect(201)
}

beforeAll(() => {
  process.env.MOVIES_FILE_PATH = dataFile
})

beforeEach(async () => {
  await rm(dataFile, { force: true })
})

afterAll(async () => {
  delete process.env.MOVIES_FILE_PATH
  await rm(temporaryDirectory, { recursive: true, force: true })
})

describe('movie CRUD', () => {
  it('creates, lists, gets, updates and deletes movies', async () => {
    const created = await createMovie({ rating: 8, isFavorite: true, director: 'Denis Villeneuve' })
    expect(created.body.id).toEqual(expect.any(String))
    expect(created.body.addedDate).toMatch(/^\d{4}-\d{2}-\d{2}T/)
    expect(created.body.isFavorite).toBe(true)

    const list = await request(app).get('/api/movies').expect(200)
    expect(list.body).toHaveLength(1)
    expect(list.body[0].id).toBe(created.body.id)

    const single = await request(app).get(`/api/movies/${created.body.id}`).expect(200)
    expect(single.body.title).toBe('Arrival')

    const updated = await request(app)
      .put(`/api/movies/${created.body.id}`)
      .send({ title: 'Arrival (Director’s Cut)', rating: 9 })
      .expect(200)
    expect(updated.body.title).toBe('Arrival (Director’s Cut)')
    expect(updated.body.rating).toBe(9)
    expect(updated.body.genre).toBe('Science Fiction')
    expect(updated.body.director).toBe('Denis Villeneuve')

    await request(app).delete(`/api/movies/${created.body.id}`).expect(204)
    await request(app).get(`/api/movies/${created.body.id}`).expect(404)
  })

  it('generates a watched date when a movie becomes watched and clears it when it leaves that status', async () => {
    const created = await createMovie({ status: 'WATCHED' })
    expect(created.body.watchedDate).toBe(localDate(new Date()))

    const edited = await request(app)
      .put(`/api/movies/${created.body.id}`)
      .send({ watchedDate: '2024-04-12' })
      .expect(200)
    expect(edited.body.watchedDate).toBe('2024-04-12')

    const movedAway = await request(app)
      .put(`/api/movies/${created.body.id}`)
      .send({ status: 'WATCHING', watchedDate: '2024-04-12' })
      .expect(200)
    expect(movedAway.body.watchedDate).toBeNull()

    const watchedAgain = await request(app)
      .put(`/api/movies/${created.body.id}`)
      .send({ status: 'WATCHED' })
      .expect(200)
    expect(watchedAgain.body.watchedDate).toBe(localDate(new Date()))
  })

  it('returns the same not-found error shape for missing get, update and delete requests', async () => {
    const responses = await Promise.all([
      request(app).get('/api/movies/missing-id'),
      request(app).put('/api/movies/missing-id').send({ title: 'New title' }),
      request(app).delete('/api/movies/missing-id'),
    ])

    for (const response of responses) {
      expect(response.status).toBe(404)
      expect(response.body.error).toMatchObject({
        code: 'MOVIE_NOT_FOUND',
        message: 'Movie "missing-id" was not found.',
      })
    }
  })

  it('preserves all records when create requests arrive at the same time', async () => {
    const responses = await Promise.all(Array.from({ length: 25 }, (_, index) =>
      request(app)
        .post('/api/movies')
        .send({ ...validMovie, title: `Concurrent Movie ${index + 1}` }),
    ))

    expect(responses.every((response) => response.status === 201)).toBe(true)
    const movies = await request(app).get('/api/movies').expect(200)
    expect(movies.body).toHaveLength(25)
    expect(new Set(movies.body.map((movie) => movie.id)).size).toBe(25)
  })
})

describe('movie validation', () => {
  it.each([
    ['missing title', { releaseYear: 2016, genre: 'Drama', status: 'PLANNED' }, 'title'],
    ['blank title', { ...validMovie, title: '   ' }, 'title'],
    ['rating above the limit', { ...validMovie, rating: 11 }, 'rating'],
    ['rating below the limit', { ...validMovie, rating: 0 }, 'rating'],
    ['invalid status', { ...validMovie, status: 'FINISHED' }, 'status'],
    ['invalid genre', { ...validMovie, genre: 'Space Opera' }, 'genre'],
    ['year below the sensible range', { ...validMovie, releaseYear: 1887 }, 'releaseYear'],
    ['non-positive duration', { ...validMovie, duration: 0 }, 'duration'],
    ['non-http poster URL', { ...validMovie, posterUrl: 'file:///poster.jpg' }, 'posterUrl'],
    ['non-boolean favorite', { ...validMovie, isFavorite: 'yes' }, 'isFavorite'],
    ['invalid watched date', { ...validMovie, watchedDate: '2025-02-30' }, 'watchedDate'],
    ['client supplied id', { ...validMovie, id: 'my-id' }, 'id'],
  ])('rejects %s with a field detail', async (_caseName, movie, field) => {
    const response = await request(app).post('/api/movies').send(movie).expect(400)
    expect(response.body.error.code).toBe('VALIDATION_ERROR')
    expect(response.body.error.details).toContainEqual(expect.objectContaining({ field }))
  })

  it('rejects an empty update and keeps omitted fields unchanged', async () => {
    const created = await createMovie({ description: 'First description' })
    const emptyUpdate = await request(app)
      .put(`/api/movies/${created.body.id}`)
      .send({})
      .expect(400)
    expect(emptyUpdate.body.error.code).toBe('VALIDATION_ERROR')

    const update = await request(app)
      .put(`/api/movies/${created.body.id}`)
      .send({ rating: 7 })
      .expect(200)
    expect(update.body.description).toBe('First description')
    expect(update.body.rating).toBe(7)
  })

  it('returns consistent 400, 404 and storage 500 error formats', async () => {
    const invalidJson = await request(app)
      .post('/api/movies')
      .set('Content-Type', 'application/json')
      .send('{')
      .expect(400)
    expect(invalidJson.body.error).toMatchObject({ code: 'INVALID_JSON' })

    const unknownRoute = await request(app).get('/api/unknown').expect(404)
    expect(unknownRoute.body.error).toMatchObject({ code: 'NOT_FOUND' })

    const corruptContents = '{not valid json'
    await writeFile(dataFile, corruptContents)
    const corruptStorage = await request(app).get('/api/movies').expect(500)
    expect(corruptStorage.body.error).toMatchObject({ code: 'STORAGE_CORRUPTED' })
    expect(await readFile(dataFile, 'utf8')).toBe(corruptContents)
  })
})

describe('movie search and filters', () => {
  it('applies case-insensitive title search and combined filters together', async () => {
    await createMovie({
      title: 'Aliens', releaseYear: 1986, genre: 'Action', status: 'WATCHED', rating: 8, isFavorite: false,
    })
    await createMovie({
      title: 'Alien', releaseYear: 1979, genre: 'Action', status: 'WATCHING', rating: 9, isFavorite: true,
    })
    await createMovie({
      title: 'Amélie', releaseYear: 2001, genre: 'Romance', status: 'WATCHED', rating: 8, isFavorite: true,
    })

    const search = await request(app).get('/api/movies').query({ search: 'ALI' }).expect(200)
    expect(search.body.map((movie) => movie.title)).toEqual(['Aliens', 'Alien'])

    const filtered = await request(app)
      .get('/api/movies')
      .query({
        search: 'ALI', genre: 'Action', year: 1986, status: 'WATCHED', minRating: 8, favorite: 'false',
      })
      .expect(200)
    expect(filtered.body.map((movie) => movie.title)).toEqual(['Aliens'])
  })

  it('rejects invalid filters clearly', async () => {
    const invalidFavorite = await request(app).get('/api/movies').query({ favorite: 'sometimes' }).expect(400)
    expect(invalidFavorite.body.error.code).toBe('VALIDATION_ERROR')

    const unknownFilter = await request(app).get('/api/movies').query({ offset: 2 }).expect(400)
    expect(unknownFilter.body.error.details[0].field).toBe('offset')
  })
})

describe('statistics', () => {
  it('calculates counts, ratings, genres, monthly watched movies and watch time', async () => {
    await createMovie({
      title: 'Current Month', genre: 'Drama', status: 'WATCHED', watchedDate: dateForMonthOffset(0),
      duration: 120, rating: 8, isFavorite: true,
    })
    await createMovie({
      title: 'Previous Month', genre: 'Drama', status: 'WATCHED', watchedDate: dateForMonthOffset(-1),
      duration: 90, rating: 6,
    })
    await createMovie({
      title: 'Oldest Included Month', genre: 'Comedy', status: 'WATCHED', watchedDate: dateForMonthOffset(-11),
    })
    await createMovie({
      title: 'Outside Window', genre: 'Drama', status: 'WATCHED', watchedDate: dateForMonthOffset(-12), duration: 20,
    })
    await createMovie({ title: 'Watching', genre: 'Thriller', status: 'WATCHING', duration: 50, rating: 10, isFavorite: true })
    await createMovie({ title: 'Planned', genre: 'Action', status: 'PLANNED', duration: 80 })

    const response = await request(app).get('/api/statistics').expect(200)
    expect(response.body).toMatchObject({
      totalMovies: 6,
      byStatus: { PLANNED: 1, WATCHING: 1, WATCHED: 4 },
      favoriteCount: 2,
      averageRating: 8,
      genreDistribution: [
        { genre: 'Action', count: 1 },
        { genre: 'Comedy', count: 1 },
        { genre: 'Drama', count: 3 },
        { genre: 'Thriller', count: 1 },
      ],
      totalWatchTimeMinutes: 230,
      watchedMoviesMissingDuration: 1,
    })
    expect(response.body.watchedPerMonth).toHaveLength(12)
    expect(response.body.watchedPerMonth[0]).toMatchObject({ month: dateForMonthOffset(-11).slice(0, 7), count: 1 })
    expect(response.body.watchedPerMonth.at(-2)).toMatchObject({ month: dateForMonthOffset(-1).slice(0, 7), count: 1 })
    expect(response.body.watchedPerMonth.at(-1)).toMatchObject({ month: dateForMonthOffset(0).slice(0, 7), count: 1 })
  })

  it('returns an empty-safe result when the JSON file has no movies', async () => {
    const response = await request(app).get('/api/statistics').expect(200)
    expect(response.body.totalMovies).toBe(0)
    expect(response.body.byStatus).toEqual({ PLANNED: 0, WATCHING: 0, WATCHED: 0 })
    expect(response.body.favoriteCount).toBe(0)
    expect(response.body.averageRating).toBeNull()
    expect(response.body.genreDistribution).toEqual([])
    expect(response.body.watchedPerMonth).toHaveLength(12)
    expect(response.body.watchedPerMonth.every((month) => month.count === 0)).toBe(true)
    expect(response.body.totalWatchTimeMinutes).toBe(0)
    expect(response.body.watchedMoviesMissingDuration).toBe(0)
  })
})
