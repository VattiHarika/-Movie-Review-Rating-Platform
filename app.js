/* script.js
   Movie Review & Rating Platform
   - Replace `OMDB_API_KEY` with your OMDb key to enable live search.
   - This script expects the HTML IDs and structure provided earlier:
     searchInput, searchBtn, moviesGrid, modalBackdrop, closeModal,
     modalPoster, modalTitle, modalPlot, starsInput, reviewText,
     submitReview, reviewsList, sortSelect, favoritesOnly
*/

/* ========== Configuration ========== */
const OMDB_API_KEY = 'd90379b6'; // <-- REPLACE with your OMDb key

/* ========== DOM references ========== */
const searchInput = document.getElementById('searchInput');
const searchBtn = document.getElementById('searchBtn');
const moviesGrid = document.getElementById('moviesGrid');

const modalBackdrop = document.getElementById('modalBackdrop');
const closeModal = document.getElementById('closeModal');
const modalPoster = document.getElementById('modalPoster');
const modalTitle = document.getElementById('modalTitle');
const modalPlot = document.getElementById('modalPlot');
const starsInput = document.getElementById('starsInput');
const reviewText = document.getElementById('reviewText');
const submitReview = document.getElementById('submitReview');
const reviewsList = document.getElementById('reviewsList');

const sortSelect = document.getElementById('sortSelect');
const favoritesOnly = document.getElementById('favoritesOnly');
document.getElementById("logo").addEventListener("click", () => {
  location.reload(); // reloads the entire page
});

/* ========== State ========== */
let lastSearchResults = [];   // array of movie objects from OMDb
let activeImdbID = null;      // currently open movie in modal
let selectedStars = 0;        // rating selected in modal (1..5)
let localStorePrefix = 'mr_reviews_'; // localStorage prefix

/* ========== Utilities for reviews (localStorage) ========== */

function getReviewsFor(imdbID) {
  const raw = localStorage.getItem(localStorePrefix + imdbID);
  return raw ? JSON.parse(raw) : [];
}

function saveReviewsFor(imdbID, reviews) {
  localStorage.setItem(localStorePrefix + imdbID, JSON.stringify(reviews));
}

function calcAvg(reviews) {
  if (!reviews || reviews.length === 0) return 0;
  const sum = reviews.reduce((s, r) => s + (r.rating || 0), 0);
  return +(sum / reviews.length).toFixed(1);
}

/* ========== Star input helpers ========== */
function buildStarButtons(container, initial = 0) {
  container.innerHTML = '';
  for (let i = 1; i <= 5; i++) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'star-btn';
    btn.dataset.val = i;
    btn.innerText = '★';
    btn.style.fontSize = '22px';
    btn.style.border = 'none';
    btn.style.background = 'transparent';
    btn.style.cursor = 'pointer';
    btn.addEventListener('mouseenter', () => highlightStars(container, i));
    btn.addEventListener('mouseleave', () => highlightStars(container, selectedStars));
    btn.addEventListener('click', () => {
      selectedStars = i;
      highlightStars(container, i);
    });
    container.appendChild(btn);
  }
  selectedStars = initial || 0;
  highlightStars(container, initial);
}

function highlightStars(container, n) {
  const buttons = Array.from(container.querySelectorAll('button'));
  buttons.forEach(btn => {
    const val = Number(btn.dataset.val);
    btn.style.color = val <= n ? 'gold' : 'rgba(255,255,255,0.25)';
  });
}

/* ========== Render helpers ========== */
function renderMovieCard(movie) {
  // movie: { Title, Year, imdbID, Poster }
  const card = document.createElement('article');
  card.className = 'card';

  const poster = document.createElement('div');
  poster.className = 'poster';
  poster.style.backgroundImage = movie.Poster && movie.Poster !== 'N/A'
    ? `url(${movie.Poster})`
    : `url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="420"><rect fill="%23071226" width="100%" height="100%"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="%2394a3b8" font-size="18">No Image</text></svg>')`;

  const meta = document.createElement('div');
  meta.className = 'meta';
  const title = document.createElement('div');
  title.className = 'title';
  title.innerText = movie.Title;
  const year = document.createElement('div');
  year.className = 'year';
  year.innerText = movie.Year || '';

  meta.appendChild(title);
  meta.appendChild(year);

  const reviews = getReviewsFor(movie.imdbID);
  const avg = calcAvg(reviews);

  const ratingWrap = document.createElement('div');
  ratingWrap.className = 'rating';
  const stars = document.createElement('div');
  stars.className = 'stars';
  stars.innerText = renderStarsInline(avg);
  const avgText = document.createElement('div');
  avgText.className = 'avg';
  avgText.innerText = avg > 0 ? avg : '—';

  ratingWrap.appendChild(stars);
  ratingWrap.appendChild(avgText);

  const footer = document.createElement('div');
  footer.className = 'card-footer';

  const detailsBtn = document.createElement('button');
  detailsBtn.className = 'ghost';
  detailsBtn.type = 'button';
  detailsBtn.innerText = 'Details';
  detailsBtn.addEventListener('click', () => openMovieModal(movie.imdbID));

  const reviewBtn = document.createElement('button');
  reviewBtn.className = 'btn small';
  reviewBtn.type = 'button';
  reviewBtn.innerText = 'Write Review';
  reviewBtn.addEventListener('click', () => openMovieModal(movie.imdbID, true));

  footer.appendChild(detailsBtn);
  footer.appendChild(reviewBtn);

  // assemble
  card.appendChild(poster);
  card.appendChild(meta);
  card.appendChild(ratingWrap);
  card.appendChild(footer);

  return card;
}

