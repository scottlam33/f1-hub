// F1 Hub - Main Application
const API_BASE = 'https://api.jolpi.ca/ergast/f1';
const NEWS_RSS_URL = 'https://news.google.com/rss/search?q=F1+Formula+1&hl=en-US&gl=US&ceid=US:en';

// State
const state = {
  driverStandings: [],
  constructorStandings: [],
  schedule: [],
  lastResults: null,
  nextRace: null,
  currentTab: 'drivers',
  news: []
};

// DOM Elements
const elements = {
  heroSubtitle: document.getElementById('hero-subtitle'),
  countdown: document.getElementById('countdown'),
  nextRaceInfo: document.getElementById('next-race-info'),
  driverStandingsBody: document.getElementById('driver-standings-body'),
  constructorStandingsBody: document.getElementById('constructor-standings-body'),
  scheduleGrid: document.getElementById('schedule-grid'),
  podiumContainer: document.getElementById('podium-container'),
  fastestLap: document.getElementById('fastest-lap'),
  newsGrid: document.getElementById('news-grid')
};

// Initialize
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

async function init() {
  setupTabs();
  
  // Run API calls in parallel, but start countdown only after nextRace is ready
  await Promise.all([
    fetchDriverStandings(),
    fetchConstructorStandings(),
    fetchSchedule(),
    fetchLastResults(),
    fetchNextRace(),
    fetchNews()
  ]);
  
  // Start countdown only after nextRace data is loaded
  updateCountdown();
  setInterval(updateCountdown, 1000);
  
  // Hide loading overlay
  const overlay = document.getElementById('loading-overlay');
  if (overlay) {
    overlay.classList.add('hidden');
    setTimeout(() => overlay.remove(), 500);
  }
}

// Tab Switching
function setupTabs() {
  const tabBtns = document.querySelectorAll('.tab-btn');
  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      
      tabBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      
      document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.remove('active');
      });
      document.getElementById(`${tab}-tab`).classList.add('active');
      
      state.currentTab = tab;
    });
  });
}

// API Fetch Functions
async function fetchDriverStandings() {
  try {
    const response = await fetch(`${API_BASE}/current/driverStandings.json`);
    const data = await response.json();
    const standings = data.MRData.StandingsTable.StandingsLists[0]?.DriverStandings || [];
    state.driverStandings = standings;
    renderDriverStandings(standings);
  } catch (error) {
    console.error('Error fetching driver standings:', error);
    elements.driverStandingsBody.innerHTML = '<tr><td colspan="4">Failed to load data</td></tr>';
  }
}

async function fetchConstructorStandings() {
  try {
    const response = await fetch(`${API_BASE}/current/constructorStandings.json`);
    const data = await response.json();
    const standings = data.MRData.StandingsTable.StandingsLists[0]?.ConstructorStandings || [];
    state.constructorStandings = standings;
    renderConstructorStandings(standings);
  } catch (error) {
    console.error('Error fetching constructor standings:', error);
    elements.constructorStandingsBody.innerHTML = '<tr><td colspan="3">Failed to load data</td></tr>';
  }
}

async function fetchSchedule() {
  try {
    const response = await fetch(`${API_BASE}/current.json`);
    const data = await response.json();
    const races = data.MRData.RaceTable.Races || [];
    state.schedule = races;
    renderSchedule(races);
    updateHeroSubtitle(races);
  } catch (error) {
    console.error('Error fetching schedule:', error);
    elements.scheduleGrid.innerHTML = '<p>Failed to load schedule</p>';
  }
}

async function fetchLastResults() {
  try {
    const response = await fetch(`${API_BASE}/current/last/results.json`);
    const data = await response.json();
    const results = data.MRData.RaceTable.Races[0]?.Results || [];
    state.lastResults = results;
    renderLastResults(results);
  } catch (error) {
    console.error('Error fetching last results:', error);
    elements.podiumContainer.innerHTML = '<p>Failed to load results</p>';
  }
}

async function fetchNextRace() {
  try {
    const response = await fetch(`${API_BASE}/current/next.json`);
    const data = await response.json();
    const race = data.MRData.RaceTable.Races[0];
    state.nextRace = race;
    updateNextRaceInfo(race);
  } catch (error) {
    console.error('Error fetching next race:', error);
  }
}

