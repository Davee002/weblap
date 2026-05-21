const FALLBACK_MOVIES = [
  {
    title: 'Casablanca',
    imageUrl: 'https://images.unsplash.com/photo-1478720568477-152d9b164e26?auto=format&fit=crop&w=500&q=80'
  },
  {
    title: 'Rear Window',
    imageUrl: 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=500&q=80'
  },
  {
    title: 'The Godfather',
    imageUrl: 'https://images.unsplash.com/photo-1440404653325-ab127d49abc1?auto=format&fit=crop&w=500&q=80'
  },
  {
    title: 'Alien',
    imageUrl: 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&w=500&q=80'
  },
  {
    title: 'Blade Runner',
    imageUrl: 'https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?auto=format&fit=crop&w=500&q=80'
  },
  {
    title: 'Psycho',
    imageUrl: 'https://images.unsplash.com/photo-1581905764498-f1b60bae941a?auto=format&fit=crop&w=500&q=80'
  },
  {
    title: 'The Shining',
    imageUrl: 'https://images.unsplash.com/photo-1594909122845-11baa439b7bf?auto=format&fit=crop&w=500&q=80'
  },
  {
    title: 'Oldboy',
    imageUrl: 'https://images.unsplash.com/photo-1574267432553-4b4628081c31?auto=format&fit=crop&w=500&q=80'
  },
  {
    title: 'Memento',
    imageUrl: 'https://images.unsplash.com/photo-1512149177596-f817c7ef5d4c?auto=format&fit=crop&w=500&q=80'
  },
  {
    title: 'Chinatown',
    imageUrl: 'https://images.unsplash.com/photo-1524985069026-dd778a71c7b4?auto=format&fit=crop&w=500&q=80'
  },
  {
    title: 'The Thing',
    imageUrl: 'https://images.unsplash.com/photo-1517602302552-471fe67acf66?auto=format&fit=crop&w=500&q=80'
  },
  {
    title: 'Heat',
    imageUrl: 'https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&w=500&q=80'
  },
  {
    title: 'Seven Samurai',
    imageUrl: 'https://images.unsplash.com/photo-1518183214770-9cffbec72538?auto=format&fit=crop&w=500&q=80'
  },
  {
    title: 'The Third Man',
    imageUrl: 'https://images.unsplash.com/photo-1502139214982-d0ad755818d8?auto=format&fit=crop&w=500&q=80'
  },
  {
    title: 'North by Northwest',
    imageUrl: 'https://images.unsplash.com/photo-1505685296765-3a2736de412f?auto=format&fit=crop&w=500&q=80'
  },
  {
    title: 'Rashomon',
    imageUrl: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=500&q=80'
  }
];

async function fetchMoviesFromApi() {
  const url = 'https://api.tvmaze.com/search/shows?q=movie';
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Movie API error: ${response.status}`);
  }

  const payload = await response.json();
  const normalized = payload
    .map((entry) => entry.show)
    .filter((show) => show && show.name)
    .slice(0, 60)
    .map((show) => ({
      title: show.name,
      imageUrl: show.image?.original || show.image?.medium || ''
    }));

  const withImage = normalized.filter((movie) => movie.imageUrl);
  const imageCount = new Map();
  withImage.forEach((movie) => {
    imageCount.set(movie.imageUrl, (imageCount.get(movie.imageUrl) || 0) + 1);
  });

  // Remove every movie whose image URL is duplicated (placeholder-like repeated posters).
  const uniqueImageOnly = withImage.filter((movie) => imageCount.get(movie.imageUrl) === 1);

  const dedupedByTitle = [];
  const titleSeen = new Set();
  uniqueImageOnly.forEach((movie) => {
    const key = movie.title.trim().toLowerCase();
    if (!titleSeen.has(key)) {
      titleSeen.add(key);
      dedupedByTitle.push(movie);
    }
  });

  if (dedupedByTitle.length < 12) {
    throw new Error('Movie API returned no titles.');
  }

  return dedupedByTitle;
}

async function getMoviesWithFallback() {
  try {
    return await fetchMoviesFromApi();
  } catch (_err) {
    return FALLBACK_MOVIES;
  }
}

module.exports = { getMoviesWithFallback };