function renderStarsInline(avg) {
  if (!avg || avg === 0) return '☆ ☆ ☆ ☆ ☆';
  const full = Math.floor(avg);
  const half = (avg - full) >= 0.5;
  let out = '';
  for (let i = 1; i <= 5; i++) {
    if (i <= full) out += '★ ';
    else if (i === full + 1 && half) out += '★ ';
    else out += '☆ ';
  }
  return out.trim();
}

/* ========== Search & display logic ========== */
async function fetchSearch(query) {
  if (!query || query.trim().length === 0) return [];
  // live OMDb
  if (OMDB_API_KEY && OMDB_API_KEY !== 'YOUR_OMDB_API_KEY') {
    const url = `https://www.omdbapi.com/?apikey=${OMDB_API_KEY}&s=${encodeURIComponent(query)}&type=movie`;
    const res = await fetch(url);
    const data = await res.json();
    if (data && data.Response === 'True') return data.Search;
    return [];
  } else {
    // demo fallback data
    return [
      { Title: 'Inception', Year: '2010', imdbID: 'tt1375666', Poster: 'https://m.media-amazon.com/images/M/MV5BMjAxMzY3NjY4MF5BMl5BanBnXkFtZTcwODI5OTM0Mw@@._V1_SX300.jpg' },
      { Title: 'Pulp Fiction', Year: '1994', imdbID: 'tt0110912', Poster: 'https://m.media-amazon.com/images/M/MV5BNGNhMDIzNTAt...jpg' },
      { Title: 'The Matrix', Year: '1999', imdbID: 'tt0133093', Poster: 'https://m.media-amazon.com/images/M/MV5BNzQzOTk3NjAt...jpg' }
    ];
  }
}

async function performSearch() {
  const q = searchInput.value.trim();
  if (!q) return;
  moviesGrid.innerHTML = '';
  const results = await fetchSearch(q);
  lastSearchResults = results || [];
  applyFiltersAndRender();
}

function applyFiltersAndRender() {
  moviesGrid.innerHTML = '';

  let list = Array.isArray(lastSearchResults) ? lastSearchResults.slice() : [];

  // filter favorites if requested
  if (favoritesOnly.checked) {
    list = list.filter(m => getReviewsFor(m.imdbID).some(r => r.isFavorite));
  }

  // sorting
  const sort = sortSelect.value;
  if (sort === 'rating') {
    list.sort((a, b) => calcAvg(getReviewsFor(b.imdbID)) - calcAvg(getReviewsFor(a.imdbID)));
  } else { // latest (or default)
    list.sort((a, b) => (b.Year || 0) - (a.Year || 0));
  }

  if (list.length === 0) {
    moviesGrid.innerHTML = `<div style="color:var(--muted); padding: 28px; text-align:center">No movies to show.</div>`;
    return;
  }

  list.forEach(movie => {
    moviesGrid.appendChild(renderMovieCard(movie));
  });
}

/* ========== Modal (movie details & reviews) ========== */
async function openMovieModal(imdbID, focusWrite = false) {
  activeImdbID = imdbID;
  // fetch details from OMDb if key available; else show imdbID and title from lastSearchResults
  let details = null;
  if (OMDB_API_KEY && OMDB_API_KEY !== 'YOUR_OMDB_API_KEY') {
    try {
      const res = await fetch(`https://www.omdbapi.com/?apikey=${OMDB_API_KEY}&i=${imdbID}&plot=full`);
      const data = await res.json();
      if (data && data.Response === 'True') details = data;
    } catch (e) {
      console.warn('OMDb fetch failed', e);
    }
  }
  // fallback: try find in cached search results
  if (!details) {
    details = lastSearchResults.find(m => m.imdbID === imdbID) || { Title: 'Movie', Year: '', Poster: '' };
  }

  // populate modal
  modalPoster.style.backgroundImage = details.Poster && details.Poster !== 'N/A' ? `url(${details.Poster})` : '';
  modalTitle.innerText = `${details.Title || ''} ${details.Year ? `(${details.Year})` : ''}`;
  modalPlot.innerText = details.Plot || 'Plot not available.';

  // reviews
  const reviews = getReviewsFor(imdbID);
  buildReviewList(reviews);

  // reset rating input
  selectedStars = 0;
  buildStarButtons(starsInput, 0);
  reviewText.value = '';

  // show modal
  modalBackdrop.style.display = 'flex';
  if (focusWrite) reviewText.focus();
}