async function fetchNews() {
  try {
    const response = await fetch(NEWS_RSS_URL);
    const text = await response.text();
    const parser = new DOMParser();
    const xml = parser.parseFromString(text, 'text/xml');
    const items = xml.querySelectorAll('item');
    
    const news = [];
    items.forEach(item => {
      const title = item.querySelector('title')?.textContent || '';
      const link = item.querySelector('link')?.textContent || '';
      const pubDate = item.querySelector('pubDate')?.textContent || '';
      const description = item.querySelector('description')?.textContent || '';
      // Extract plain text from HTML description
      const plainDesc = description.replace(/<[^>]*>/g, '').trim();
      
      // Try to extract image from description or media content
      let imageUrl = '';
      const mediaContent = item.querySelector('media\\:content, content');
      if (mediaContent) {
        imageUrl = mediaContent.getAttribute('url') || '';
      }
      
      news.push({
        title: title.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'),
        link: link,
        pubDate: pubDate,
        description: plainDesc.substring(0, 150) + (plainDesc.length > 150 ? '...' : ''),
        imageUrl: imageUrl
      });
    });
    
    state.news = news.slice(0, 9); // Limit to 9 news items
    renderNews(state.news);
  } catch (error) {
    console.error('Error fetching news:', error);
    renderNewsFallback();
  }
}

function renderNews(news) {
  if (!elements.newsGrid || !news.length) {
    renderNewsFallback();
    return;
  }
  
  elements.newsGrid.innerHTML = news.map(item => {
    const date = formatNewsDate(item.pubDate);
    const hasImage = item.imageUrl && item.imageUrl.trim() !== '';
    const imageHtml = hasImage
      ? `<div class="news-image"><img src="${item.imageUrl}" alt="${item.title}" loading="lazy"></div>`
      : `<div class="news-image"></div>`;
    
    return `
      <article class="news-card">
        <a href="${item.link}" target="_blank" rel="noopener noreferrer" class="news-link-overlay"></a>
        ${imageHtml}
        <div class="news-content">
          <h3 class="news-title">${item.title}</h3>
          <p class="news-excerpt">${item.description}</p>
          <span class="news-date">${date}</span>
        </div>
      </article>
    `;
  }).join('');
}

function renderNewsFallback() {
  if (!elements.newsGrid) return;
  
  const fallbackNews = [
    { title: '2026 Season Kicks Off with Revolutionary New Regulations', desc: 'The 2026 Formula 1 season introduces groundbreaking technical changes.', link: 'https://www.formula1.com/en/latest/article/f1-launches-2026-regulations', date: 'Mar 28, 2026' },
    { title: 'Rookie Drivers Make Their Mark in Opening Rounds', desc: 'Fresh talent joins the grid as multiple teams field rookie drivers.', link: 'https://www.formula1.com/en/latest/article/rookie-drivers-2026', date: 'Mar 26, 2026' },
    { title: 'Teams Unveil Bold New Liveries for 2026 Campaign', desc: 'All ten constructors reveal striking new color schemes.', link: 'https://www.formula1.com/en/latest/article/2026-team-liveries', date: 'Mar 24, 2026' },
    { title: 'Sustainable Fuels Take Center Stage in F1\'s Green Revolution', desc: 'Formula 1\'s commitment to 100% sustainable fuels reaches new heights.', link: 'https://www.formula1.com/en/latest/article/sustainable-fuels', date: 'Mar 22, 2026' },
    { title: 'New Circuits Join the Calendar for Expanded Season', desc: 'The 2026 calendar features exciting new venues alongside classic tracks.', link: 'https://www.formula1.com/en/latest/article/new-circuits-2026', date: 'Mar 20, 2026' },
    { title: 'Championship Battle Heats Up as Teams Find Their Pace', desc: 'Early testing suggests a tightly contested season ahead.', link: 'https://www.formula1.com/en/latest/article/championship-battle-2026', date: 'Mar 18, 2026' }
  ];
  
  elements.newsGrid.innerHTML = fallbackNews.map(item => `
    <article class="news-card">
      <a href="${item.link}" target="_blank" rel="noopener noreferrer" class="news-link-overlay"></a>
      <div class="news-image"></div>
      <div class="news-content">
        <h3 class="news-title">${item.title}</h3>
        <p class="news-excerpt">${item.desc}</p>
        <span class="news-date">${item.date}</span>
      </div>
    </article>
  `).join('');
}

