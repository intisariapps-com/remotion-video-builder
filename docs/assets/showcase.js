(() => {
  'use strict';

  const state = {
    modes: [],
    meta: {},
    videos: new Map(),
    isSyncPlaying: false,
    activeAudioId: 'illustrated',
    duration: 52.6,
    modalMode: null,
  };

  const els = {
    grid: document.getElementById('modes-grid'),
    tbody: document.getElementById('compare-tbody'),
    syncPlayBtn: document.getElementById('sync-play-btn'),
    syncPlayLabel: document.getElementById('sync-play-label'),
    syncResetBtn: document.getElementById('sync-reset-btn'),
    scrubber: document.getElementById('sync-scrubber'),
    timecode: document.getElementById('sync-timecode'),
    audioSelect: document.getElementById('audio-source-select'),
    filters: document.querySelectorAll('.filter-chip'),
    heroOrderBtn: document.getElementById('hero-order-btn'),
    mainOrderBtn: document.getElementById('main-order-btn'),
    modal: document.getElementById('theater-modal'),
    modalBadge: document.getElementById('modal-badge'),
    modalTitle: document.getElementById('modal-title'),
    modalDesc: document.getElementById('modal-desc'),
    modalTags: document.getElementById('modal-tags'),
    modalVideo: document.getElementById('modal-video'),
    modalOrderBtn: document.getElementById('modal-order-btn'),
    modalDownload: document.getElementById('modal-download-link'),
    modalCloseBtn: document.getElementById('modal-close-btn'),
    toast: document.getElementById('toast'),
  };

  let toastTimer = null;

  function showToast(message) {
    if (!els.toast) return;
    els.toast.textContent = message;
    els.toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove('is-visible'), 2400);
  }

  function formatTime(sec) {
    const safe = Number.isFinite(sec) && sec >= 0 ? sec : 0;
    const mins = Math.floor(safe / 60);
    const rem = safe - mins * 60;
    return `${String(mins).padStart(2, '0')}:${rem.toFixed(1).padStart(4, '0')}`;
  }

  function updateAudioBadges() {
    state.videos.forEach((video, id) => {
      const shouldUnmute = state.activeAudioId === id;
      video.muted = !shouldUnmute;
      const badge = document.querySelector(`[data-audio-badge="${id}"]`);
      if (badge) {
        badge.textContent = shouldUnmute ? 'AUDIO ON' : 'MUTED';
        badge.classList.toggle('is-live', shouldUnmute);
      }
    });
  }

  function applyOrderLinks(orderUrl) {
    const isExternal = /^https?:\/\//i.test(orderUrl || '');
    [els.heroOrderBtn, els.mainOrderBtn, els.modalOrderBtn].forEach((link) => {
      if (!link) return;
      link.href = orderUrl || '#order';
      if (isExternal) {
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      }
    });
  }

  function attachVideoFallback(video, mode) {
    let triedFallback = false;
    video.addEventListener('error', () => {
      if (triedFallback) return;
      triedFallback = true;
      video.src = mode.release_url;
      video.load();
    });
  }

  function createModeCard(mode) {
    const article = document.createElement('article');
    article.className = 'mode-card';
    article.id = mode.anchor;
    article.dataset.modeId = mode.id;
    article.style.setProperty('--card-accent', mode.accent);

    article.innerHTML = `
      <div class="card-head">
        <span class="mode-pill">
          <span class="mode-dot" aria-hidden="true"></span>
          0${mode.order} · ${mode.id.toUpperCase()}
        </span>
        <span class="audio-badge" data-audio-badge="${mode.id}">MUTED</span>
      </div>
      <div class="phone-stage">
        <div class="phone-bezel">
          <video
            playsinline
            controls
            preload="metadata"
            poster="${mode.poster_path}"
            src="${mode.web_video_path}"
            aria-label="Pratinjau video ${mode.name}"
          ></video>
        </div>
      </div>
      <div class="card-body">
        <h3 class="card-title">${mode.name}</h3>
        <p class="card-tagline">${mode.tagline}</p>
        <p class="card-desc">${mode.description}</p>
        <ul class="tag-list">
          ${mode.tags.map((t) => `<li>${t}</li>`).join('')}
        </ul>
        <div class="card-actions">
          <button class="btn btn-copy" type="button" data-theater-id="${mode.id}">
            Perbesar Pratinjau
          </button>
          <button class="btn btn-icon" type="button" data-share-id="${mode.id}" title="Salin link demo mode ini">
            Link
          </button>
        </div>
        <div class="card-sub-actions">
          <a class="text-link" href="#${mode.anchor}">#${mode.anchor}</a>
          <a class="text-link" href="${mode.release_url}" target="_blank" rel="noopener noreferrer">
            Sampel 1080p ↗
          </a>
        </div>
      </div>
    `;

    const video = article.querySelector('video');
    attachVideoFallback(video, mode);
    state.videos.set(mode.id, video);

    video.addEventListener('play', () => {
      if (!state.isSyncPlaying) {
        state.activeAudioId = mode.id;
        els.audioSelect.value = mode.id;
        updateAudioBadges();
      }
    });

    video.addEventListener('timeupdate', () => {
      if (state.isSyncPlaying && mode.id === getMasterVideoId()) {
        els.scrubber.value = String(video.currentTime);
        els.timecode.textContent = `${formatTime(video.currentTime)} / ${formatTime(state.duration)}`;
      }
    });

    article.querySelector(`[data-theater-id="${mode.id}"]`).addEventListener('click', () => {
      openTheaterModal(mode);
    });

    article.querySelector(`[data-share-id="${mode.id}"]`).addEventListener('click', () => {
      const shareUrl = `${window.location.origin}${window.location.pathname}#${mode.anchor}`;
      navigator.clipboard
        .writeText(shareUrl)
        .then(() => showToast(`Link demo "${mode.name}" disalin`))
        .catch(() => showToast(`Link: #${mode.anchor}`));
    });

    return article;
  }

  function renderCompareTable(modes) {
    els.tbody.innerHTML = modes
      .map(
        (m) => `
      <tr>
        <td><strong>${m.order}. ${m.name}</strong></td>
        <td>${m.asset_needs}</td>
        <td>${m.render_speed}</td>
        <td>${m.best_for}</td>
      </tr>
    `
      )
      .join('');
  }

  function getMasterVideoId() {
    if (state.videos.has(state.activeAudioId)) return state.activeAudioId;
    return state.modes[0]?.id || 'illustrated';
  }

  function setSyncPlayingUI(playing) {
    state.isSyncPlaying = playing;
    els.syncPlayBtn.classList.toggle('is-playing', playing);
    els.syncPlayBtn.setAttribute('aria-pressed', String(playing));
    els.syncPlayLabel.textContent = playing ? 'Jeda Semua Mode' : 'Putar 3 Mode Serentak';
    const icon = els.syncPlayBtn.querySelector('.play-icon');
    if (icon) icon.textContent = playing ? '❚❚' : '▶';
  }

  async function toggleSyncPlay() {
    if (state.isSyncPlaying) {
      state.videos.forEach((v) => v.pause());
      setSyncPlayingUI(false);
      return;
    }

    const targetTime = parseFloat(els.scrubber.value) || 0;
    updateAudioBadges();
    setSyncPlayingUI(true);

    const playPromises = [];
    state.videos.forEach((video, id) => {
      const card = document.querySelector(`[data-mode-id="${id}"]`);
      if (card && card.classList.contains('is-hidden')) {
        video.pause();
        return;
      }
      if (Math.abs(video.currentTime - targetTime) > 0.25) {
        video.currentTime = targetTime;
      }
      playPromises.push(video.play().catch(() => null));
    });
    await Promise.all(playPromises);
  }

  function applyFilter(filterKey) {
    state.modes.forEach((mode) => {
      const card = document.querySelector(`[data-mode-id="${mode.id}"]`);
      if (!card) return;
      let visible = true;
      if (filterKey === 'svg') visible = mode.capabilities.has_svg_rig;
      else if (filterKey === 'illustrated') visible = mode.capabilities.has_illustration;
      else if (filterKey === 'code') visible = mode.capabilities.is_pure_code;

      card.classList.toggle('is-hidden', !visible);
      if (!visible) state.videos.get(mode.id)?.pause();
    });
  }

  function highlightFromHash() {
    const hash = window.location.hash.replace('#', '');
    document.querySelectorAll('.mode-card').forEach((card) => {
      card.classList.toggle('is-highlighted', Boolean(hash && card.id === hash));
    });
  }

  function openTheaterModal(mode) {
    state.videos.forEach((v) => v.pause());
    setSyncPlayingUI(false);
    state.modalMode = mode;

    els.modalBadge.textContent = `MODE 0${mode.order} · ${mode.resolution} · ${mode.fps} FPS`;
    els.modalTitle.textContent = mode.name;
    els.modalDesc.textContent = `${mode.description} Cocok untuk: ${mode.best_for}.`;
    els.modalTags.innerHTML = mode.tags.map((t) => `<li>${t}</li>`).join('');
    els.modalDownload.href = mode.release_url;

    els.modalVideo.poster = mode.poster_path;
    els.modalVideo.src = mode.web_video_path;
    attachVideoFallback(els.modalVideo, mode);
    els.modal.classList.add('is-open');
    els.modal.setAttribute('aria-hidden', 'false');
    els.modalVideo.play().catch(() => null);
  }

  function closeTheaterModal() {
    els.modalVideo.pause();
    els.modal.classList.remove('is-open');
    els.modal.setAttribute('aria-hidden', 'true');
  }

  function bindGlobalEvents() {
    els.syncPlayBtn.addEventListener('click', toggleSyncPlay);

    els.syncResetBtn.addEventListener('click', () => {
      els.scrubber.value = '0';
      els.timecode.textContent = `00:00.0 / ${formatTime(state.duration)}`;
      state.videos.forEach((v) => {
        v.currentTime = 0;
      });
    });

    els.scrubber.addEventListener('input', () => {
      const t = parseFloat(els.scrubber.value) || 0;
      els.timecode.textContent = `${formatTime(t)} / ${formatTime(state.duration)}`;
      state.videos.forEach((v) => {
        v.currentTime = t;
      });
    });

    els.audioSelect.addEventListener('change', () => {
      state.activeAudioId = els.audioSelect.value;
      updateAudioBadges();
    });

    els.filters.forEach((btn) => {
      btn.addEventListener('click', () => {
        els.filters.forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        applyFilter(btn.dataset.filter || 'all');
      });
    });

    els.modalCloseBtn.addEventListener('click', closeTheaterModal);
    els.modalOrderBtn.addEventListener('click', closeTheaterModal);
    els.modal.addEventListener('click', (ev) => {
      if (ev.target && ev.target.dataset.closeModal === 'true') closeTheaterModal();
    });
    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && els.modal.classList.contains('is-open')) closeTheaterModal();
    });
    window.addEventListener('hashchange', highlightFromHash);
  }

  async function init() {
    try {
      const res = await fetch('data/modes.json');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const payload = await res.json();
      state.meta = payload.meta || {};
      state.modes = payload.modes || [];
      state.duration = state.meta.duration_seconds || 52.6;
      els.scrubber.max = String(state.duration);
      els.timecode.textContent = `00:00.0 / ${formatTime(state.duration)}`;
      applyOrderLinks(state.meta.order_url);

      els.grid.innerHTML = '';
      state.modes.forEach((mode) => els.grid.appendChild(createModeCard(mode)));
      renderCompareTable(state.modes);
      updateAudioBadges();
      bindGlobalEvents();
      highlightFromHash();
    } catch (err) {
      els.grid.innerHTML = `<div class="loading-state">Gagal memuat data showcase (${err.message}).</div>`;
    }
  }

  init();
})();
