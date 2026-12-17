import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'

function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-4xl flex-col justify-center px-6 py-16">
      <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-red-500">
        Movie Watchlist
      </p>
      <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
        Your movie collection starts here.
      </h1>
      <p className="mt-5 max-w-xl text-lg leading-8 text-slate-300">
        The React client is ready. In the next steps, it will connect to the API
        to organise your movies and viewing history.
      </p>
      <Link className="mt-8 w-fit rounded-md bg-red-600 px-4 py-2 font-semibold text-white hover:bg-red-500" to="/about">
        About this app
      </Link>
    </main>
  )
}

function AboutPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-4xl flex-col justify-center px-6 py-16">
      <h1 className="text-3xl font-bold">About</h1>
      <p className="mt-4 text-slate-300">A private, single-user movie watchlist.</p>
      <Link className="mt-6 w-fit text-red-400 underline" to="/">Return home</Link>
    </main>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/about" element={<AboutPage />} />
      </Routes>
    </BrowserRouter>
  )
}