function closeMovieModal() {
  modalBackdrop.style.display = 'none';
  activeImdbID = null;
}

/* ========== Reviews rendering & saving ========== */
function buildReviewList(reviews) {
  reviewsList.innerHTML = '';
  if (!reviews || reviews.length === 0) {
    reviewsList.innerHTML = `<div style="color:var(--muted)">No reviews yet — be the first to review this movie.</div>`;
    return;
  }
  // show newest first
  reviews.slice().reverse().forEach(r => {
    const item = document.createElement('div');
    item.className = 'review';

    const head = document.createElement('div');
    head.className = 'meta';
    head.innerHTML = `<div>${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</div><div class="year">${new Date(r.date).toLocaleString()}</div>`;

    const body = document.createElement('div');
    body.style.marginTop = '8px';
    body.innerText = r.text || '(no comment)';

    // optional: favorite marker & delete
    const controls = document.createElement('div');
    controls.style.display = 'flex';
    controls.style.gap = '8px';
    controls.style.marginTop = '8px';

    const favBtn = document.createElement('button');
    favBtn.type = 'button';
    favBtn.className = 'ghost';
    favBtn.innerText = r.isFavorite ? '★ Favorite' : '☆ Favorite';
    favBtn.addEventListener('click', () => {
      r.isFavorite = !r.isFavorite;
      // persist change
      const all = getReviewsFor(activeImdbID);
      const idx = all.findIndex(x => x.date === r.date && x.rating === r.rating && x.text === r.text);
      if (idx >= 0) {
        all[idx] = r;
        saveReviewsFor(activeImdbID, all);
        buildReviewList(all);
        applyFiltersAndRender();
      }
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'ghost';
    delBtn.innerText = 'Delete';
    delBtn.addEventListener('click', () => {
      if (!confirm('Delete this review?')) return;
      let all = getReviewsFor(activeImdbID);
      // remove by matching date (ISO string unique enough)
      all = all.filter(x => x.date !== r.date);
      saveReviewsFor(activeImdbID, all);
      buildReviewList(all);
      applyFiltersAndRender();
    });

    controls.appendChild(favBtn);
    controls.appendChild(delBtn);

    item.appendChild(head);
    item.appendChild(body);
    item.appendChild(controls);

    reviewsList.appendChild(item);
  });
}
/* ========== Event handlers ========== */
submitReview.addEventListener('click', () => {
  if (!activeImdbID) return alert('No movie selected.');
  if (selectedStars === 0) return alert('Please select a star rating before submitting.');

  const text = reviewText.value.trim();
  const review = { rating: selectedStars, text, date: new Date().toISOString(), isFavorite: false };
  const all = getReviewsFor(activeImdbID);
  all.push(review);
  saveReviewsFor(activeImdbID, all);

  // refresh UI
  buildReviewList(all);
  applyFiltersAndRender();
  alert('Review saved!');
  // reset inputs
  selectedStars = 0;
  buildStarButtons(starsInput, 0);
  reviewText.value = '';
});
closeModal.addEventListener('click', closeMovieModal);
modalBackdrop.addEventListener('click', (e) => {
  if (e.target === modalBackdrop) closeMovieModal();
});
searchBtn.addEventListener('click', performSearch);
searchInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') performSearch(); });

sortSelect.addEventListener('change', applyFiltersAndRender);
favoritesOnly.addEventListener('change', applyFiltersAndRender);

/* ========== Initialization ========== */
(function init() {
  // initial demo content if no key / no activity
  if (!OMDB_API_KEY || OMDB_API_KEY === 'YOUR_OMDB_API_KEY') {
    // show a demo search so page doesn't appear empty
    lastSearchResults = [
      { Title: 'Inception', Year: '2010', imdbID: 'tt1375666', Poster: 'https://m.media-amazon.com/images/M/MV5BMjAxMzY3NjY4MF5BMl5BanBnXkFtZTcwODI5OTM0Mw@@._V1_SX300.jpg' },
      { Title: 'The Shawshank Redemption', Year: '1994', imdbID: 'tt0111161', Poster: 'https://m.media-amazon.com/images/M/MV5BMDFkYTc0MGEtZmNhMC00ZTMzLWFmNTEtODM1ZmRlYzYzNDJiXkEyXkFqcGdeQXVyNDYyMDk5MTU@._V1_SX300.jpg' },
      { Title: 'The Matrix', Year: '1999', imdbID: 'tt0133093', Poster: 'https://m.media-amazon.com/images/M/MV5BNzQzOTk3NjAt...jpg' }
    ];
    applyFiltersAndRender();
  } else {
    // optionally pre-search a popular term
    searchInput.value = 'Inception';
    performSearch();
  }
  // prepare star input container (initial clean state)
  buildStarButtons(starsInput, 0);
})();