function formatNewsDate(dateStr) {
  if (!dateStr) return '';
  try {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return dateStr;
  }
}

// Render Functions
function renderDriverStandings(standings) {
  if (!standings.length) {
    elements.driverStandingsBody.innerHTML = '<tr><td colspan="4">No data available</td></tr>';
    return;
  }
  
  elements.driverStandingsBody.innerHTML = standings.map(driver => {
    const pos = parseInt(driver.position);
    const posClass = pos <= 3 ? `position-${pos}` : '';
    const constructorName = driver.Constructors[0]?.name || 'N/A';
    
    return `
      <tr>
        <td class="position ${posClass}">${driver.position}</td>
        <td class="driver-name">${driver.Driver.givenName} ${driver.Driver.familyName}</td>
        <td class="team-name">${constructorName}</td>
        <td class="points">${driver.points}</td>
      </tr>
    `;
  }).join('');
}

function renderConstructorStandings(standings) {
  if (!standings.length) {
    elements.constructorStandingsBody.innerHTML = '<tr><td colspan="3">No data available</td></tr>';
    return;
  }
  
  elements.constructorStandingsBody.innerHTML = standings.map(constructor => {
    const pos = parseInt(constructor.position);
    const posClass = pos <= 3 ? `position-${pos}` : '';
    
    return `
      <tr>
        <td class="position ${posClass}">${constructor.position}</td>
        <td class="driver-name">${constructor.Constructor.name}</td>
        <td class="points">${constructor.points}</td>
      </tr>
    `;
  }).join('');
}

function renderSchedule(races) {
  if (!races.length) {
    elements.scheduleGrid.innerHTML = '<p>No schedule available</p>';
    return;
  }
  
  const today = new Date();
  let nextRaceFound = false;
  
  elements.scheduleGrid.innerHTML = races.map(race => {
    const raceDate = new Date(`${race.date}T${(race.time || '00:00:00').replace('Z', '')}Z`);
    const isCompleted = raceDate < today;
    const isNext = !isCompleted && !nextRaceFound;
    
    if (isNext) nextRaceFound = true;
    
    const statusClass = isCompleted ? 'completed' : (isNext ? 'next' : '');
    const statusLabel = isCompleted ? 'Completed' : (isNext ? 'Next Race' : 'Upcoming');
    const statusType = isCompleted ? 'status-completed' : (isNext ? 'status-next' : 'status-upcoming');
    
    const formattedDate = formatDate(raceDate);
    
    return `
      <div class="race-card ${statusClass}">
        <div class="race-round">ROUND ${race.round}</div>
        <div class="race-name">${race.raceName}</div>
        <div class="race-circuit">${race.Circuit.circuitName}</div>
        <div class="race-date">${formattedDate}</div>
        <span class="race-status ${statusType}">${statusLabel}</span>
      </div>
    `;
  }).join('');
}

function renderLastResults(results) {
  if (!results || results.length < 3) {
    elements.podiumContainer.innerHTML = '<p>No results available</p>';
    return;
  }
  
  const podium = results.slice(0, 3);
  const fastestLap = results.find(r => r.FastestLap?.rank === '1');
  
  elements.podiumContainer.innerHTML = `
    <div class="podium-item podium-2">
      <div class="podium-position">2</div>
      <div class="podium-driver">${podium[1].Driver.givenName} ${podium[1].Driver.familyName}</div>
      <div class="podium-team">${podium[1].Constructor.name}</div>
      <div class="podium-bar"></div>
    </div>
    <div class="podium-item podium-1">
      <div class="podium-position">1</div>
      <div class="podium-driver">${podium[0].Driver.givenName} ${podium[0].Driver.familyName}</div>
      <div class="podium-team">${podium[0].Constructor.name}</div>
      <div class="podium-bar"></div>
    </div>
    <div class="podium-item podium-3">
      <div class="podium-position">3</div>
      <div class="podium-driver">${podium[2].Driver.givenName} ${podium[2].Driver.familyName}</div>
      <div class="podium-team">${podium[2].Constructor.name}</div>
      <div class="podium-bar"></div>
    </div>
  `;
  
  if (fastestLap) {
    elements.fastestLap.innerHTML = `
      <span class="fastest-lap-label">Fastest Lap</span>
      <span class="fastest-lap-driver">${fastestLap.Driver.givenName} ${fastestLap.Driver.familyName}</span>
      <span class="fastest-lap-time">${fastestLap.FastestLap.Time.time}</span>
    `;
  }
}

