/**
 * TARJETA ROJA / ROJA DIRECTA - STREAM CONTROLLER PREMIUM
 * Con soporte para compartir en redes sociales (WhatsApp, Telegram),
 * Toggle de Chat móvil, Mini-Player flotante y Servidores HD.
 */

(function () {
  'use strict';

  const PRIMARY_API_URL = 'https://adstrim.quest/api/matches';
  const FALLBACK_LOCAL_URL = 'temp_api.json';
  const CORS_PROXY_URL = 'https://api.allorigins.win/raw?url=' + encodeURIComponent(PRIMARY_API_URL);

  let currentMatch = null;
  let allMatches = [];
  let currentServerIndex = 0;

  // Elementos DOM
  const DOM = {
    pageTitle: document.getElementById('streamPageTitle'),
    metaTitle: document.getElementById('streamMetaTitle'),
    metaDesc: document.getElementById('streamMetaDesc'),
    statusBadge: document.getElementById('streamStatusBadge'),
    leagueTitle: document.getElementById('streamLeagueTitle'),
    timeInfo: document.getElementById('streamTimeInfo'),
    team1Name: document.getElementById('team1NameTitle'),
    team2Name: document.getElementById('team2NameTitle'),
    team1Fallback: document.getElementById('team1Fallback'),
    team2Fallback: document.getElementById('team2Fallback'),
    team1LogoWrap: document.getElementById('team1LogoWrap'),
    team2LogoWrap: document.getElementById('team2LogoWrap'),
    liveStreamIframe: document.getElementById('liveStreamIframe'),
    streamPlayerLoader: document.getElementById('streamPlayerLoader'),
    videoContainer: document.getElementById('videoContainer'),
    server1Btn: document.getElementById('server1Btn'),
    server2Btn: document.getElementById('server2Btn'),
    server3Btn: document.getElementById('server3Btn'),
    reloadVideoBtn: document.getElementById('reloadVideoBtn'),
    theaterModeBtn: document.getElementById('theaterModeBtn'),
    fullscreenVideoBtn: document.getElementById('fullscreenVideoBtn'),
    tvGuidePills: document.getElementById('streamTvGuidePills'),
    shareStreamBtn: document.getElementById('shareStreamBtn'),
    shareWhatsAppBtn: document.getElementById('shareWhatsAppBtn'),
    shareTelegramBtn: document.getElementById('shareTelegramBtn'),
    shareCopyBtn: document.getElementById('shareCopyBtn'),
    streamShareBottomBtn: document.getElementById('streamShareBottomBtn'),
    streamChatBox: document.getElementById('streamChatBox'),
    toggleChatBtn: document.getElementById('toggleChatBtn'),
    chatMessages: document.getElementById('chatMessages'),
    chatInputForm: document.getElementById('chatInputForm'),
    chatMessageInput: document.getElementById('chatMessageInput'),
    liveViewerCount: document.getElementById('liveViewerCount'),
    toastNotice: document.getElementById('toastNotice'),
    toastNoticeText: document.getElementById('toastNoticeText')
  };

  document.addEventListener('DOMContentLoaded', init);

  async function init() {
    setupEventListeners();
    setupSpanishChat();
    setupFloatingMiniPlayer();
    await loadMatchData();
  }

  // Fetch with timeout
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

  // Carga de datos del partido
  async function loadMatchData() {
    if (DOM.streamPlayerLoader) DOM.streamPlayerLoader.classList.remove('hidden');

    const urlParams = new URLSearchParams(window.location.search);
    const targetId = urlParams.get('id');
    const targetServer = urlParams.get('server') || '1';

    let rawData = null;

    try {
      const res = await fetchWithTimeout(PRIMARY_API_URL, 2800);
      if (res.ok) rawData = await res.json();
    } catch (e) {
      console.warn('Direct fetch failed, trying proxy/fallback:', e.message);
    }

    if (!rawData) {
      try {
        const proxyRes = await fetchWithTimeout(CORS_PROXY_URL, 3200);
        if (proxyRes.ok) {
          const text = await proxyRes.text();
          rawData = JSON.parse(text);
        }
      } catch (e) {
        console.warn('Proxy fetch failed:', e.message);
      }
    }

    if (!rawData) {
      try {
        const localRes = await fetch(FALLBACK_LOCAL_URL);
        if (localRes.ok) rawData = await localRes.json();
      } catch (e) {
        console.error('All fetch strategies failed:', e);
      }
    }

    if (rawData) {
      if (Array.isArray(rawData)) {
        allMatches = rawData;
      } else if (Array.isArray(rawData.matches)) {
        allMatches = rawData.matches;
      } else if (Array.isArray(rawData.days)) {
        rawData.days.forEach(d => {
          if (Array.isArray(d.items)) allMatches = allMatches.concat(d.items);
        });
      }

      if (targetId) {
        currentMatch = allMatches.find(m => String(m.id) === String(targetId));
      }

      if (!currentMatch && allMatches.length > 0) {
        currentMatch = allMatches[0];
      }
    }

    if (currentMatch) {
      renderMatchDetails(currentMatch, targetServer);
    } else {
      renderFallbackMatch();
    }
  }

  // Renderizar detalles
  function renderMatchDetails(match, preferredServer) {
    let team1 = match.homeTeam || '';
    let team2 = match.awayTeam || '';
    const title = match.title || '';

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
    } else if (!team1) {
      team1 = title || 'Equipo Local';
      team2 = 'Equipo Visitante';
    }

    const league = (match.leagueName || match.league || 'FÚTBOL EN VIVO').toUpperCase();

    // Títulos SEO
    const pageTitle = `${team1} vs ${team2} en Vivo HD | Tarjeta Roja TV Online`;
    document.title = pageTitle;
    if (DOM.pageTitle) DOM.pageTitle.textContent = pageTitle;
    if (DOM.metaTitle) DOM.metaTitle.setAttribute('content', pageTitle);
    if (DOM.metaDesc) {
      DOM.metaDesc.setAttribute('content', `Ver gratis ${team1} vs ${team2} en directo por Tarjeta Roja TV Online. Transmisión en alta definición para ${league}.`);
    }

    // Cabecera del Partido
    if (DOM.team1Name) DOM.team1Name.textContent = team1;
    if (DOM.team2Name) DOM.team2Name.textContent = team2 || 'Partido';

    // Logos
    if (match.homeTeamLogo && DOM.team1LogoWrap) {
      DOM.team1LogoWrap.innerHTML = `<img src="${match.homeTeamLogo}" alt="${escapeHtml(team1)}" style="width:100%;height:100%;object-fit:contain;" onerror="this.onerror=null;this.parentElement.textContent='${escapeHtml(team1.substring(0, 2).toUpperCase())}'">`;
    } else if (DOM.team1Fallback) {
      DOM.team1Fallback.textContent = team1.substring(0, 2).toUpperCase();
    }

    if (match.awayTeamLogo && DOM.team2LogoWrap) {
      DOM.team2LogoWrap.innerHTML = `<img src="${match.awayTeamLogo}" alt="${escapeHtml(team2)}" style="width:100%;height:100%;object-fit:contain;" onerror="this.onerror=null;this.parentElement.textContent='${escapeHtml(team2.substring(0, 2).toUpperCase())}'">`;
    } else if (DOM.team2Fallback) {
      DOM.team2Fallback.textContent = team2 ? team2.substring(0, 2).toUpperCase() : 'VS';
    }

    if (DOM.leagueTitle) {
      DOM.leagueTitle.textContent = `FÚTBOL • ${league}`;
    }

    if (DOM.timeInfo) {
      if (match.date && match.time) {
        DOM.timeInfo.textContent = `Hoy • ${match.time} (Hora de España)`;
      } else if (match.ts_et) {
        const d = new Date(match.ts_et * 1000);
        const timeStr = d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
        DOM.timeInfo.textContent = `Hoy • ${timeStr} (Hora Local)`;
      }
    }

    loadStreamVideo(match, preferredServer);
    renderTvGuidePills(match);
  }

  // Cargar iframe
  function loadStreamVideo(match, preferredServer) {
    if (DOM.streamPlayerLoader) DOM.streamPlayerLoader.classList.remove('hidden');

    let streamUrl = '';

    if (match.iframe1) {
      if (preferredServer === '2' && match.iframe2) {
        streamUrl = match.iframe2;
      } else if (preferredServer === '3' && match.iframe3) {
        streamUrl = match.iframe3;
      } else {
        streamUrl = match.iframe1;
      }
    }

    if (!streamUrl && Array.isArray(match.streams) && match.streams.length > 0) {
      const idx = (parseInt(preferredServer, 10) - 1) % match.streams.length;
      const s = match.streams[Math.max(0, idx)];
      if (s && s.link) streamUrl = s.link;
    }

    if (!streamUrl) {
      streamUrl = 'https://flyembed.cfd/embed/1.php';
    }

    if (DOM.liveStreamIframe) {
      DOM.liveStreamIframe.src = streamUrl;

      DOM.liveStreamIframe.onload = function () {
        setTimeout(() => {
          if (DOM.streamPlayerLoader) DOM.streamPlayerLoader.classList.add('hidden');
        }, 500);
      };

      setTimeout(() => {
        if (DOM.streamPlayerLoader) DOM.streamPlayerLoader.classList.add('hidden');
      }, 3000);
    }
  }

  function renderTvGuidePills(match) {
    if (!DOM.tvGuidePills) return;

    let html = '';
    const defaultChannels = ['Señal Oficial 1 (1080p)', 'Movistar Plus+ LaLiga', 'DAZN 1', 'ESPN Deportes', 'TUDN HD'];
    defaultChannels.forEach(ch => {
      html += `<span class="tv-channel-tag">${ch}</span>`;
    });

    DOM.tvGuidePills.innerHTML = html;
  }

  function renderFallbackMatch() {
    renderMatchDetails({
      id: '401882838',
      homeTeam: 'Valencia',
      awayTeam: 'Athletic Club',
      homeTeamLogo: 'https://a.espncdn.com/i/teamlogos/soccer/500/94.png',
      awayTeamLogo: 'https://a.espncdn.com/i/teamlogos/soccer/500/93.png',
      leagueName: 'LaLiga',
      date: '2026-10-17',
      time: '19:00',
      iframe1: 'https://flyembed.cfd/embed/1.php'
    }, '1');
  }

  // Configuración de listeners
  function setupEventListeners() {
    // Servidores
    const serverButtons = [DOM.server1Btn, DOM.server2Btn, DOM.server3Btn];
    serverButtons.forEach((btn, idx) => {
      if (btn) {
        btn.addEventListener('click', () => {
          serverButtons.forEach(b => b && b.classList.remove('active'));
          btn.classList.add('active');
          currentServerIndex = idx;
          if (currentMatch) {
            loadStreamVideo(currentMatch, String(idx + 1));
          }
          showToast(`Conectando con Servidor ${idx + 1}...`);
        });
      }
    });

    // Recargar vídeo
    if (DOM.reloadVideoBtn) {
      DOM.reloadVideoBtn.addEventListener('click', () => {
        if (DOM.liveStreamIframe) {
          if (DOM.streamPlayerLoader) DOM.streamPlayerLoader.classList.remove('hidden');
          const currentSrc = DOM.liveStreamIframe.src;
          DOM.liveStreamIframe.src = 'about:blank';
          setTimeout(() => {
            DOM.liveStreamIframe.src = currentSrc;
          }, 200);
          showToast('Recargando señal del partido...');
        }
      });
    }

    // Modo Teatro
    if (DOM.theaterModeBtn) {
      DOM.theaterModeBtn.addEventListener('click', () => {
        document.body.classList.toggle('theater-active');
        const isActive = document.body.classList.contains('theater-active');
        showToast(isActive ? 'Modo Cine Activado' : 'Modo Normal Activado');
      });
    }

    // Pantalla Completa
    if (DOM.fullscreenVideoBtn) {
      DOM.fullscreenVideoBtn.addEventListener('click', () => {
        if (DOM.videoContainer) {
          if (!document.fullscreenElement) {
            DOM.videoContainer.requestFullscreen().catch(err => {
              console.warn('Error al activar pantalla completa:', err);
            });
          } else {
            document.exitFullscreen();
          }
        }
      });
    }

    // Toggle de Chat Móvil
    if (DOM.toggleChatBtn && DOM.streamChatBox) {
      DOM.toggleChatBtn.addEventListener('click', () => {
        const isCollapsed = DOM.streamChatBox.classList.toggle('chat-collapsed');
        DOM.toggleChatBtn.textContent = isCollapsed ? 'Mostrar' : 'Ocultar';
        showToast(isCollapsed ? 'Chat ocultado' : 'Chat visible');
      });
    }

    // Botones de Compartir
    setupShareButtons();

    // Formulario de Chat
    if (DOM.chatInputForm && DOM.chatMessageInput) {
      DOM.chatInputForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = DOM.chatMessageInput.value.trim();
        if (!text) return;

        appendChatMessage('Tú (Aficionado)', text, true);
        DOM.chatMessageInput.value = '';
      });
    }
  }

  function setupShareButtons() {
    const currentUrl = window.location.href;
    const matchName = currentMatch ? `${currentMatch.homeTeam || currentMatch.title} vs ${currentMatch.awayTeam || ''}` : 'el partido';
    const shareText = `¡Mira ${matchName} en vivo HD por Tarjeta Roja TV! ⚽🔥`;

    // WhatsApp
    if (DOM.shareWhatsAppBtn) {
      DOM.shareWhatsAppBtn.addEventListener('click', () => {
        const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(shareText + ' ' + currentUrl)}`;
        window.open(waUrl, '_blank');
      });
    }

    // Telegram
    if (DOM.shareTelegramBtn) {
      DOM.shareTelegramBtn.addEventListener('click', () => {
        const tgUrl = `https://t.me/share/url?url=${encodeURIComponent(currentUrl)}&text=${encodeURIComponent(shareText)}`;
        window.open(tgUrl, '_blank');
      });
    }

    // Copiar enlace (varios botones)
    const copyBtns = [DOM.shareStreamBtn, DOM.shareCopyBtn, DOM.streamShareBottomBtn];
    copyBtns.forEach(btn => {
      if (btn) {
        btn.addEventListener('click', () => {
          if (navigator.clipboard) {
            navigator.clipboard.writeText(currentUrl).then(() => {
              showToast('¡Enlace del partido copiado al portapapeles!');
            }).catch(() => {
              showToast('Copia el enlace desde la barra del navegador.');
            });
          } else {
            showToast('Copia el enlace desde la barra del navegador.');
          }
        });
      }
    });
  }

  // Mini reproductor flotante en scroll
  function setupFloatingMiniPlayer() {
    if (!DOM.videoContainer) return;

    window.addEventListener('scroll', () => {
      const rect = DOM.videoContainer.getBoundingClientRect();
      // Si el video sale de la pantalla por arriba
      if (rect.bottom < 0 && window.innerWidth < 900) {
        DOM.videoContainer.classList.add('is-floating-mini');
      } else {
        DOM.videoContainer.classList.remove('is-floating-mini');
      }
    }, { passive: true });
  }

  // Chat en español
  function setupSpanishChat() {
    if (!DOM.chatMessages) return;

    const initialMessages = [
      { user: 'Carlos_Madrid', text: '¡Buenas a todos! ¿Cómo ven el once titular hoy?' },
      { user: 'Seba_Arg', text: 'Partidazo imperdible. Qué golazo metieron antes.' },
      { user: 'Xavi_BCN', text: 'El servidor 1 en 1080p va finísimo sin lag' },
      { user: 'Puma_CDMX', text: 'Saludos desde México, vamos con todo ⚽🔥' },
      { user: 'Nico_Col', text: 'Tarjeta roja clarísima la de hace rato, entró con todo' }
    ];

    initialMessages.forEach(msg => appendChatMessage(msg.user, msg.text, false));

    const randomPhrases = [
      '¡Qué paradón del portero!',
      'Uff casi entra al ángulo 😱',
      'El árbitro no cobra nada hoy jajaja',
      'Vayan al Servidor 1 si tienen cortes, va fluido',
      '¡GOOOOOOOOOLAZOOOOOO!',
      'Esto termina en remontada histórica',
      'Qué calidad de pase en profundidad',
      '¡Vamos equipo de mi vida!'
    ];

    const randomUsers = ['Mateo_UY', 'Javier_SV', 'Lucas_Sevilla', 'Diego_10', 'Fran_Vigo', 'Alex_Betis'];

    setInterval(() => {
      const u = randomUsers[Math.floor(Math.random() * randomUsers.length)];
      const t = randomPhrases[Math.floor(Math.random() * randomPhrases.length)];
      appendChatMessage(u, t, false);
    }, 9000);
  }

  function appendChatMessage(userName, messageText, isOwn) {
    if (!DOM.chatMessages) return;

    const row = document.createElement('div');
    row.className = 'chat-msg-row';
    if (isOwn) {
      row.style.borderLeftColor = '#ffff55';
    }

    row.innerHTML = `
      <span class="chat-user-title">${escapeHtml(userName)}:</span>
      <span class="chat-msg-text">${escapeHtml(messageText)}</span>
    `;

    DOM.chatMessages.appendChild(row);
    DOM.chatMessages.scrollTop = DOM.chatMessages.scrollHeight;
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

  function showToast(message) {
    const toast = DOM.toastNotice;
    if (!toast) return;
    const txt = DOM.toastNoticeText || toast.querySelector('span') || toast;
    txt.textContent = message;
    toast.classList.add('visible');
    setTimeout(() => {
      toast.classList.remove('visible');
    }, 2800);
  }

})();