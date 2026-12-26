/* ==========================================================================
   Application Controller — Bilingual UI, Filtering, Gallery & Admin CMS
   ========================================================================== */

(function () {
  const ADMIN_PIN = '0224';
  const LANG_KEY = 'adiguna_portfolio_lang';
  const ADMIN_SESSION_KEY = 'adiguna_portfolio_admin';

  const state = {
    lang: localStorage.getItem(LANG_KEY) || 'id',
    isAdmin: sessionStorage.getItem(ADMIN_SESSION_KEY) === '1',
    items: [],
    activeCategory: 'all',
    searchQuery: '',
    detailItem: null,
    detailPhotoIndex: 0,
    editorImages: [],
    editorCoverIndex: 0,
    editorFormLang: 'id'
  };

  function t(key) {
    const dict = window.PORTFOLIO_I18N[state.lang] || window.PORTFOLIO_I18N.id;
    return dict[key] ?? window.PORTFOLIO_I18N.id[key] ?? key;
  }

  function photoLabel(count) {
    if (state.lang === 'en') return `${count} ${count === 1 ? 'photo' : 'photos'}`;
    return `${count} ${t('photosSuffix')}`;
  }

  function localized(field) {
    if (!field) return '';
    if (typeof field === 'string') return field;
    return field[state.lang] || field.id || field.en || '';
  }

  function catLabel(catKey) {
    const map = {
      otomasi: 'catOtomasi',
      iot: 'catIot',
      instrumentasi: 'catInstrumentasi',
      web: 'catWeb'
    };
    return t(map[catKey] || 'catAll');
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function safeExternalUrl(url) {
    const trimmed = String(url || '').trim();
    return /^https?:\/\//i.test(trimmed) ? trimmed : '';
  }

  function toast(msg) {
    const container = document.getElementById('toast-container');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      el.style.transition = 'all 0.2s ease';
      setTimeout(() => el.remove(), 220);
    }, 2800);
  }

  /* ---------- Static I18N ---------- */
  function applyI18n() {
    document.documentElement.lang = state.lang;
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key) el.textContent = t(key);
    });
    const searchInput = document.getElementById('search-input');
    if (searchInput) searchInput.placeholder = t('searchPlaceholder');

    const pinInput = document.getElementById('login-pin-input');
    if (pinInput) pinInput.placeholder = t('loginPassPlaceholder');

    document.getElementById('lang-id').classList.toggle('active', state.lang === 'id');
    document.getElementById('lang-en').classList.toggle('active', state.lang === 'en');

    updateAdminChrome();
    renderSkills();
    renderFilters();
    renderProjects();
    renderActivities();
  }

  function updateAdminChrome() {
    const toggleBtn = document.getElementById('admin-toggle-btn');
    const toggleLabel = document.getElementById('admin-toggle-label');
    const banner = document.getElementById('admin-banner');
    const addProjectBtn = document.getElementById('add-project-btn');
    const addActivityBtn = document.getElementById('add-activity-btn');
    const resetBtn = document.getElementById('reset-demo-btn');

    if (state.isAdmin) {
      toggleBtn.classList.remove('btn-secondary');
      toggleBtn.classList.add('btn-admin-active');
      toggleLabel.textContent = t('adminActiveBtn');
      banner.hidden = false;
      addProjectBtn.hidden = false;
      addActivityBtn.hidden = false;
      resetBtn.hidden = false;
    } else {
      toggleBtn.classList.add('btn-secondary');
      toggleBtn.classList.remove('btn-admin-active');
      toggleLabel.textContent = t('adminBtn');
      banner.hidden = true;
      addProjectBtn.hidden = true;
      addActivityBtn.hidden = true;
      resetBtn.hidden = true;
    }
  }

  /* ---------- Render Skills (Competencies Specification Ledger) ---------- */
  function renderSkills() {
    const wrap = document.getElementById('skills-stack');
    wrap.innerHTML = (window.PORTFOLIO_SKILLS || [])
      .map(
        (s) => `
        <article class="skill-ledger-row">
          <div class="skill-index">${esc(s.index)}</div>
          <div class="skill-ledger-content">
            <h3 class="skill-ledger-title">${esc(t(s.titleKey))}</h3>
            <div class="skill-spec-list">
              ${s.tags
                .map((tag) => `<span class="skill-spec-item">${esc(tag)}</span>`)
                .join('<span class="skill-spec-sep" aria-hidden="true">/</span>')}
            </div>
          </div>
        </article>`
      )
      .join('');
  }

  /* ---------- Render Filters ---------- */
  function renderFilters() {
    const wrap = document.getElementById('filter-pills');
    wrap.innerHTML = (window.PORTFOLIO_CATEGORIES || [])
      .map(
        (c) => `
        <button
          type="button"
          class="filter-pill ${state.activeCategory === c.key ? 'active' : ''}"
          data-cat="${esc(c.key)}"
          role="tab"
          aria-selected="${state.activeCategory === c.key ? 'true' : 'false'}"
        >${esc(t(c.labelKey))}</button>`
      )
      .join('');
    wrap.querySelectorAll('.filter-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeCategory = btn.getAttribute('data-cat');
        renderFilters();
        renderProjects();
      });
    });
  }

  function coverImage(item) {
    if (!item.images || item.images.length === 0) return null;
    const idx = Math.min(Math.max(0, item.coverIndex || 0), item.images.length - 1);
    return item.images[idx];
  }

  function matchesFilter(item) {
    if (!state.isAdmin && item.status === 'draft') return false;
    if (state.activeCategory !== 'all' && item.category !== state.activeCategory) return false;
    const q = state.searchQuery.trim().toLowerCase();
    if (!q) return true;
    const haystack = [
      localized(item.title),
      localized(item.summary),
      localized(item.description),
      item.role || '',
      (item.tags || []).join(' ')
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  }

  /* ---------- Render Projects Grid (Asymmetric Monograph) ---------- */
  function renderProjects() {
    const grid = document.getElementById('projects-grid');
    const projects = state.items.filter((i) => i.type === 'project' && matchesFilter(i));

    if (projects.length === 0) {
      grid.innerHTML = `
        <div class="empty-state">
          <strong>${esc(t('emptyTitle'))}</strong>
          <p>${esc(t('emptyDesc'))}</p>
        </div>`;
      return;
    }

    const isUnfiltered = state.activeCategory === 'all' && !state.searchQuery.trim();

    grid.innerHTML = projects
      .map((item, idx) => {
        const cover = coverImage(item);
        const photoCount = (item.images || []).length;
        const title = localized(item.title);
        const summary = localized(item.summary);
        const isFlagship = isUnfiltered && idx === 0;
        const flagshipSpecs =
          isFlagship && item.specs && item.specs.length > 0
            ? `<dl class="flagship-specs">
                ${item.specs
                  .slice(0, 3)
                  .map((s) => `<div class="flagship-spec-row"><dt>${esc(s.label)}</dt><dd>${esc(s.value)}</dd></div>`)
                  .join('')}
              </dl>`
            : '';
        return `
        <article class="card ${isFlagship ? 'card--flagship' : ''}" data-item-id="${esc(item.id)}">
          <div class="card-media" data-open-detail="${esc(item.id)}">
            ${
              cover
                ? `<img src="${esc(cover.url)}" alt="${esc(title)}" loading="lazy" decoding="async" />`
                : `<div class="card-media-placeholder">${esc(t('noImagesLabel'))}</div>`
            }
            ${item.status === 'draft' ? `<span class="draft-badge">${esc(t('draftBadge'))}</span>` : ''}
            ${
              photoCount > 0
                ? `<span class="photo-count-badge">
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                      <rect x="3" y="3" width="18" height="18" rx="2"></rect>
                      <circle cx="8.5" cy="8.5" r="1.5"></circle>
                      <polyline points="21 15 16 10 5 21"></polyline>
                    </svg>
                    ${esc(photoLabel(photoCount))}
                  </span>`
                : ''
            }
          </div>
          <div class="card-body">
            <div class="card-meta-row">
              ${isFlagship ? `<span class="card-flagship-label">${esc(t('flagshipLabel'))}</span><span class="meta-sep" aria-hidden="true">·</span>` : ''}
              <span class="card-cat">${esc(catLabel(item.category))}</span>
              <span class="card-date">${esc(item.date || '')}</span>
            </div>
            <h3 class="card-title" data-open-detail="${esc(item.id)}">${esc(title)}</h3>
            <p class="card-summary">${esc(summary)}</p>
            ${flagshipSpecs}
            <div class="card-tech-list">
              ${(item.tags || [])
                .slice(0, isFlagship ? 5 : 4)
                .map((tag) => `<span class="tech-item">${esc(tag)}</span>`)
                .join('<span class="tech-sep" aria-hidden="true">/</span>')}
            </div>
            <div class="card-footer">
              <button type="button" class="card-link-btn" data-open-detail="${esc(item.id)}">
                ${esc(t('viewDetail'))}
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <line x1="5" y1="12" x2="19" y2="12"></line>
                  <polyline points="12 5 19 12 12 19"></polyline>
                </svg>
              </button>
              ${
                state.isAdmin
                  ? `<div class="card-admin-actions">
                      <button type="button" class="icon-btn" data-edit-item="${esc(item.id)}" title="${esc(t('detailEditBtn'))}" aria-label="${esc(t('detailEditBtn'))}">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                        </svg>
                      </button>
                      <button type="button" class="icon-btn danger" data-delete-item="${esc(item.id)}" title="${esc(t('removeBtn'))}" aria-label="${esc(t('removeBtn'))}">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                          <polyline points="3 6 5 6 21 6"></polyline>
                          <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
                          <path d="M10 11v6"></path>
                          <path d="M14 11v6"></path>
                        </svg>
                      </button>
                    </div>`
                  : ''
              }
            </div>
          </div>
        </article>`;
      })
      .join('');

    bindCardActions(grid);
  }

  /* ---------- Render Activities Editorial Archive Index ---------- */
  function renderActivities() {
    const wrap = document.getElementById('activities-list');
    const activities = state.items.filter(
      (i) => i.type === 'activity' && (state.isAdmin || i.status !== 'draft')
    );

    if (activities.length === 0) {
      wrap.innerHTML = `<div class="empty-state"><strong>${esc(t('emptyTitle'))}</strong></div>`;
      return;
    }

    wrap.innerHTML = activities
      .map((item) => {
        const cover = coverImage(item);
        const photoCount = (item.images || []).length;
        const title = localized(item.title);
        const summary = localized(item.summary);
        return `
        <article class="activity-item" data-item-id="${esc(item.id)}">
          <div class="activity-col-meta">
            <span class="activity-date">${esc(item.date || '')}</span>
            <span class="activity-cat">${esc(catLabel(item.category))}</span>
            ${item.role ? `<span class="activity-role">${esc(item.role)}</span>` : ''}
          </div>
          <div class="activity-col-body">
            <h3 class="activity-title" data-open-detail="${esc(item.id)}">${esc(title)}</h3>
            <p class="activity-desc">${esc(summary)}</p>
            <div class="activity-footer">
              <div class="card-tech-list">
                ${(item.tags || [])
                  .slice(0, 4)
                  .map((tag) => `<span class="tech-item">${esc(tag)}</span>`)
                  .join('<span class="tech-sep" aria-hidden="true">/</span>')}
              </div>
              <div class="activity-actions">
                <button type="button" class="card-link-btn" data-open-detail="${esc(item.id)}">
                  ${esc(t('viewDetail'))}
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <line x1="5" y1="12" x2="19" y2="12"></line>
                    <polyline points="12 5 19 12 12 19"></polyline>
                  </svg>
                </button>
                ${
                  state.isAdmin
                    ? `<button type="button" class="icon-btn" data-edit-item="${esc(item.id)}" aria-label="${esc(t('detailEditBtn'))}">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                        </svg>
                      </button>
                      <button type="button" class="icon-btn danger" data-delete-item="${esc(item.id)}" aria-label="${esc(t('removeBtn'))}">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                          <polyline points="3 6 5 6 21 6"></polyline>
                          <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
                        </svg>
                      </button>`
                    : ''
                }
              </div>
            </div>
          </div>
          <div class="activity-media" data-open-detail="${esc(item.id)}">
            ${
              cover
                ? `<img src="${esc(cover.url)}" alt="${esc(title)}" loading="lazy" decoding="async" />`
                : `<div class="card-media-placeholder">${esc(t('noImagesLabel'))}</div>`
            }
            ${item.status === 'draft' ? `<span class="draft-badge">${esc(t('draftBadge'))}</span>` : ''}
            ${
              photoCount > 0
                ? `<span class="photo-count-badge">${esc(photoLabel(photoCount))}</span>`
                : ''
            }
          </div>
        </article>`;
      })
      .join('');

    bindCardActions(wrap);
  }

  function bindCardActions(container) {
    container.querySelectorAll('[data-open-detail]').forEach((el) => {
      el.addEventListener('click', () => openDetail(el.getAttribute('data-open-detail')));
    });
    container.querySelectorAll('[data-edit-item]').forEach((el) => {
      el.addEventListener('click', () => openEditor(el.getAttribute('data-edit-item')));
    });
    container.querySelectorAll('[data-delete-item]').forEach((el) => {
      el.addEventListener('click', () => handleDelete(el.getAttribute('data-delete-item')));
    });
  }

  /* ---------- Modal Helpers ---------- */
  function openModal(id) {
    document.getElementById(id).classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeModal(id) {
    document.getElementById(id).classList.remove('open');
    if (!document.querySelector('.modal-backdrop.open')) {
      document.body.style.overflow = '';
    }
  }

  /* ---------- Detail Modal & Interactive Gallery ---------- */
  function openDetail(itemId) {
    const item = state.items.find((i) => i.id === itemId);
    if (!item) return;
    state.detailItem = item;
    state.detailPhotoIndex = Math.min(item.coverIndex || 0, Math.max(0, (item.images || []).length - 1));
    renderDetailModal();
    openModal('detail-modal');
  }

  function renderDetailModal() {
    const item = state.detailItem;
    if (!item) return;
    const images = item.images || [];
    const current = images[state.detailPhotoIndex] || null;
    const title = localized(item.title);
    document.getElementById('detail-modal-title').textContent =
      item.type === 'project' ? t('typeProject') : t('typeActivity');

    const galleryHtml =
      images.length > 0
        ? `
        <div class="gallery-stage">
          <img src="${esc(current.url)}" alt="${esc(current.caption || title)}" />
          ${
            images.length > 1
              ? `<button type="button" class="gallery-nav prev" id="gallery-prev" aria-label="Previous">‹</button>
                 <button type="button" class="gallery-nav next" id="gallery-next" aria-label="Next">›</button>`
              : ''
          }
        </div>
        <p class="gallery-caption">${esc(current.caption || '')}</p>
        ${
          images.length > 1
            ? `<div class="gallery-thumbs">
                ${images
                  .map(
                    (img, i) => `
                  <button type="button" class="gallery-thumb ${i === state.detailPhotoIndex ? 'active' : ''}" data-thumb-idx="${i}">
                    <img src="${esc(img.url)}" alt="${esc(img.caption || title)}" />
                  </button>`
                  )
                  .join('')}
              </div>`
            : ''
        }`
        : '';

    const specsHtml =
      item.specs && item.specs.length > 0
        ? `<h4 class="detail-specs-heading">${esc(t('detailSpecsTitle'))}</h4>
           <table class="specs-table">
             <tbody>
               ${item.specs
                 .map((s) => `<tr><th>${esc(s.label)}</th><td>${esc(s.value)}</td></tr>`)
                 .join('')}
             </tbody>
           </table>`
        : '';

    document.getElementById('detail-modal-body').innerHTML = `
      ${galleryHtml}
      <div class="detail-meta-bar">
        <span class="detail-cat-badge">${esc(catLabel(item.category))}</span>
        <span class="detail-date-badge">${esc(item.date || '')}</span>
        ${item.role ? `<span class="detail-role-meta">${esc(item.role)}</span>` : ''}
      </div>
      <h2 class="detail-heading">${esc(title)}</h2>
      <div class="detail-prose">${esc(localized(item.description))}</div>
      ${specsHtml}
      <div class="card-tech-list detail-tech-list">
        ${(item.tags || [])
          .map((tag) => `<span class="tech-item">${esc(tag)}</span>`)
          .join('<span class="tech-sep" aria-hidden="true">/</span>')}
      </div>
    `;

    const externalUrl = safeExternalUrl(item.externalUrl);
    const footer = document.getElementById('detail-modal-footer');
    footer.innerHTML = `
      ${
        externalUrl
          ? `<a href="${esc(externalUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm detail-ext-link">
              ${esc(t('detailOpenExternal'))} ↗
            </a>`
          : ''
      }
      ${
        state.isAdmin
          ? `<button type="button" class="btn btn-secondary btn-sm" id="detail-edit-btn">${esc(t('detailEditBtn'))}</button>`
          : ''
      }
      <button type="button" class="btn btn-primary btn-sm" id="detail-close-btn">${esc(t('detailCloseBtn'))}</button>
    `;

    const prevBtn = document.getElementById('gallery-prev');
    const nextBtn = document.getElementById('gallery-next');
    if (prevBtn) {
      prevBtn.onclick = () => {
        state.detailPhotoIndex = (state.detailPhotoIndex - 1 + images.length) % images.length;
        renderDetailModal();
      };
    }
    if (nextBtn) {
      nextBtn.onclick = () => {
        state.detailPhotoIndex = (state.detailPhotoIndex + 1) % images.length;
        renderDetailModal();
      };
    }
    document.querySelectorAll('[data-thumb-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.detailPhotoIndex = Number(btn.getAttribute('data-thumb-idx'));
        renderDetailModal();
      });
    });
    const editBtn = document.getElementById('detail-edit-btn');
    if (editBtn) {
      editBtn.onclick = () => {
        closeModal('detail-modal');
        openEditor(item.id);
      };
    }
    document.getElementById('detail-close-btn').onclick = () => closeModal('detail-modal');
  }

  /* ---------- Admin Login ---------- */
  function handleAdminToggle() {
    if (state.isAdmin) {
      state.isAdmin = false;
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
      updateAdminChrome();
      renderProjects();
      renderActivities();
      toast(t('toastAdminOff'));
    } else {
      document.getElementById('login-pin-input').value = '';
      document.getElementById('login-error').style.display = 'none';
      openModal('login-modal');
      setTimeout(() => document.getElementById('login-pin-input').focus(), 80);
    }
  }

  /* ---------- Editor Modal (Add / Edit + Multi-Image Upload) ---------- */
  function switchEditorFormLang(lang) {
    state.editorFormLang = lang;
    const tabId = document.getElementById('form-tab-id');
    const tabEn = document.getElementById('form-tab-en');
    tabId.classList.toggle('active', lang === 'id');
    tabEn.classList.toggle('active', lang === 'en');
    tabId.setAttribute('aria-selected', String(lang === 'id'));
    tabEn.setAttribute('aria-selected', String(lang === 'en'));
    document.getElementById('form-fields-id').hidden = lang !== 'id';
    document.getElementById('form-fields-en').hidden = lang !== 'en';
  }

  function openEditor(itemId = null, defaultType = 'project') {
    const existing = itemId ? state.items.find((i) => i.id === itemId) : null;
    document.getElementById('editor-modal-title').textContent = existing
      ? t('adminModalTitleEdit')
      : t('adminModalTitleNew');

    document.getElementById('entry-id').value = existing ? existing.id : '';
    document.getElementById('entry-type').value = existing ? existing.type : defaultType;
    document.getElementById('entry-status').value = existing ? existing.status : 'published';
    document.getElementById('entry-category').value = existing ? existing.category : 'otomasi';
    document.getElementById('entry-date').value = existing ? existing.date : String(new Date().getFullYear());
    document.getElementById('entry-role').value = existing ? existing.role || '' : '';
    document.getElementById('entry-url').value = existing ? existing.externalUrl || '' : '';
    document.getElementById('entry-tags').value = existing ? (existing.tags || []).join(', ') : '';

    document.getElementById('entry-title-id').value = existing ? existing.title?.id || '' : '';
    document.getElementById('entry-summary-id').value = existing ? existing.summary?.id || '' : '';
    document.getElementById('entry-desc-id').value = existing ? existing.description?.id || '' : '';
    document.getElementById('entry-title-en').value = existing ? existing.title?.en || '' : '';
    document.getElementById('entry-summary-en').value = existing ? existing.summary?.en || '' : '';
    document.getElementById('entry-desc-en').value = existing ? existing.description?.en || '' : '';

    state.editorImages = existing ? structuredClone(existing.images || []) : [];
    state.editorCoverIndex = existing ? existing.coverIndex || 0 : 0;

    switchEditorFormLang('id');
    renderUploadGrid();
    openModal('editor-modal');
  }

  function renderUploadGrid() {
    const grid = document.getElementById('upload-grid');
    if (state.editorImages.length === 0) {
      grid.innerHTML = '';
      return;
    }
    grid.innerHTML = state.editorImages
      .map(
        (img, i) => `
      <div class="upload-card ${i === state.editorCoverIndex ? 'is-cover' : ''}">
        <div class="upload-thumb">
          <img src="${esc(img.url)}" alt="" />
          ${i === state.editorCoverIndex ? `<span class="upload-cover-badge">${esc(t('isCover'))}</span>` : ''}
        </div>
        <div class="upload-card-controls">
          <input
            type="text"
            class="upload-caption-input"
            data-caption-idx="${i}"
            value="${esc(img.caption || '')}"
            placeholder="${esc(t('captionPlaceholder'))}"
          />
          <div class="upload-btns">
            <button type="button" class="upload-mini-btn" data-set-cover="${i}">
              ${esc(i === state.editorCoverIndex ? t('isCover') : t('setCover'))}
            </button>
            <button type="button" class="upload-mini-btn danger" data-remove-img="${i}">
              ${esc(t('removeBtn'))}
            </button>
          </div>
        </div>
      </div>`
      )
      .join('');

    grid.querySelectorAll('[data-caption-idx]').forEach((input) => {
      input.addEventListener('input', () => {
        const idx = Number(input.getAttribute('data-caption-idx'));
        if (state.editorImages[idx]) state.editorImages[idx].caption = input.value;
      });
    });
    grid.querySelectorAll('[data-set-cover]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.editorCoverIndex = Number(btn.getAttribute('data-set-cover'));
        renderUploadGrid();
      });
    });
    grid.querySelectorAll('[data-remove-img]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-remove-img'));
        state.editorImages.splice(idx, 1);
        if (state.editorCoverIndex >= state.editorImages.length) {
          state.editorCoverIndex = Math.max(0, state.editorImages.length - 1);
        }
        renderUploadGrid();
      });
    });
  }

  async function handleFilesSelected(fileList) {
    const files = Array.from(fileList || []).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) return;
    let added = 0;
    for (const file of files) {
      try {
        const url = await window.PortfolioStorage.compressImage(file);
        state.editorImages.push({ url, caption: '' });
        added++;
      } catch (err) {
        console.error(err);
      }
    }
    if (added > 0) {
      renderUploadGrid();
      toast(`${added} ${t('toastUploaded')}`);
    }
  }

  async function handleEditorSubmit(event) {
    event.preventDefault();
    const id = document.getElementById('entry-id').value || `entry-${Date.now()}`;
    const existing = state.items.find((i) => i.id === id);

    const titleId = document.getElementById('entry-title-id').value.trim();
    const summaryId = document.getElementById('entry-summary-id').value.trim();
    const descId = document.getElementById('entry-desc-id').value.trim();
    const titleEn = document.getElementById('entry-title-en').value.trim() || titleId;
    const summaryEn = document.getElementById('entry-summary-en').value.trim() || summaryId;
    const descEn = document.getElementById('entry-desc-en').value.trim() || descId;

    const tags = document
      .getElementById('entry-tags')
      .value.split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const record = {
      id,
      type: document.getElementById('entry-type').value,
      status: document.getElementById('entry-status').value,
      category: document.getElementById('entry-category').value,
      date: document.getElementById('entry-date').value.trim(),
      role: document.getElementById('entry-role').value.trim(),
      externalUrl: document.getElementById('entry-url').value.trim(),
      tags,
      title: { id: titleId, en: titleEn },
      summary: { id: summaryId, en: summaryEn },
      description: { id: descId, en: descEn },
      specs: existing && existing.specs ? existing.specs : [],
      images: state.editorImages,
      coverIndex: Math.min(state.editorCoverIndex, Math.max(0, state.editorImages.length - 1)),
      createdAt: existing ? existing.createdAt : Date.now(),
      updatedAt: Date.now()
    };

    await window.PortfolioStorage.saveItem(record);
    state.items = await window.PortfolioStorage.getAllItems();
    renderProjects();
    renderActivities();
    closeModal('editor-modal');
    toast(t('toastSaved'));
  }

  async function handleDelete(itemId) {
    if (!window.confirm(t('confirmDelete'))) return;
    await window.PortfolioStorage.deleteItem(itemId);
    state.items = await window.PortfolioStorage.getAllItems();
    renderProjects();
    renderActivities();
    toast(t('toastDeleted'));
  }

  /* ---------- Export / Import JSON ---------- */
  function handleExport() {
    const blob = new Blob([JSON.stringify(state.items, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `portofolio-adiguna-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast(t('toastExported'));
  }

  function isValidImportItem(item) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return false;
    if (typeof item.id !== 'string' || item.id.trim().length === 0) return false;
    if (item.type !== 'project' && item.type !== 'activity') return false;
    if (typeof item.title === 'string') {
      return item.title.trim().length > 0;
    }
    if (item.title && typeof item.title === 'object' && !Array.isArray(item.title)) {
      const idTitle = typeof item.title.id === 'string' ? item.title.id.trim() : '';
      const enTitle = typeof item.title.en === 'string' ? item.title.en.trim() : '';
      return idTitle.length > 0 || enTitle.length > 0;
    }
    return false;
  }

  async function handleImport(file) {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed) || parsed.length === 0 || !parsed.every(isValidImportItem)) {
        throw new Error('Invalid format');
      }
      await window.PortfolioStorage.replaceAll(parsed);
      state.items = await window.PortfolioStorage.getAllItems();
      renderProjects();
      renderActivities();
      toast(t('toastImported'));
    } catch {
      toast(t('toastImportError'));
    }
  }

  /* ---------- Wire Events ---------- */
  async function init() {
    state.items = await window.PortfolioStorage.getAllItems();
    applyI18n();

    // Language toggle
    document.querySelectorAll('.lang-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.lang = btn.getAttribute('data-lang');
        localStorage.setItem(LANG_KEY, state.lang);
        applyI18n();
      });
    });

    // Mobile menu
    const mobileBtn = document.getElementById('mobile-menu-btn');
    const navLinks = document.getElementById('nav-links');
    mobileBtn.addEventListener('click', () => {
      const open = navLinks.classList.toggle('open');
      mobileBtn.setAttribute('aria-expanded', String(open));
    });
    navLinks.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', () => {
        navLinks.classList.remove('open');
        mobileBtn.setAttribute('aria-expanded', 'false');
      });
    });

    // Search
    document.getElementById('search-input').addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      renderProjects();
    });

    // Admin controls
    document.getElementById('admin-toggle-btn').addEventListener('click', handleAdminToggle);
    document.getElementById('banner-exit-btn').addEventListener('click', handleAdminToggle);
    document.getElementById('banner-add-btn').addEventListener('click', () => openEditor(null, 'project'));
    document.getElementById('add-project-btn').addEventListener('click', () => openEditor(null, 'project'));
    document.getElementById('add-activity-btn').addEventListener('click', () => openEditor(null, 'activity'));
    document.getElementById('banner-export-btn').addEventListener('click', handleExport);
    document.getElementById('banner-import-btn').addEventListener('click', () => {
      document.getElementById('import-json-input').click();
    });
    document.getElementById('import-json-input').addEventListener('change', (e) => {
      handleImport(e.target.files[0]);
      e.target.value = '';
    });
    document.getElementById('reset-demo-btn').addEventListener('click', async () => {
      state.items = await window.PortfolioStorage.resetToSeed();
      renderProjects();
      renderActivities();
      toast(t('toastReset'));
    });

    // Login modal
    document.getElementById('login-close-x').addEventListener('click', () => closeModal('login-modal'));
    document.getElementById('login-cancel-btn').addEventListener('click', () => closeModal('login-modal'));
    document.getElementById('login-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const val = document.getElementById('login-pin-input').value.trim();
      if (val === ADMIN_PIN) {
        state.isAdmin = true;
        sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
        closeModal('login-modal');
        updateAdminChrome();
        renderProjects();
        renderActivities();
        toast(t('toastAdminOn'));
      } else {
        document.getElementById('login-error').style.display = 'block';
      }
    });

    // Detail modal close
    document.getElementById('detail-close-x').addEventListener('click', () => closeModal('detail-modal'));

    // Editor modal
    document.getElementById('editor-close-x').addEventListener('click', () => closeModal('editor-modal'));
    document.getElementById('editor-cancel-btn').addEventListener('click', () => closeModal('editor-modal'));
    document.getElementById('editor-form').addEventListener('submit', handleEditorSubmit);
    document.querySelectorAll('.form-lang-tab').forEach((tab) => {
      tab.addEventListener('click', () => switchEditorFormLang(tab.getAttribute('data-form-lang')));
    });

    // Drag & Drop multi-image uploader
    const dropzone = document.getElementById('image-dropzone');
    const fileInput = document.getElementById('image-file-input');
    dropzone.addEventListener('click', () => fileInput.click());
    dropzone.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fileInput.click();
      }
    });
    fileInput.addEventListener('change', (e) => {
      handleFilesSelected(e.target.files);
      e.target.value = '';
    });
    ['dragenter', 'dragover'].forEach((evt) => {
      dropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        dropzone.classList.add('dragover');
      });
    });
    ['dragleave', 'drop'].forEach((evt) => {
      dropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        dropzone.classList.remove('dragover');
      });
    });
    dropzone.addEventListener('drop', (e) => {
      handleFilesSelected(e.dataTransfer.files);
    });

    // Backdrop click & keyboard shortcuts
    ['detail-modal', 'login-modal', 'editor-modal'].forEach((id) => {
      document.getElementById(id).addEventListener('click', (e) => {
        if (e.target.id === id) closeModal(id);
      });
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        ['detail-modal', 'login-modal', 'editor-modal'].forEach(closeModal);
      }
      if (document.getElementById('detail-modal').classList.contains('open') && state.detailItem) {
        const len = (state.detailItem.images || []).length;
        if (len > 1 && e.key === 'ArrowLeft') {
          state.detailPhotoIndex = (state.detailPhotoIndex - 1 + len) % len;
          renderDetailModal();
        } else if (len > 1 && e.key === 'ArrowRight') {
          state.detailPhotoIndex = (state.detailPhotoIndex + 1) % len;
          renderDetailModal();
        }
      }
    });

    // Interactive Rotary Quick-Access Dial
    const dialArc = document.getElementById('dial-arc');
    const dialKnob = document.getElementById('dial-knob-btn');
    const dialIndexEl = document.getElementById('dial-knob-index');
    const dialButtons = Array.from(document.querySelectorAll('.dial-item-btn'));
    let activeDialIndex = 0;

    function setDialActive(index) {
      if (!dialButtons.length) return;
      activeDialIndex = ((index % dialButtons.length) + dialButtons.length) % dialButtons.length;
      const deg = activeDialIndex * (360 / dialButtons.length);
      if (dialArc) dialArc.style.transform = `rotate(${deg}deg)`;
      if (dialIndexEl) dialIndexEl.textContent = String(activeDialIndex + 1).padStart(2, '0');
      dialButtons.forEach((b, i) => b.classList.toggle('active', i === activeDialIndex));
    }

    dialButtons.forEach((btn, idx) => {
      btn.addEventListener('click', () => {
        setDialActive(idx);
        const action = btn.getAttribute('data-dial-action');
        if (action === 'admin') {
          handleAdminToggle();
          return;
        }
        const target = btn.getAttribute('data-dial-target');
        if (target) {
          const el = document.querySelector(target);
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
      btn.addEventListener('mouseenter', () => {
        if (dialArc) dialArc.style.transform = `rotate(${idx * (360 / dialButtons.length)}deg)`;
      });
      btn.addEventListener('mouseleave', () => {
        if (dialArc) dialArc.style.transform = `rotate(${activeDialIndex * (360 / dialButtons.length)}deg)`;
      });
    });

    if (dialKnob) {
      dialKnob.addEventListener('click', () => {
        if (!dialButtons.length) return;
        const nextIdx = (activeDialIndex + 1) % dialButtons.length;
        setDialActive(nextIdx);
        const nextBtn = dialButtons[nextIdx];
        const target = nextBtn?.getAttribute('data-dial-target');
        if (target) {
          const el = document.querySelector(target);
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else if (nextBtn?.getAttribute('data-dial-action') === 'admin') {
          handleAdminToggle();
        }
      });
    }

    // Header Reading Progress Bar & Active Section Sync
    const progressFill = document.getElementById('scroll-progress-fill');
    const navSectionLinks = Array.from(document.querySelectorAll('#nav-links a[data-section]'));
    const sectionOrder = [
      { id: 'top', idx: 0 },
      { id: 'about', idx: 1 },
      { id: 'projects', idx: 2 },
      { id: 'activities', idx: 3 },
      { id: 'contact', idx: 4 }
    ];

    function updateScrollTelemetry() {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = docHeight > 0 ? Math.min(1, Math.max(0, window.scrollY / docHeight)) : 0;
      if (progressFill) {
        progressFill.style.transform = `scaleX(${ratio.toFixed(4)})`;
      }

      // Sync active nav link & optional dial while scrolling
      let currentIdx = 0;
      let currentId = 'top';
      for (const s of sectionOrder) {
        const el = document.getElementById(s.id);
        if (el && el.getBoundingClientRect().top <= window.innerHeight * 0.42) {
          currentIdx = s.idx;
          currentId = s.id;
        }
      }
      navSectionLinks.forEach((a) => {
        a.classList.toggle('active', a.getAttribute('data-section') === currentId);
      });
      if (dialButtons.length && currentIdx !== activeDialIndex && activeDialIndex !== 5) {
        setDialActive(currentIdx);
      }
    }
    window.addEventListener('scroll', updateScrollTelemetry, { passive: true });
    updateScrollTelemetry();

    // True Auto-Run Interactive Train-Window Journey (No Scroll-Fighting!)
    const siteHeader = document.getElementById('site-header');
    const cinemaSection = document.getElementById('scroll-cinema');
    const cinemaSticky = cinemaSection ? cinemaSection.querySelector('.cinema-sticky') : null;
    const cinemaWindow = document.getElementById('cinema-window');
    const cinemaIntro = document.getElementById('cinema-intro');
    const cinemaJourney = document.getElementById('cinema-journey');
    const cinemaReveal = document.getElementById('cinema-reveal');
    const cinemaPanStrip = document.getElementById('cinema-pan-strip');
    const cinemaAtmosphere = document.getElementById('cinema-atmosphere');
    const cinemaBg = document.getElementById('cinema-bg');
    const scrollCueBtn = document.getElementById('cinema-scroll-cue');
    const replayMiniBtn = document.getElementById('cinema-replay-mini');

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let journeyProgress = 0; // 0 = inside train window, 1 = profile revealed
    let journeyRaf = null;
    let journeyRunning = false;

    function clamp01(v) {
      return Math.min(1, Math.max(0, v));
    }

    function easeInOutQuart(x) {
      return x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2;
    }

    function renderCinemaState(p) {
      journeyProgress = clamp01(p);

      // 1. Horizontal train departure pan + subtle depth zoom on single natural landscape
      if (cinemaPanStrip && !prefersReducedMotion) {
        const panX = -(journeyProgress * 22);
        const scale = 1.02 + journeyProgress * 0.13;
        cinemaPanStrip.style.transform = `translate3d(${panX.toFixed(2)}%, 0, 0) scale(${scale.toFixed(4)})`;
      }
      if (cinemaAtmosphere) {
        cinemaAtmosphere.style.opacity = String((0.26 + journeyProgress * 0.68).toFixed(3));
      }

      // 2. Opening title fades out cleanly as train departs (0 -> 0.25)
      const introP = clamp01(journeyProgress / 0.25);
      if (cinemaIntro) {
        cinemaIntro.style.opacity = String((1 - introP).toFixed(3));
        cinemaIntro.style.transform = `translateY(${(-introP * 28).toFixed(1)}px)`;
        cinemaIntro.style.pointerEvents = introP > 0.65 ? 'none' : 'auto';
      }

      // 3. Short journey sentence glides in & out mid-journey (0.18 -> 0.68)
      if (cinemaJourney) {
        let jOpacity = 0;
        if (journeyProgress > 0.16 && journeyProgress < 0.68) {
          const inP = clamp01((journeyProgress - 0.16) / 0.16);
          const outP = clamp01((0.68 - journeyProgress) / 0.16);
          jOpacity = Math.min(inP, outP);
        }
        cinemaJourney.style.opacity = String(jOpacity.toFixed(3));
        cinemaJourney.style.transform = `translateY(${((1 - jOpacity) * 18).toFixed(1)}px)`;
      }

      // 4. Metallic train window zooms smoothly outward past viewport (0.20 -> 0.72)
      const winP = clamp01((journeyProgress - 0.18) / 0.52);
      if (cinemaWindow) {
        const scale = 1 + winP * 1.35;
        cinemaWindow.style.transform = `scale(${scale.toFixed(4)})`;
        cinemaWindow.style.opacity = String((1 - winP).toFixed(3));
      }

      // 5. Profile & portrait emerge seamlessly over same continuous dusk horizon (0.60 -> 1.0)
      const revP = clamp01((journeyProgress - 0.58) / 0.42);
      if (cinemaReveal) {
        cinemaReveal.style.opacity = String(revP.toFixed(3));
        cinemaReveal.style.transform = `translateY(${((1 - revP) * 28).toFixed(1)}px)`;
        cinemaReveal.classList.toggle('is-interactive', revP > 0.45);
      }
      if (cinemaSticky) {
        cinemaSticky.classList.toggle('is-revealed', revP > 0.45);
      }
    }

    function animateJourneyTo(targetProgress, durationMs = 2600) {
      if (journeyRaf) cancelAnimationFrame(journeyRaf);
      if (prefersReducedMotion || durationMs <= 0) {
        renderCinemaState(targetProgress);
        journeyRaf = null;
        journeyRunning = false;
        return;
      }
      const startProgress = journeyProgress;
      const delta = targetProgress - startProgress;
      if (Math.abs(delta) < 0.001) {
        renderCinemaState(targetProgress);
        journeyRunning = false;
        return;
      }
      journeyRunning = true;
      const startTime = performance.now();

      function tick(now) {
        const tNorm = clamp01((now - startTime) / durationMs);
        const eased = easeInOutQuart(tNorm);
        renderCinemaState(startProgress + delta * eased);
        if (tNorm < 1) {
          journeyRaf = requestAnimationFrame(tick);
        } else {
          journeyRaf = null;
          journeyRunning = false;
        }
      }
      journeyRaf = requestAnimationFrame(tick);
    }

    // Trigger self-running journey on button click OR touching/clicking anywhere in window
    if (scrollCueBtn) {
      scrollCueBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        animateJourneyTo(1, 2600);
      });
    }
    if (cinemaSticky) {
      cinemaSticky.addEventListener('click', (e) => {
        if (journeyProgress < 0.5 && !e.target.closest('a, button')) {
          animateJourneyTo(1, 2600);
        }
      });
    }
    if (replayMiniBtn) {
      replayMiniBtn.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
        animateJourneyTo(0, prefersReducedMotion ? 0 : 900);
      });
    }

    // If user clicks any nav link while still inside window, reveal instantly so navigation never stalls
    document.querySelectorAll('.nav-links a, .dial-item-btn').forEach((el) => {
      el.addEventListener('click', () => {
        if (journeyProgress < 1) renderCinemaState(1);
      });
    });

    // Single slight wheel-down from top immediately runs the full journey automatically
    window.addEventListener(
      'wheel',
      (e) => {
        if (
          window.scrollY <= 5 &&
          journeyProgress < 1 &&
          e.deltaY > 4 &&
          !document.querySelector('.modal-backdrop.open')
        ) {
          e.preventDefault();
          if (!journeyRunning) animateJourneyTo(1, 2600);
        }
      },
      { passive: false }
    );

    // Single touch swipe-up on mobile/tablet immediately runs the full journey automatically
    let touchStartY = 0;
    window.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches[0]) touchStartY = e.touches[0].clientY;
      },
      { passive: true }
    );
    window.addEventListener(
      'touchmove',
      (e) => {
        if (!e.touches[0]) return;
        const delta = touchStartY - e.touches[0].clientY;
        if (
          window.scrollY <= 5 &&
          journeyProgress < 1 &&
          delta > 10 &&
          !document.querySelector('.modal-backdrop.open')
        ) {
          if (!journeyRunning) animateJourneyTo(1, 2400);
        }
      },
      { passive: true }
    );

    // Keyboard ArrowDown / Space at top also triggers journey
    window.addEventListener('keydown', (e) => {
      if (
        window.scrollY <= 5 &&
        journeyProgress < 1 &&
        (e.key === 'ArrowDown' || e.key === ' ' || e.key === 'PageDown') &&
        !e.target.closest('input, textarea, select') &&
        !document.querySelector('.modal-backdrop.open')
      ) {
        e.preventDefault();
        if (!journeyRunning) animateJourneyTo(1, 2600);
      }
    });

    // Floating navbar frosted glass state on scroll
    function updateHeaderGlass() {
      if (siteHeader) {
        siteHeader.classList.toggle('scrolled', window.scrollY > 36);
      }
    }
    window.addEventListener('scroll', updateHeaderGlass, { passive: true });
    updateHeaderGlass();

    // Subtle pointer parallax on the natural landscape (desktop only)
    if (cinemaBg && !prefersReducedMotion && window.matchMedia('(pointer: fine)').matches) {
      window.addEventListener(
        'mousemove',
        (e) => {
          const nx = (e.clientX / window.innerWidth - 0.5) * -14;
          const ny = (e.clientY / window.innerHeight - 0.5) * -10;
          cinemaBg.style.transform = `translate3d(${nx.toFixed(1)}px, ${ny.toFixed(1)}px, 0)`;
        },
        { passive: true }
      );
    }

    // Subtle IntersectionObserver reveal for lower portfolio sections
    const revealTargets = document.querySelectorAll('.console-section, .section');
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('in-view');
              io.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.08 }
      );
      revealTargets.forEach((el) => {
        el.classList.add('reveal-section');
        io.observe(el);
      });
    }

    // Initialize at train window (or straight to profile if reduced motion or hash anchor like #projects)
    if (prefersReducedMotion || (window.location.hash && window.location.hash !== '#top')) {
      renderCinemaState(1);
    } else {
      renderCinemaState(0);
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
