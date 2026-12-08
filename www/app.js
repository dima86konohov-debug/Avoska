(() => {
  const STORAGE_ITEMS = 'sp_items_v1';
  const STORAGE_CUSTOM_PRODUCTS = 'sp_custom_products_v1';
  const STORAGE_THEME = 'sp_theme_v1';

  const DOW_SHORT = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
  const MONTHS_GEN = [
    'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
    'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'
  ];
  const MONTHS_NOM = [
    'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
    'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'
  ];
  const DOW_FULL = [
    'воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'
  ];

  function toDateKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function fromDateKey(key) {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function startOfWeek(date) {
    const res = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const dayIdx = (res.getDay() + 6) % 7;
    res.setDate(res.getDate() - dayIdx);
    return res;
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, s => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[s]));
  }

  const realToday = new Date();
  const todayKey = toDateKey(realToday);

  let state = {
    mode: 'week',
    selectedKey: todayKey,
    viewDate: new Date(realToday.getFullYear(), realToday.getMonth(), realToday.getDate()),
    itemsByDate: JSON.parse(localStorage.getItem(STORAGE_ITEMS) || '{}'),
    customProducts: JSON.parse(localStorage.getItem(STORAGE_CUSTOM_PRODUCTS) || '[]'),
    pendingCustomName: '',
    selectedCatalogItem: null, // Выбранный из подсказок товар, ожидающий ввода количества
    editingItemId: null        // ID товара при редактировании количества в списке
  };

  const el = {
    todaySubtitle: document.getElementById('todaySubtitle'),
    themeToggle: document.getElementById('themeToggle'),
    btnWeek: document.getElementById('btnWeek'),
    btnMonth: document.getElementById('btnMonth'),
    btnToday: document.getElementById('btnToday'),
    btnPrev: document.getElementById('btnPrev'),
    btnNext: document.getElementById('btnNext'),
    periodLabel: document.getElementById('periodLabel'),
    weekStrip: document.getElementById('weekStrip'),
    monthWrap: document.getElementById('monthWrap'),
    monthGrid: document.getElementById('monthGrid'),
    productInput: document.getElementById('productInput'),
    qtyInput: document.getElementById('qtyInput'),
    btnQuickAdd: document.getElementById('btnQuickAdd'),
    quickQtyBar: document.getElementById('quickQtyBar'),
    suggestionsBox: document.getElementById('suggestionsBox'),
    selectedDayTitle: document.getElementById('selectedDayTitle'),
    listStats: document.getElementById('listStats'),
    listActions: document.getElementById('listActions'),
    shoppingList: document.getElementById('shoppingList'),
    categoryModal: document.getElementById('categoryModal'),
    modalProductName: document.getElementById('modalProductName'),
    modalCategories: document.getElementById('modalCategories'),
    modalCancel: document.getElementById('modalCancel'),
    editQtyModal: document.getElementById('editQtyModal'),
    editQtyTitle: document.getElementById('editQtyTitle'),
    editQtyInput: document.getElementById('editQtyInput'),
    qtyMinus: document.getElementById('qtyMinus'),
    qtyPlus: document.getElementById('qtyPlus'),
    editQtyCancel: document.getElementById('editQtyCancel'),
    editQtySave: document.getElementById('editQtySave'),
    metaThemeColor: document.getElementById('metaThemeColor')
  };

  // Тема
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    el.themeToggle.textContent = theme === 'dark' ? '☀️' : '🌙';
    el.metaThemeColor.setAttribute('content', theme === 'dark' ? '#0F1117' : '#4F46E5');
    localStorage.setItem(STORAGE_THEME, theme);
  }

  applyTheme(localStorage.getItem(STORAGE_THEME) || 'light');

  el.themeToggle.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    applyTheme(current === 'dark' ? 'light' : 'dark');
  });

  function saveItems() {
    localStorage.setItem(STORAGE_ITEMS, JSON.stringify(state.itemsByDate));
  }

  function saveCustomProducts() {
    localStorage.setItem(STORAGE_CUSTOM_PRODUCTS, JSON.stringify(state.customProducts));
  }

  function getAllCatalog() {
    return [...state.customProducts, ...DEFAULT_PRODUCTS];
  }

  function hasUnboughtItems(dateKey) {
    const list = state.itemsByDate[dateKey] || [];
    return list.some(i => !i.bought);
  }

  function renderTodayHeader() {
    const dow = DOW_FULL[realToday.getDay()];
    const capDow = dow.charAt(0).toUpperCase() + dow.slice(1);
    el.todaySubtitle.textContent = `Сегодня: ${capDow}, ${realToday.getDate()} ${MONTHS_GEN[realToday.getMonth()]} ${realToday.getFullYear()}`;
  }

  // Календарь
  function renderCalendar() {
    el.btnWeek.classList.toggle('active', state.mode === 'week');
    el.btnMonth.classList.toggle('active', state.mode === 'month');

    if (state.mode === 'week') {
      el.weekStrip.classList.remove('hidden');
      el.monthWrap.classList.add('hidden');
      renderWeek();
    } else {
      el.weekStrip.classList.add('hidden');
      el.monthWrap.classList.remove('hidden');
      renderMonth();
    }
  }

  function renderWeek() {
    const monday = startOfWeek(state.viewDate);
    const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);

    if (monday.getMonth() === sunday.getMonth()) {
      el.periodLabel.textContent = `${monday.getDate()} – ${sunday.getDate()} ${MONTHS_GEN[monday.getMonth()]} ${monday.getFullYear()}`;
    } else {
      el.periodLabel.textContent = `${monday.getDate()} ${MONTHS_GEN[monday.getMonth()].slice(0, 3)} – ${sunday.getDate()} ${MONTHS_GEN[sunday.getMonth()].slice(0, 3)} ${sunday.getFullYear()}`;
    }

    el.weekStrip.innerHTML = '';
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
      const key = toDateKey(d);
      const cell = document.createElement('div');
      cell.className = 'day-cell';
      if (key === todayKey) cell.classList.add('is-today');
      if (key === state.selectedKey) cell.classList.add('selected');

      cell.innerHTML = `
        <span class="dow">${DOW_SHORT[i]}</span>
        <span class="dom">${d.getDate()}</span>
        ${hasUnboughtItems(key) ? '<span class="day-dot"></span>' : ''}
      `;
      cell.addEventListener('click', () => {
        state.selectedKey = key;
        state.viewDate = new Date(d.getFullYear(), d.getMonth(), d.getDate());
        renderCalendar();
        renderList();
      });
      el.weekStrip.appendChild(cell);
    }
  }

  function renderMonth() {
    const year = state.viewDate.getFullYear();
    const month = state.viewDate.getMonth();
    el.periodLabel.textContent = `${MONTHS_NOM[month]} ${year}`;

    const firstDay = new Date(year, month, 1);
    const startOffset = (firstDay.getDay() + 6) % 7;
    const gridStart = new Date(year, month, 1 - startOffset);

    el.monthGrid.innerHTML = '';
    for (let i = 0; i < 42; i++) {
      const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
      if (i >= 35 && d.getMonth() !== month && (i % 7 === 0)) break;

      const key = toDateKey(d);
      const cell = document.createElement('div');
      cell.className = 'month-cell';
      if (d.getMonth() !== month) cell.classList.add('other-month');
      if (key === todayKey) cell.classList.add('is-today');
      if (key === state.selectedKey) cell.classList.add('selected');

      cell.innerHTML = `
        <span>${d.getDate()}</span>
        ${hasUnboughtItems(key) ? '<span class="day-dot"></span>' : ''}
      `;
      cell.addEventListener('click', () => {
        state.selectedKey = key;
        state.viewDate = new Date(d.getFullYear(), d.getMonth(), d.getDate());
        renderCalendar();
        renderList();
      });
      el.monthGrid.appendChild(cell);
    }
  }

  el.btnWeek.addEventListener('click', () => {
    state.mode = 'week';
    state.viewDate = fromDateKey(state.selectedKey);
    renderCalendar();
  });

  el.btnMonth.addEventListener('click', () => {
    state.mode = 'month';
    state.viewDate = fromDateKey(state.selectedKey);
    renderCalendar();
  });

  el.btnToday.addEventListener('click', () => {
    state.selectedKey = todayKey;
    state.viewDate = new Date(realToday.getFullYear(), realToday.getMonth(), realToday.getDate());
    renderCalendar();
    renderList();
  });

  el.btnPrev.addEventListener('click', () => {
    if (state.mode === 'week') {
      state.viewDate.setDate(state.viewDate.getDate() - 7);
    } else {
      state.viewDate = new Date(state.viewDate.getFullYear(), state.viewDate.getMonth() - 1, 1);
    }
    renderCalendar();
  });

  el.btnNext.addEventListener('click', () => {
    if (state.mode === 'week') {
      state.viewDate.setDate(state.viewDate.getDate() + 7);
    } else {
      state.viewDate = new Date(state.viewDate.getFullYear(), state.viewDate.getMonth() + 1, 1);
    }
    renderCalendar();
  });

  // Быстрая панель выбора количества
  function getQtyPresets(unit) {
    if (unit === 'л') return ['0.5 л', '1 л', '2 л', '3 л'];
    if (unit === 'кг') return ['0.5 кг', '1 кг', '1.5 кг', '2 кг'];
    if (unit === 'г') return ['200 г', '300 г', '500 г', '1 кг'];
    if (unit === 'дес') return ['1 дес', '2 дес', '3 дес'];
    const u = unit || 'шт';
    return [`1 ${u}`, `2 ${u}`, `3 ${u}`, `5 ${u}`];
  }

  function showQuickQtyBar(item) {
    state.selectedCatalogItem = item;
    el.productInput.value = item.name;
    el.qtyInput.value = '';
    el.qtyInput.placeholder = `1 ${item.unit || 'шт'}`;
    el.suggestionsBox.classList.add('hidden');

    const presets = getQtyPresets(item.unit);
    el.quickQtyBar.innerHTML = `
      <span class="quick-qty-label">Сколько:</span>
      ${presets.map(p => `<button class="quick-qty-chip" data-preset="${p}">${p}</button>`).join('')}
      <button class="quick-qty-clear" id="btnClearSelected" title="Отмена">×</button>
    `;
    el.quickQtyBar.classList.remove('hidden');

    el.quickQtyBar.querySelectorAll('.quick-qty-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        el.qtyInput.value = btn.dataset.preset;
        addItemToDay(item.name, item.cat, item.unit);
      });
    });

    document.getElementById('btnClearSelected').addEventListener('click', () => {
      clearInputState();
      el.productInput.focus();
    });

    // Сразу переносим фокус в поле количества, чтобы можно было легко вписать своё число
    el.qtyInput.focus();
  }

  function clearInputState() {
    state.selectedCatalogItem = null;
    el.productInput.value = '';
    el.qtyInput.value = '';
    el.qtyInput.placeholder = '1 шт';
    el.quickQtyBar.classList.add('hidden');
    el.suggestionsBox.classList.add('hidden');
  }

  function formatQuantity(rawQty, defaultUnit) {
    const q = rawQty.trim();
    if (!q) return `1 ${defaultUnit || 'шт'}`;
    if (/^[\d.,]+$/.test(q)) return `${q} ${defaultUnit || 'шт'}`;
    return q;
  }

  function addItemToDay(name, cat, defaultUnit) {
    const cleanName = name.trim();
    if (!cleanName) return;

    const qty = formatQuantity(el.qtyInput.value, defaultUnit);
    if (!state.itemsByDate[state.selectedKey]) {
      state.itemsByDate[state.selectedKey] = [];
    }

    state.itemsByDate[state.selectedKey].push({
      id: Date.now() + Math.random(),
      name: cleanName,
      qty,
      cat,
      bought: false
    });

    saveItems();
    clearInputState();
    renderCalendar();
    renderList();
  }

  // Подсказки при вводе
  function renderSuggestions() {
    state.selectedCatalogItem = null;
    el.quickQtyBar.classList.add('hidden');
    el.qtyInput.placeholder = '1 шт';

    const query = el.productInput.value.trim().toLowerCase();
    if (!query) {
      el.suggestionsBox.classList.add('hidden');
      el.suggestionsBox.innerHTML = '';
      return;
    }

    const catalog = getAllCatalog();
    const matches = catalog
      .filter(p => p.name.toLowerCase().includes(query))
      .sort((a, b) => {
        const aStarts = a.name.toLowerCase().startsWith(query);
        const bStarts = b.name.toLowerCase().startsWith(query);
        if (aStarts !== bStarts) return aStarts ? -1 : 1;
        return a.name.localeCompare(b.name, 'ru');
      })
      .slice(0, 7);

    let html = matches.map((p, idx) => {
      const catObj = CATEGORIES.find(c => c.id === p.cat) || CATEGORIES[CATEGORIES.length - 1];
      return `
        <div class="suggestion-item" data-idx="${idx}">
          <span class="sug-left">${catObj.emoji} ${escapeHtml(p.name)}</span>
          <span class="sug-cat">${catObj.name}</span>
        </div>
      `;
    }).join('');

    const exactExists = matches.some(p => p.name.toLowerCase() === query);
    if (!exactExists) {
      html += `
        <div class="suggestion-item" id="sugAddCustom">
          <span class="sug-left sug-custom">+ Добавить «${escapeHtml(el.productInput.value.trim())}»</span>
          <span class="sug-cat">Свой товар</span>
        </div>
      `;
    }

    el.suggestionsBox.innerHTML = html;
    el.suggestionsBox.classList.remove('hidden');

    // Теперь нажатие на подсказку подставляет товар и предлагает выбрать количество!
    el.suggestionsBox.querySelectorAll('.suggestion-item[data-idx]').forEach(node => {
      node.addEventListener('click', () => {
        const item = matches[Number(node.dataset.idx)];
        showQuickQtyBar(item);
      });
    });

    const customBtn = document.getElementById('sugAddCustom');
    if (customBtn) {
      customBtn.addEventListener('click', () => openCategoryModal(el.productInput.value.trim()));
    }
  }

  el.productInput.addEventListener('input', renderSuggestions);

  function handleManualAdd() {
    const raw = el.productInput.value.trim();
    if (!raw) return;

    if (state.selectedCatalogItem && state.selectedCatalogItem.name === raw) {
      addItemToDay(state.selectedCatalogItem.name, state.selectedCatalogItem.cat, state.selectedCatalogItem.unit);
      return;
    }

    const found = getAllCatalog().find(p => p.name.toLowerCase() === raw.toLowerCase());
    if (found) {
      addItemToDay(found.name, found.cat, found.unit);
    } else {
      openCategoryModal(raw);
    }
  }

  el.btnQuickAdd.addEventListener('click', handleManualAdd);
  el.productInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') handleManualAdd();
  });
  el.qtyInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') handleManualAdd();
  });

  // Модалка выбора категории для нового товара
  function openCategoryModal(productName) {
    state.pendingCustomName = productName;
    el.modalProductName.textContent = productName;
    el.modalCategories.innerHTML = CATEGORIES.map(cat => `
      <button class="cat-chip" data-cat="${cat.id}">${cat.emoji} ${cat.name}</button>
    `).join('');

    el.modalCategories.querySelectorAll('.cat-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        const catId = btn.dataset.cat;
        const name = state.pendingCustomName;
        if (!getAllCatalog().some(p => p.name.toLowerCase() === name.toLowerCase())) {
          state.customProducts.push({ name, cat: catId, unit: 'шт' });
          saveCustomProducts();
        }
        el.categoryModal.classList.add('hidden');
        addItemToDay(name, catId, 'шт');
      });
    });

    el.categoryModal.classList.remove('hidden');
  }

  el.modalCancel.addEventListener('click', () => {
    el.categoryModal.classList.add('hidden');
  });

  // Модалка редактирования количества уже добавленного товара
  function openEditQtyModal(item) {
    state.editingItemId = item.id;
    el.editQtyTitle.textContent = item.name;
    el.editQtyInput.value = item.qty;
    el.editQtyModal.classList.remove('hidden');
    el.editQtyInput.focus();
  }

  function stepQuantity(delta) {
    const val = el.editQtyInput.value.trim();
    const match = val.match(/^([\d.,]+)\s*(.*)$/);
    if (!match) {
      el.editQtyInput.value = delta > 0 ? '2 шт' : '1 шт';
      return;
    }
    let num = parseFloat(match[1].replace(',', '.'));
    const unit = match[2] || 'шт';

    if (delta > 0) {
      num = num < 1 ? 1 : num + 1;
    } else {
      if (num > 1) num = num - 1;
      else if (num > 0.5) num = 0.5;
    }
    num = Number(num.toFixed(2));
    el.editQtyInput.value = `${num} ${unit}`.trim();
  }

  el.qtyMinus.addEventListener('click', () => stepQuantity(-1));
  el.qtyPlus.addEventListener('click', () => stepQuantity(1));
  el.editQtyCancel.addEventListener('click', () => el.editQtyModal.classList.add('hidden'));

  function saveEditedQty() {
    const list = state.itemsByDate[state.selectedKey] || [];
    const target = list.find(i => i.id === state.editingItemId);
    const newVal = el.editQtyInput.value.trim();
    if (target && newVal) {
      target.qty = newVal;
      saveItems();
      renderList();
    }
    el.editQtyModal.classList.add('hidden');
  }

  el.editQtySave.addEventListener('click', saveEditedQty);
  el.editQtyInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') saveEditedQty();
  });

  // Отрисовка списка покупок
  function renderList() {
    const selDate = fromDateKey(state.selectedKey);
    const dow = DOW_FULL[selDate.getDay()];
    const prefix = state.selectedKey === todayKey ? 'Сегодня, ' : '';
    el.selectedDayTitle.textContent = `${prefix}${selDate.getDate()} ${MONTHS_GEN[selDate.getMonth()]} (${dow})`;

    const items = state.itemsByDate[state.selectedKey] || [];
    const boughtCount = items.filter(i => i.bought).length;

    if (items.length === 0) {
      el.listStats.textContent = 'Список пуст';
      el.listActions.innerHTML = '';
      el.shoppingList.innerHTML = `
        <div class="empty-state">
          На этот день покупок пока нет.<br>
          Начните вводить продукт или бытовую химию в поле выше.
        </div>
      `;
      return;
    }

    el.listStats.textContent = `Куплено: ${boughtCount} из ${items.length}`;
    el.listActions.innerHTML = boughtCount > 0
      ? `<button class="action-link" id="btnClearBought">Убрать купленное</button>`
      : '';

    const clearBtn = document.getElementById('btnClearBought');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        state.itemsByDate[state.selectedKey] = items.filter(i => !i.bought);
        if (state.itemsByDate[state.selectedKey].length === 0) {
          delete state.itemsByDate[state.selectedKey];
        }
        saveItems();
        renderCalendar();
        renderList();
      });
    }

    let html = '';
    CATEGORIES.forEach(cat => {
      const catItems = items
        .filter(i => i.cat === cat.id)
        .sort((a, b) => Number(a.bought) - Number(b.bought));

      if (catItems.length === 0) return;

      html += `<div class="cat-header">${cat.emoji} ${cat.name}</div>`;
      catItems.forEach(item => {
        html += `
          <div class="shopping-row ${item.bought ? 'bought' : ''}" data-id="${item.id}">
            <span class="row-name">${escapeHtml(item.name)}</span>
            <div class="row-right">
              <span class="row-qty" data-qty-id="${item.id}" title="Изменить количество">${escapeHtml(item.qty)}</span>
              <button class="del-btn" data-del="${item.id}" title="Удалить">×</button>
            </div>
          </div>
        `;
      });
    });

    el.shoppingList.innerHTML = html;

    // Перечёркивание по нажатию на строчку
    el.shoppingList.querySelectorAll('.shopping-row').forEach(row => {
      row.addEventListener('click', () => {
        const id = Number(row.dataset.id);
        const list = state.itemsByDate[state.selectedKey] || [];
        const target = list.find(i => i.id === id);
        if (target) {
          target.bought = !target.bought;
          saveItems();
          renderCalendar();
          renderList();
        }
      });
    });

    // Редактирование количества по нажатию на плашку количества
    el.shoppingList.querySelectorAll('.row-qty').forEach(qtyEl => {
      qtyEl.addEventListener('click', e => {
        e.stopPropagation();
        const id = Number(qtyEl.dataset.qtyId);
        const list = state.itemsByDate[state.selectedKey] || [];
        const target = list.find(i => i.id === id);
        if (target) openEditQtyModal(target);
      });
    });

    // Удаление строки
    el.shoppingList.querySelectorAll('.del-btn').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const id = Number(btn.dataset.del);
        state.itemsByDate[state.selectedKey] = (state.itemsByDate[state.selectedKey] || [])
          .filter(i => i.id !== id);
        if (state.itemsByDate[state.selectedKey].length === 0) {
          delete state.itemsByDate[state.selectedKey];
        }
        saveItems();
        renderCalendar();
        renderList();
      });
    });
  }

  if ('serviceWorker' in navigator && !window.Capacitor) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  renderTodayHeader();
  renderCalendar();
  renderList();
})();