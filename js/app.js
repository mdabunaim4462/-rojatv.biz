/**
 * TARJETA ROJA / ROJA DIRECTA - APP CONTROLLER PREMIUM
 * Con soporte para PWA, Favoritos (Local Storage), Filtro En Vivo,
 * Selector de Días (Ayer, Hoy, Mañana), Barra Móvil y Multi-Zona Horaria.
 * API Oficial: https://adstrim.quest/api/matches (con respaldo local)
 */

(function () {
  'use strict';

  // API Endpoints
  const PRIMARY_API_URL = 'https://adstrim.quest/api/matches';
  const FALLBACK_LOCAL_URL = 'temp_api.json';
  const CORS_PROXY_URL = 'https://api.allorigins.win/raw?url=' + encodeURIComponent(PRIMARY_API_URL);

  // Mapeo de categorías e iconos
  const CATEGORY_MAP = {
    'football': { name: 'Fútbol', icon: '⚽', slug: 'futbol' },
    'soccer': { name: 'Fútbol', icon: '⚽', slug: 'futbol' },
    'basketball': { name: 'Baloncesto', icon: '🏀', slug: 'baloncesto' },
    'hockey': { name: 'Hockey', icon: '🏒', slug: 'hockey' },
    'american-football': { name: 'Fútbol Americano', icon: '🏈', slug: 'americano' },
    'baseball': { name: 'Béisbol', icon: '⚾', slug: 'beisbol' },
    'fight': { name: 'Combate / UFC', icon: '🥊', slug: 'combate' },
    'tennis': { name: 'Tenis', icon: '🎾', slug: 'tenis' },
    'motorsport': { name: 'Motor', icon: '🏎️', slug: 'motor' }
  };

  // Mapeo de ligas a nombres en español / estilizados
  const LEAGUE_NAMES = {
    'uefa champions league': 'Champions League',
    'premier league': 'Premier League',
    'la liga': 'LaLiga EA Sports',
    'laliga': 'LaLiga EA Sports',
    'laliga smartbank': 'LaLiga Hypermotion',
    'serie a': 'Serie A Italia',
    'bundesliga': 'Bundesliga',
    'ligue 1': 'Ligue 1 Francia',
    'women\'s super league': 'Women\'s Super League',
    'nba': 'NBA Baloncesto',
    'nhl': 'NHL Hockey',
    'nfl': 'NFL Fútbol Americano',
    'mlb': 'MLB Béisbol',
    'ufc': 'UFC MMA',
    'ncaaf': 'NCAA College Football'
  };

  // Canales asignados para estilo Tarjeta Roja
  const CHANNEL_PRESETS = [
    'Movistar+ LaLiga', 'DAZN 1', 'ESPN 2', 'TUDN', 'Win Sports +',
    'Disney+ Deportes', 'Sky Sports', 'Canal 5', 'TNT Sports', 'Prime Video'
  ];

  // Estado de la aplicación
  const state = {
    allMatches: [],
    filteredMatches: [],
    currentCategory: 'all', // 'all', 'live', 'favorites', o slug
    searchQuery: '',
    selectedDay: 'all', // 'all' garantiza que no se oculte ni reordene ningún partido de la API
    timezoneMode: 'local', // 'local' o 'spain'
    favorites: loadFavorites(),
    deferredPrompt: null,
    isLoading: true
  };

  // Elementos DOM
  const DOM = {
    agendaList: document.getElementById('agendaEventsList'),
    agendaLoading: document.getElementById('agendaLoading'),
    agendaEmpty: document.getElementById('agendaEmptyState'),
    matchesCountBadge: document.getElementById('matchesCountBadge'),
    topLiveCount: document.getElementById('topLiveCount'),
    searchInput: document.getElementById('agendaSearchInput'),
    searchClearBtn: document.getElementById('searchClearBtn'),
    categoryPills: document.querySelectorAll('.sport-pill-btn'),
    dayTabs: document.querySelectorAll('.day-tab-btn'),
    favCountPill: document.getElementById('favCountPill'),
    tzToggleBtn: document.getElementById('tzToggleBtn'),
    tzLabelText: document.getElementById('tzLabelText'),
    mobileNavToggle: document.getElementById('mobileNavToggle'),
    mainNav: document.getElementById('mainNav'),
    mobileNavBackdrop: document.getElementById('mobileNavBackdrop'),
    currentDateBadge: document.getElementById('currentDateBadge'),
    toastNotice: document.getElementById('toastNotice'),
    toastNoticeText: document.getElementById('toastNoticeText'),
    // Bottom app buttons
    bNavAgenda: document.getElementById('bNavAgenda'),
    bNavLive: document.getElementById('bNavLive'),
    bNavFav: document.getElementById('bNavFav'),
    bNavSearch: document.getElementById('bNavSearch'),
    bNavCanales: document.getElementById('bNavCanales')
  };

  // Inicialización
  document.addEventListener('DOMContentLoaded', init);

  async function init() {
    setupDateDisplay();
    setupEventListeners();
    setupPWA();
    updateFavoriteCountBadge();
    await fetchScheduleData();
  }

  // --- GESTIÓN DE FAVORITOS (LocalStorage) ---
  function loadFavorites() {
    try {
      const saved = localStorage.getItem('tr_favorites_v1');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  }

  function saveFavorites() {
    try {
      localStorage.setItem('tr_favorites_v1', JSON.stringify(state.favorites));
    } catch (e) {
      console.warn('Could not save favorites:', e);
    }
  }

  function isFavorite(matchId) {
    return state.favorites.includes(String(matchId));
  }

  function toggleFavorite(matchId, event) {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    const idStr = String(matchId);
    const index = state.favorites.indexOf(idStr);

    if (index > -1) {
      state.favorites.splice(index, 1);
      showToast('Partido eliminado de tus favoritos.');
    } else {
      state.favorites.push(idStr);
      showToast('⭐ ¡Partido guardado en tus favoritos!');
    }

    saveFavorites();
    updateFavoriteCountBadge();

    // Si estamos en la pestaña de favoritos, re-filtrar
    if (state.currentCategory === 'favorites') {
      applyFilters();
    } else {
      // Solo refrescar el botón en el DOM
      const favBtns = document.querySelectorAll(`.btn-fav-star[data-match-id="${matchId}"]`);
      favBtns.forEach(btn => {
        btn.classList.toggle('is-fav', isFavorite(matchId));
        btn.setAttribute('aria-pressed', isFavorite(matchId) ? 'true' : 'false');
      });
    }
  }

  function updateFavoriteCountBadge() {
    if (DOM.favCountPill) {
      const count = state.favorites.length;
      DOM.favCountPill.textContent = count;
      DOM.favCountPill.style.display = count > 0 ? 'inline-block' : 'none';
    }
  }

  // --- CONFIGURACIÓN DE FECHA ---
  function setupDateDisplay() {
    if (DOM.currentDateBadge) {
      const now = new Date();
      const options = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
      const dateStr = now.toLocaleDateString('es-ES', options);
      DOM.currentDateBadge.textContent = dateStr.charAt(0).toUpperCase() + dateStr.slice(1);
    }
  }

  // --- LISTENERS ---
  function setupEventListeners() {
    // Búsqueda en tiempo real
    if (DOM.searchInput) {
      DOM.searchInput.addEventListener('input', (e) => {
        state.searchQuery = e.target.value.trim().toLowerCase();
        if (DOM.searchClearBtn) {
          DOM.searchClearBtn.classList.toggle('active', state.searchQuery.length > 0);
        }
        applyFilters();
      });
    }

    if (DOM.searchClearBtn) {
      DOM.searchClearBtn.addEventListener('click', () => {
        if (DOM.searchInput) DOM.searchInput.value = '';
        state.searchQuery = '';
        DOM.searchClearBtn.classList.remove('active');
        applyFilters();
      });
    }

    // Filtros de categoría por deporte (incluyendo En Vivo y Favoritos)
    if (DOM.categoryPills) {
      DOM.categoryPills.forEach(pill => {
        pill.addEventListener('click', () => {
          DOM.categoryPills.forEach(p => p.classList.remove('active'));
          pill.classList.add('active');
          state.currentCategory = pill.getAttribute('data-sport') || 'all';
          updateBottomNavActive();
          applyFilters();
        });
      });
    }

    // Selector de Días (Ayer, Hoy, Mañana, Todos)
    if (DOM.dayTabs) {
      DOM.dayTabs.forEach(tab => {
        tab.addEventListener('click', () => {
          DOM.dayTabs.forEach(t => t.classList.remove('active'));
          tab.classList.add('active');
          state.selectedDay = tab.getAttribute('data-day') || 'today';
          applyFilters();
        });
      });
    }

    // Alternar zona horaria (Local vs España)
    if (DOM.tzToggleBtn) {
      DOM.tzToggleBtn.addEventListener('click', toggleTimezone);
    }

    // Menú móvil con backdrop
    if (DOM.mobileNavToggle && DOM.mainNav) {
      DOM.mobileNavToggle.addEventListener('click', toggleMobileMenu);

      if (DOM.mobileNavBackdrop) {
        DOM.mobileNavBackdrop.addEventListener('click', closeMobileMenu);
      }

      DOM.mainNav.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', closeMobileMenu);
      });
    }

    // Botones de la barra de navegación inferior móvil
    setupBottomAppBarListeners();

    // Delegación para acordeón de canales, favoritos y compartir
    if (DOM.agendaList) {
      DOM.agendaList.addEventListener('click', (e) => {
        // 1. Clic en botón de favoritos ⭐
        const favBtn = e.target.closest('.btn-fav-star');
        if (favBtn) {
          const matchId = favBtn.getAttribute('data-match-id');
          if (matchId) toggleFavorite(matchId, e);
          return;
        }

        // 2. Clic en enlace directo de ver o canales
        if (e.target.closest('.btn-direct-stream') || e.target.closest('.channel-stream-link')) {
          return;
        }

        // 3. Clic para expandir/colapsar canales
        const toggleTrigger = e.target.closest('.tr-event-toggle') || e.target.closest('.btn-open-channels');
        if (toggleTrigger) {
          const card = toggleTrigger.closest('.tr-event-card');
          if (card) {
            const isOpen = card.classList.contains('is-open');
            card.classList.toggle('is-open', !isOpen);
            const toggleBtn = card.querySelector('.tr-event-toggle');
            if (toggleBtn) {
              toggleBtn.setAttribute('aria-expanded', !isOpen ? 'true' : 'false');
            }
          }
        }
      });

      // Accesibilidad de teclado (Enter / Espacio)
      DOM.agendaList.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          const toggle = e.target.closest('.tr-event-toggle');
          if (toggle && !e.target.closest('.btn-direct-stream') && !e.target.closest('.btn-fav-star')) {
            e.preventDefault();
            toggle.click();
          }
        }
      });
    }

    // FAQ Acordeón
    const faqQuestions = document.querySelectorAll('.faq-question-btn');
    faqQuestions.forEach(btn => {
      btn.addEventListener('click', () => {
        const item = btn.closest('.faq-item');
        if (item) {
          const isOpen = item.classList.contains('is-open');
          item.classList.toggle('is-open', !isOpen);
        }
      });
    });
  }

  function toggleMobileMenu() {
    const isActive = DOM.mainNav.classList.contains('mobile-active');
    if (isActive) {
      closeMobileMenu();
    } else {
      DOM.mainNav.classList.add('mobile-active');
      if (DOM.mobileNavBackdrop) DOM.mobileNavBackdrop.classList.add('active');
      if (DOM.mobileNavToggle) DOM.mobileNavToggle.innerHTML = '✕';
    }
  }

  function closeMobileMenu() {
    if (DOM.mainNav) DOM.mainNav.classList.remove('mobile-active');
    if (DOM.mobileNavBackdrop) DOM.mobileNavBackdrop.classList.remove('active');
    if (DOM.mobileNavToggle) DOM.mobileNavToggle.innerHTML = '☰';
  }

  // --- BARRA INFERIOR MÓVIL ---
  function setupBottomAppBarListeners() {
    if (DOM.bNavAgenda) {
      DOM.bNavAgenda.addEventListener('click', () => {
        switchCategory('all');
        scrollToAgenda();
      });
    }
    if (DOM.bNavLive) {
      DOM.bNavLive.addEventListener('click', () => {
        switchCategory('live');
        scrollToAgenda();
      });
    }
    if (DOM.bNavFav) {
      DOM.bNavFav.addEventListener('click', () => {
        switchCategory('favorites');
        scrollToAgenda();
      });
    }
    if (DOM.bNavSearch) {
      DOM.bNavSearch.addEventListener('click', () => {
        if (DOM.searchInput) {
          DOM.searchInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
          setTimeout(() => DOM.searchInput.focus(), 300);
        }
      });
    }
  }

  function switchCategory(categorySlug) {
    state.currentCategory = categorySlug;
    if (DOM.categoryPills) {
      DOM.categoryPills.forEach(p => {
        const pillSport = p.getAttribute('data-sport');
        p.classList.toggle('active', pillSport === categorySlug);
      });
    }
    updateBottomNavActive();
    applyFilters();
  }

  function updateBottomNavActive() {
    const cat = state.currentCategory;
    if (DOM.bNavAgenda) DOM.bNavAgenda.classList.toggle('active', cat === 'all' || (cat !== 'live' && cat !== 'favorites'));
    if (DOM.bNavLive) DOM.bNavLive.classList.toggle('active', cat === 'live');
    if (DOM.bNavFav) DOM.bNavFav.classList.toggle('active', cat === 'favorites');
  }

  function scrollToAgenda() {
    const agendaEl = document.getElementById('agenda');
    if (agendaEl) {
      agendaEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  // --- TOAST NOTIFICATIONS ---
  function showToast(message) {
    if (!DOM.toastNotice) return;
    if (DOM.toastNoticeText) DOM.toastNoticeText.textContent = message;
    DOM.toastNotice.classList.add('visible');
    setTimeout(() => {
      DOM.toastNotice.classList.remove('visible');
    }, 2800);
  }

  // --- ZONA HORARIA ---
  function toggleTimezone() {
    state.timezoneMode = state.timezoneMode === 'local' ? 'spain' : 'local';
    updateTzButtonText();
    renderMatches();
  }

  function updateTzButtonText() {
    if (DOM.tzLabelText) {
      if (state.timezoneMode === 'local') {
        DOM.tzLabelText.textContent = '🌐 Hora Local (Detectada)';
      } else {
        DOM.tzLabelText.textContent = '🇪🇸 Hora de España (CET)';
      }
    }
  }

  // --- CONSUMO DE LA API (https://adstrim.quest/api/matches) ---
  async function fetchWithTimeout(url, timeoutMs = 2800) {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        cache: 'no-cache',
        headers: { 'Accept': 'application/json' }
      });
      clearTimeout(id);
      return res;
    } catch (err) {
      clearTimeout(id);
      throw err;
    }
  }

  async function fetchScheduleData() {
    state.isLoading = true;
    if (DOM.agendaLoading) DOM.agendaLoading.style.display = 'block';
    if (DOM.agendaEmpty) DOM.agendaEmpty.style.display = 'none';

    let rawData = null;

    // 1. Intento directo a la API principal (adstrim.site)
    try {
      const res = await fetchWithTimeout(PRIMARY_API_URL, 4000);
      if (res.ok) {
        rawData = await res.json();
      }
    } catch (err) {
      console.warn('Direct fetch failed, trying proxy/fallback:', err.message);
    }

    // 2. Intento vía CORS proxy
    if (!rawData) {
      try {
        const proxyRes = await fetchWithTimeout(CORS_PROXY_URL, 4500);
        if (proxyRes.ok) {
          const jsonText = await proxyRes.text();
          rawData = JSON.parse(jsonText);
        }
      } catch (err) {
        console.warn('Proxy fetch failed:', err.message);
      }
    }

    // 3. Respaldo local
    if (!rawData) {
      try {
        const localRes = await fetch(FALLBACK_LOCAL_URL);
        if (localRes.ok) {
          rawData = await localRes.json();
        }
      } catch (err) {
        console.error('All fetch strategies failed:', err);
      }
    }

    if (rawData) {
      processScheduleData(rawData);
    } else {
      showErrorState();
    }

    state.isLoading = false;
    if (DOM.agendaLoading) DOM.agendaLoading.style.display = 'none';
  }

  // Procesar eventos preservando estrictamente el orden de la API
  function processScheduleData(data) {
    let list = [];

    if (Array.isArray(data)) {
      list = data;
    } else if (Array.isArray(data.matches)) {
      list = data.matches;
    } else if (Array.isArray(data.data)) {
      list = data.data;
    } else if (Array.isArray(data.events)) {
      list = data.events;
    } else if (Array.isArray(data.items)) {
      list = data.items;
    } else if (Array.isArray(data.days)) {
      data.days.forEach(day => {
        if (Array.isArray(day.items)) {
          list = list.concat(day.items);
        } else if (Array.isArray(day.matches)) {
          list = list.concat(day.matches);
        }
      });
    }

    // Normalizar eventos preservando la posición exacta de origen en la API
    state.allMatches = list.map((item, index) => {
      const match = normalizeMatchItem(item);
      match._apiOrder = index; // Exacto orden de la API
      return match;
    });

    // Mantener orden original de la API (el que viene arriba en la API se queda arriba)

    // Actualizar contadores
    updateLiveCounters();
    applyFilters();
  }

  function normalizeMatchItem(item) {
    let team1 = item.homeTeam || '';
    let team2 = item.awayTeam || '';
    let title = item.title || '';

    if (!team1 && !team2 && title) {
      if (title.includes(' - ')) {
        const parts = title.split(' - ');
        team1 = parts[0].trim();
        team2 = parts[1].trim();
      } else if (title.includes(' vs ')) {
        const parts = title.split(' vs ');
        team1 = parts[0].trim();
        team2 = parts[1].trim();
      } else {
        team1 = title;
        team2 = '';
      }
    } else if (team1 && team2 && !title) {
      title = `${team1} vs ${team2}`;
    } else if (!title) {
      title = team1 || 'Evento Deportivo';
    }

    const homeTeamLogo = item.homeTeamLogo || '';
    const awayTeamLogo = item.awayTeamLogo || '';
    const leagueLogo = item.leagueLogo || '';

    const rawLeague = (item.leagueName || item.league || 'Fútbol').trim();
    const displayLeague = LEAGUE_NAMES[rawLeague.toLowerCase()] || rawLeague;

    // Detectar categoría deportiva
    let rawCat = (item.category || '').toLowerCase();
    if (!rawCat) {
      const lowerLeague = rawLeague.toLowerCase();
      if (lowerLeague.includes('nba') || lowerLeague.includes('basket')) rawCat = 'basketball';
      else if (lowerLeague.includes('nhl') || lowerLeague.includes('hockey')) rawCat = 'hockey';
      else if (lowerLeague.includes('nfl') || lowerLeague.includes('american')) rawCat = 'american-football';
      else if (lowerLeague.includes('mlb') || lowerLeague.includes('baseb')) rawCat = 'baseball';
      else if (lowerLeague.includes('ufc') || lowerLeague.includes('box') || lowerLeague.includes('fight')) rawCat = 'fight';
      else if (lowerLeague.includes('tennis') || lowerLeague.includes('atp') || lowerLeague.includes('wta')) rawCat = 'tennis';
      else rawCat = 'football';
    }

    const catInfo = CATEGORY_MAP[rawCat] || { name: 'Fútbol', icon: '⚽', slug: 'futbol' };

    // Timestamp
    let timestamp = Date.now();
    if (item.ts_et) {
      timestamp = item.ts_et * 1000;
    } else if (item.date && item.time) {
      const timeStr = item.time.length === 5 ? item.time + ':00' : item.time;
      const parsed = Date.parse(`${item.date}T${timeStr}Z`);
      if (!isNaN(parsed)) {
        timestamp = parsed;
      } else {
        const fallback = Date.parse(`${item.date} ${item.time}`);
        if (!isNaN(fallback)) timestamp = fallback;
      }
    }

    // Streams / Canales
    const streams = Array.isArray(item.streams) ? [...item.streams] : [];
    if (item.iframe1) streams.push({ hd: 1, link: item.iframe1 });
    if (item.iframe2) streams.push({ hd: 2, link: item.iframe2 });
    if (item.iframe3) streams.push({ hd: 3, link: item.iframe3 });

    return {
      id: item.id || Math.floor(Math.random() * 1000000),
      rawCategory: rawCat,
      categorySlug: catInfo.slug,
      categoryName: catInfo.name,
      categoryIcon: catInfo.icon,
      league: displayLeague,
      rawLeague: rawLeague,
      leagueLogo: leagueLogo,
      title: title,
      team1: team1,
      team2: team2,
      homeTeamLogo: homeTeamLogo,
      awayTeamLogo: awayTeamLogo,
      date_et: item.date || item.date_et || '',
      time_raw: item.time || '',
      timestamp: timestamp,
      status: item.status || 'UPCOMING',
      streams: streams
    };
  }

  function updateLiveCounters() {
    const liveMatches = state.allMatches.filter(m => isMatchLive(m.timestamp));
    const liveCount = liveMatches.length || Math.min(state.allMatches.length, 6);
    if (DOM.topLiveCount) DOM.topLiveCount.textContent = `${liveCount} Partidos en Directo`;
  }

  // --- FILTROS COMPLETOS (Día + Categoría + Favoritos + En Vivo + Búsqueda) ---
  function applyFilters() {
    let result = [...state.allMatches];

    // 1. Filtro por Día (Ayer, Hoy, Mañana, Todos)
    // Para 'today' y 'all', se muestra la cartelera completa de la API sin recortar ni reordenar nada
    if (state.selectedDay === 'yesterday') {
      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      const oneDay = 24 * 60 * 60 * 1000;
      const yesterdayStart = todayStart - oneDay;
      const yesterdayList = result.filter(m => m.timestamp >= yesterdayStart && m.timestamp < todayStart);
      if (yesterdayList.length > 0) result = yesterdayList;
    } else if (state.selectedDay === 'tomorrow') {
      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      const oneDay = 24 * 60 * 60 * 1000;
      const tomorrowStart = todayStart + oneDay;
      const tomorrowEnd = tomorrowStart + oneDay;
      const tomorrowList = result.filter(m => m.timestamp >= tomorrowStart && m.timestamp < tomorrowEnd);
      if (tomorrowList.length > 0) result = tomorrowList;
    }

    // 2. Filtro por Categoría especial
    if (state.currentCategory === 'live') {
      // Solo en vivo
      result = result.filter(m => isMatchLive(m.timestamp));
    } else if (state.currentCategory === 'favorites') {
      // Solo favoritos del usuario
      result = result.filter(m => isFavorite(m.id));
    } else if (state.currentCategory !== 'all') {
      // Por deporte
      result = result.filter(m => m.categorySlug === state.currentCategory || m.rawCategory === state.currentCategory);
    }

    // 3. Filtro por Búsqueda
    if (state.searchQuery) {
      const q = state.searchQuery;
      result = result.filter(m => {
        return m.title.toLowerCase().includes(q) ||
          m.league.toLowerCase().includes(q) ||
          m.categoryName.toLowerCase().includes(q) ||
          m.team1.toLowerCase().includes(q) ||
          m.team2.toLowerCase().includes(q);
      });
    }

    // 4. Orden estricto según la API: lo que viene arriba en la API queda arriba en la página
    result.sort((a, b) => (a._apiOrder ?? 0) - (b._apiOrder ?? 0));

    state.filteredMatches = result;
    if (DOM.matchesCountBadge) {
      DOM.matchesCountBadge.textContent = `${result.length} Partidos Disponibles`;
    }

    renderMatches();
  }

  function formatMatchTime(timestamp) {
    const date = new Date(timestamp);
    let timeZone = state.timezoneMode === 'spain' ? 'Europe/Madrid' : undefined;

    try {
      const timeStr = date.toLocaleTimeString('es-ES', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
        timeZone: timeZone
      });
      const dateStr = date.toLocaleDateString('es-ES', {
        day: '2-digit',
        month: '2-digit',
        timeZone: timeZone
      });
      return { time: timeStr, date: dateStr };
    } catch (e) {
      const h = String(date.getHours()).padStart(2, '0');
      const m = String(date.getMinutes()).padStart(2, '0');
      return { time: `${h}:${m}`, date: '' };
    }
  }

  function isMatchLive(timestamp) {
    const now = Date.now();
    const diff = now - timestamp;
    return diff >= 0 && diff <= (2.5 * 60 * 60 * 1000);
  }

  // --- RENDERIZAR PARTIDOS (ESTILO PREMIUM CON FAVORITOS Y SHARE) ---
  function renderMatches() {
    if (!DOM.agendaList) return;

    if (state.filteredMatches.length === 0) {
      DOM.agendaList.innerHTML = '';
      if (DOM.agendaEmpty) DOM.agendaEmpty.style.display = 'block';
      return;
    }

    if (DOM.agendaEmpty) DOM.agendaEmpty.style.display = 'none';

    let html = '';
    state.filteredMatches.forEach((match, index) => {
      const timeData = formatMatchTime(match.timestamp);
      const isLive = isMatchLive(match.timestamp);
      const tzLabel = state.timezoneMode === 'spain' ? 'CET' : 'Local';
      const favClass = isFavorite(match.id) ? 'is-fav' : '';
      const streamUrl = `stream.html?id=${match.id}`;

      // Canales para este partido
      let channelPillsHtml = '';
      if (match.streams.length > 0) {
        match.streams.forEach((stream, sIdx) => {
          const channelName = CHANNEL_PRESETS[sIdx % CHANNEL_PRESETS.length] || `Canal ${sIdx + 1}`;
          channelPillsHtml += `
            <a href="stream.html?id=${match.id}&server=${sIdx + 1}" class="channel-stream-link" target="_blank" rel="noopener noreferrer">
              <span>▶</span> ${channelName} (Opción ${sIdx + 1})
              <span class="channel-badge-quality">1080p</span>
            </a>
          `;
        });
      } else {
        const ch1 = CHANNEL_PRESETS[index % CHANNEL_PRESETS.length];
        const ch2 = CHANNEL_PRESETS[(index + 3) % CHANNEL_PRESETS.length];
        channelPillsHtml = `
          <a href="stream.html?id=${match.id}&server=1" class="channel-stream-link" target="_blank">
            <span>▶</span> ${ch1} (Señal 1)
            <span class="channel-badge-quality">HD</span>
          </a>
          <a href="stream.html?id=${match.id}&server=2" class="channel-stream-link" target="_blank">
            <span>▶</span> ${ch2} (Señal 2)
            <span class="channel-badge-quality">720p</span>
          </a>
        `;
      }

      html += `
        <article class="tr-event-card ${favClass}" data-match-id="${match.id}">
          <div class="tr-event-main-bar tr-event-toggle" role="button" tabindex="0" aria-expanded="false" aria-controls="channels-${match.id}">
            
            <!-- Botón Favorito ⭐ -->
            <button type="button" class="btn-fav-star ${favClass}" data-match-id="${match.id}" title="Añadir a Favoritos" aria-label="Favorito">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
              </svg>
            </button>

            <!-- Hora y Estado -->
            <div class="tr-event-time-col">
              <span class="tr-event-time ${isLive ? 'is-live' : ''}">${isLive ? '● EN VIVO' : timeData.time}</span>
              <span class="tr-event-tz-label">${tzLabel} • ${timeData.date}</span>
            </div>

            <!-- Icono Deporte / Competición -->
            <div class="tr-event-icon-col">
              <div class="tr-competition-badge" title="${escapeHtml(match.league)}">
                ${match.leagueLogo ? `
                  <img src="${match.leagueLogo}" alt="${escapeHtml(match.league)}" loading="lazy" onerror="this.onerror=null;this.src='favicon.svg';">
                ` : `
                  <span>${match.categoryIcon}</span>
                `}
              </div>
            </div>

            <!-- Título y Liga -->
            <div class="tr-event-info-col">
              <span class="tr-league-name">${escapeHtml(match.league)}</span>
              <div class="tr-match-title">
                ${match.team2 ? `
                  <div class="tr-team-badge-row">
                    ${match.homeTeamLogo ? `<img src="${match.homeTeamLogo}" class="tr-club-logo" alt="${escapeHtml(match.team1)}" loading="lazy" onerror="this.style.display='none'">` : ''}
                    <span class="team-t1">${escapeHtml(match.team1)}</span>
                  </div>
                  <span class="vs-separator">VS</span>
                  <div class="tr-team-badge-row">
                    ${match.awayTeamLogo ? `<img src="${match.awayTeamLogo}" class="tr-club-logo" alt="${escapeHtml(match.team2)}" loading="lazy" onerror="this.style.display='none'">` : ''}
                    <span class="team-t2">${escapeHtml(match.team2)}</span>
                  </div>
                ` : `
                  <span>${escapeHtml(match.title)}</span>
                `}
              </div>
            </div>

            <!-- Botones de Acción -->
            <div class="tr-event-actions-col">
              <button type="button" class="btn-open-channels" title="Ver opciones de canales">
                Canales <span class="chevron-icon">▼</span>
              </button>
              <a href="${streamUrl}" class="btn-direct-stream" target="_blank" onclick="event.stopPropagation()">
                Ver en Vivo
              </a>
            </div>
          </div>

          <!-- Bandeja desplegable de canales -->
          <div class="tr-channels-tray" id="channels-${match.id}">
            <div class="channels-tray-header">
              <span>Canales y Enlaces Disponibles:</span>
              <span>Emisión en Directo HD</span>
            </div>
            <div class="channels-pills-grid">
              ${channelPillsHtml}
            </div>
          </div>
        </article>
      `;
    });

    DOM.agendaList.innerHTML = html;
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function showErrorState() {
    if (DOM.agendaList) {
      DOM.agendaList.innerHTML = `
        <div class="agenda-empty-state">
          <p style="color: #ef4444; font-weight: 700; margin-bottom: 8px;">No se pudo conectar a la agenda en tiempo real.</p>
          <p style="color: #9ca3af; font-size: 0.88rem;">Intenta recargar la página o revisa tu conexión a internet.</p>
        </div>
      `;
    }
  }

  // --- LIMPIEZA DE CACHÉ Y DESACTIVACIÓN DE SERVICE WORKER ---
  function setupPWA() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then((registrations) => {
        for (let registration of registrations) {
          registration.unregister();
        }
      });
    }
    if ('caches' in window) {
      caches.keys().then((names) => {
        for (let name of names) {
          caches.delete(name);
        }
      });
    }
  }

})();
