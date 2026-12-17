import { Router } from 'express'
import { createMovie, deleteMovie, getMovie, listMovies, updateMovie } from '../controllers/moviesController.js'

const moviesRouter = Router()

moviesRouter.route('/')
  .get(listMovies)
  .post(createMovie)

moviesRouter.route('/:id')
  .get(getMovie)
  .put(updateMovie)
  .delete(deleteMovie)

export default moviesRouter