// Update Functions
function updateHeroSubtitle(races) {
  if (!races || races.length === 0) {
    elements.heroSubtitle.textContent = '2026 Season';
    return;
  }
  const today = new Date();
  const completed = races.filter(r => new Date(`${r.date}T${(r.time || '00:00:00').replace('Z', '')}Z`) < today).length;
  const total = races.length;
  if (completed >= total) {
    elements.heroSubtitle.textContent = `SEASON COMPLETE · ${total} RACES`;
  } else {
    elements.heroSubtitle.textContent = `ROUND ${completed + 1} OF ${total} · ${races[completed].raceName}`;
  }
}

function updateNextRaceInfo(race) {
  if (!race) {
    elements.nextRaceInfo.innerHTML = '<span class="next-race-name">Season Complete</span>';
    return;
  }
  
  elements.nextRaceInfo.innerHTML = `
    Next: <span class="next-race-name">${race.raceName}</span> · ${race.Circuit.circuitName}
  `;
}

function updateCountdown() {
  if (!state.nextRace) {
    elements.countdown.innerHTML = `
      <div class="countdown-item">
        <div class="countdown-value">--</div>
        <div class="countdown-unit">Days</div>
      </div>
      <div class="countdown-item">
        <div class="countdown-value">--</div>
        <div class="countdown-unit">Hours</div>
      </div>
      <div class="countdown-item">
        <div class="countdown-value">--</div>
        <div class="countdown-unit">Minutes</div>
      </div>
      <div class="countdown-item">
        <div class="countdown-value">--</div>
        <div class="countdown-unit">Seconds</div>
      </div>
    `;
    return;
  }
  
  const raceDate = new Date(`${state.nextRace.date}T${(state.nextRace.time || '00:00:00').replace('Z', '')}Z`);
  const now = new Date();
  const diff = raceDate - now;
  
  if (diff <= 0) {
    elements.countdown.innerHTML = `
      <div class="countdown-item">
        <div class="countdown-value">00</div>
        <div class="countdown-unit">Days</div>
      </div>
      <div class="countdown-item">
        <div class="countdown-value">00</div>
        <div class="countdown-unit">Hours</div>
      </div>
      <div class="countdown-item">
        <div class="countdown-value">00</div>
        <div class="countdown-unit">Minutes</div>
      </div>
      <div class="countdown-item">
        <div class="countdown-value">00</div>
        <div class="countdown-unit">Seconds</div>
      </div>
    `;
    return;
  }
  
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((diff % (1000 * 60)) / 1000);
  
  elements.countdown.innerHTML = `
    <div class="countdown-item">
      <div class="countdown-value">${String(days).padStart(2, '0')}</div>
      <div class="countdown-unit">Days</div>
    </div>
    <div class="countdown-item">
      <div class="countdown-value">${String(hours).padStart(2, '0')}</div>
      <div class="countdown-unit">Hours</div>
    </div>
    <div class="countdown-item">
      <div class="countdown-value">${String(minutes).padStart(2, '0')}</div>
      <div class="countdown-unit">Minutes</div>
    </div>
    <div class="countdown-item">
      <div class="countdown-value">${String(seconds).padStart(2, '0')}</div>
      <div class="countdown-unit">Seconds</div>
    </div>
  `;
}

// Utility Functions
function formatDate(date) {
  const options = { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' };
  return date.toLocaleDateString('en-US', options);
}

// Smooth scroll + tab switch for navigation
document.querySelectorAll('.nav-links a').forEach(link => {
  link.addEventListener('click', (e) => {
    e.preventDefault();
    const targetId = link.getAttribute('href').substring(1);
    const targetElement = document.getElementById(targetId);

    // If target is a tab, switch the tab first
    if (targetId === 'drivers-tab') {
      document.querySelector('[data-tab="drivers"]').click();
    } else if (targetId === 'constructors-tab') {
      document.querySelector('[data-tab="constructors"]').click();
    }

    if (targetElement) {
      const navHeight = document.querySelector('.navbar').offsetHeight;
      const targetPosition = targetElement.offsetTop - navHeight;
      setTimeout(() => {
        window.scrollTo({ top: targetPosition, behavior: 'smooth' });
      }, targetId === 'drivers-tab' || targetId === 'constructors-tab' ? 50 : 0);
    }
  });
});
