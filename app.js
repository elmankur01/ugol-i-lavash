(function () {
  'use strict';

  var KEY = 'ugol-i-lavash:cart';
  var MAX = 99;
  var $ = function (id) { return document.getElementById(id); };
  var money = function (n) { return n.toLocaleString('ru-RU') + ' ₽'; };
  var items = {};   // id -> позиция меню
  var addons = {};  // id -> добавка
  var cart = [];    // строки корзины: { id, addons: [], qty }

  window.ADDONS.forEach(function (a) { addons[a.id] = a; });
  // варианты (соус, чай) хранятся в строке корзины так же, как добавки, но бесплатны
  window.MENU.forEach(function (group) {
    group.items.forEach(function (item) {
      (item.choices || []).forEach(function (c) { addons[c.id] = { id: c.id, name: c.name, price: 0 }; });
    });
  });

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function button(cls, text, label, action) {
    var node = el('button', cls, text);
    node.type = 'button';
    if (label) node.setAttribute('aria-label', label);
    if (action) node.dataset.action = action;
    return node;
  }

  function allowed(item) {
    if (item.choices) return item.choices.map(function (c) { return addons[c.id]; });
    if (!item.hasAddons) return [];
    var without = item.without || [];
    return window.ADDONS.filter(function (a) { return without.indexOf(a.id) === -1; });
  }

  // анимации выключаются, если в системе просят меньше движения
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Звуки синтезируются в браузере, файлов нет. Выбор «без звука» запоминается.
  var SOUND_KEY = 'ugol-i-lavash:sound';
  var audio = null;
  var muted = false;
  try { muted = localStorage.getItem(SOUND_KEY) === 'off'; } catch (e) {}

  // ноты: [частота, задержка, длительность]
  var SOUNDS = {
    tap: [[520, 0, 0.05]],
    add: [[520, 0, 0.07], [780, 0.06, 0.1]],
    remove: [[420, 0, 0.07], [280, 0.06, 0.1]],
    combo: [[523, 0.15, 0.12], [659, 0.27, 0.12], [784, 0.39, 0.12], [1047, 0.51, 0.3]],
    done: [[660, 0, 0.1], [990, 0.1, 0.25]],
    error: [[200, 0, 0.12], [160, 0.14, 0.18]]
  };

  function play(name) {
    var Context = window.AudioContext || window.webkitAudioContext;
    if (muted || !Context) return;
    try {
      audio = audio || new Context();
      if (audio.state === 'suspended') audio.resume();
      SOUNDS[name].forEach(function (note) {
        var start = audio.currentTime + note[1];
        var osc = audio.createOscillator();
        var gain = audio.createGain();
        osc.type = 'triangle';
        osc.frequency.value = note[0];
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.12, start + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + note[2]);
        osc.connect(gain);
        gain.connect(audio.destination);
        osc.start(start);
        osc.stop(start + note[2] + 0.02);
      });
    } catch (e) {} // без звука сайт работает так же
  }

  function showSound() {
    $('sound').textContent = muted ? '🔇' : '🔊';
    $('sound').setAttribute('aria-pressed', String(!muted));
  }
  showSound();
  $('sound').addEventListener('click', function () {
    muted = !muted;
    try { localStorage.setItem(SOUND_KEY, muted ? 'off' : 'on'); } catch (e) {}
    showSound();
    play('add');
  });

  // какой звук у нажатой кнопки; захват — чтобы успеть до перерисовки корзины
  document.addEventListener('click', function (event) {
    var target = event.target.closest('button, a.btn, .tabs a, .combo-step');
    if (!target || target.id === 'sound' || target.type === 'submit') return;
    var action = target.dataset.action;
    if (target.classList.contains('add') || action === 'plus') play('add');
    else if (action === 'minus' || action === 'remove' || target.id === 'clear') play('remove');
    else play('tap');
  }, true);
  document.addEventListener('change', function (event) {
    if (event.target.type === 'checkbox' || event.target.type === 'radio') play('tap');
  }, true);

  // сумма не прыгает, а «докручивается» до нового значения
  function rollMoney(node, value) {
    var from = Number(node.dataset.value || 0);
    node.dataset.value = value;
    cancelAnimationFrame(node.frame);
    clearTimeout(node.settle);
    if (calm.matches || document.hidden || from === value) {
      node.textContent = money(value);
      return;
    }
    var start = performance.now();
    (function tick(now) {
      var p = Math.min(1, Math.max(0, (now - start) / 450));
      node.textContent = money(Math.round(from + (value - from) * (1 - Math.pow(1 - p, 3))));
      if (p < 1) node.frame = requestAnimationFrame(tick);
    })(start);
    // на случай, если кадры не рисуются
    node.settle = setTimeout(function () {
      cancelAnimationFrame(node.frame);
      node.textContent = money(value);
    }, 600);
  }

  // фото блюда «летит» в корзину
  function flyToCart(row) {
    var photo = row.querySelector('.photo');
    // на телефоне — нижняя полоса, на компьютере — корзина справа
    var target = getComputedStyle($('bar')).display !== 'none' ? $('bar') : $('order-title');
    if (calm.matches || !photo || !photo.animate) return;
    var a = photo.getBoundingClientRect();
    var b = target.getBoundingClientRect();
    var ghost = photo.cloneNode();
    ghost.className = 'ghost';
    ghost.alt = '';
    ghost.style.left = a.left + a.width / 2 - 36 + 'px';
    ghost.style.top = Math.max(60, Math.min(window.innerHeight - 140, a.top + a.height / 2 - 36)) + 'px';
    document.body.appendChild(ghost);
    var dx = b.left + b.width / 2 - 36 - parseFloat(ghost.style.left);
    var dy = b.top + b.height / 2 - 36 - parseFloat(ghost.style.top);
    var flight = ghost.animate([
      { transform: 'translate(0, 0) scale(1.4)', opacity: 1 },
      { transform: 'translate(' + dx * 0.5 + 'px, ' + (dy * 0.5 - 90) + 'px) scale(1) rotate(8deg)', opacity: 1, offset: 0.55 },
      { transform: 'translate(' + dx + 'px, ' + dy + 'px) scale(.25) rotate(24deg)', opacity: .2 }
    ], { duration: 650, easing: 'cubic-bezier(.4, 0, .2, 1)' });
    flight.onfinish = function () {
      ghost.remove();
      target.animate([{ scale: '1' }, { scale: '1.05' }, { scale: '1' }], { duration: 260 });
    };
    // на случай, если анимация не доиграла
    setTimeout(function () { ghost.remove(); }, 900);
  }

  // одно и то же блюдо с разными добавками — разные строки
  function keyOf(id, extra) { return id + '|' + extra.join(','); }
  function findLine(key) {
    return cart.filter(function (l) { return keyOf(l.id, l.addons) === key; })[0];
  }
  function unitPrice(id, extra) {
    return extra.reduce(function (sum, a) { return sum + addons[a].price; }, items[id].price);
  }
  function extraNames(extra) {
    return extra.map(function (a) { return addons[a].name.toLowerCase(); }).join(', ');
  }
  function totals() {
    return cart.reduce(function (t, l) {
      t.count += l.qty;
      t.sum += l.qty * unitPrice(l.id, l.addons);
      return t;
    }, { count: 0, sum: 0 });
  }

  // Комбо: сколько наборов собрано, какая скидка и чего не хватает
  var COMBO = window.COMBO;
  var groupOf = {};
  window.MENU.forEach(function (group) {
    group.items.forEach(function (item) {
      if (item.combo !== false) groupOf[item.id] = group.id;
    });
  });

  function combo() {
    var units = COMBO.parts.map(function (part) {
      var prices = [];
      cart.forEach(function (l) {
        if (groupOf[l.id] !== part.group) return;
        for (var n = 0; n < l.qty; n++) prices.push(unitPrice(l.id, l.addons));
      });
      return prices.sort(function (a, b) { return b - a; });
    });
    var sets = Math.min.apply(null, units.map(function (u) { return u.length; }));
    // в наборы идут самые дорогие блюда — так выгоднее покупателю
    var base = units.reduce(function (sum, u) {
      return sum + u.slice(0, sets).reduce(function (s, p) { return s + p; }, 0);
    }, 0);
    return {
      sets: sets,
      discount: Math.round(base * COMBO.percent / 100),
      has: units.map(function (u) { return u.length > 0; }),
      missing: COMBO.parts.filter(function (p, i) { return !units[i].length; }).map(function (p) { return p.need; })
    };
  }

  $('combo-title').textContent = 'Соберите комбо — скидка ' + COMBO.percent + '%';
  COMBO.parts.forEach(function (part, i) {
    var step = el('a', 'combo-step');
    step.href = '#' + part.group;
    var mark = el('b', '', i + 1);
    mark.setAttribute('aria-hidden', 'true');
    step.append(mark, el('span', '', part.name));
    $('combo-steps').appendChild(step);
  });

  // праздничный салют, когда комбо собралось
  function burst() {
    if (calm.matches || !document.body.animate) return;
    var bar = getComputedStyle($('bar')).display !== 'none' ? $('bar') : $('order-title');
    var box = bar.getBoundingClientRect();
    for (var n = 0; n < 28; n++) {
      var bit = el('i', 'confetti');
      bit.style.left = box.left + box.width / 2 + 'px';
      bit.style.top = box.top + 'px';
      bit.style.background = ['var(--yellow)', 'var(--ember)', 'var(--cream)'][n % 3];
      document.body.appendChild(bit);
      var x = Math.random() * 280 - 140;
      var y = -60 - Math.random() * 180;
      bit.animate([
        { transform: 'translate(0, 0) rotate(0deg)', opacity: 1 },
        { transform: 'translate(' + x + 'px, ' + y + 'px) rotate(220deg)', opacity: 1, offset: 0.6 },
        { transform: 'translate(' + x * 1.3 + 'px, ' + (y + 120) + 'px) rotate(420deg)', opacity: 0 }
      ], { duration: 900 + Math.random() * 400, easing: 'cubic-bezier(.2, .6, .4, 1)', fill: 'forwards' });
      setTimeout(function (node) { node.remove(); }, 1400, bit);
    }
  }

  var lastSets = null; // null — страница только открылась, салют не нужен

  function renderCombo(c) {
    Array.from($('combo-steps').children).forEach(function (step, i) {
      var done = c.has[i];
      step.classList.toggle('done', done);
      step.querySelector('b').textContent = done ? '✓' : i + 1;
      step.setAttribute('aria-label', COMBO.parts[i].name + (done ? ', выбрано' : ', не выбрано'));
    });
    var text = c.sets
      ? 'Комбо собрано' + (c.sets > 1 ? ' ×' + c.sets : '') + '! Скидка ' + money(c.discount)
      : 'Добавьте ' + c.missing.join(', ').replace(/, ([^,]*)$/, ' и $1');
    if ($('combo-text').textContent !== text) $('combo-text').textContent = text;
    $('combo').classList.toggle('ready', c.sets > 0);

    $('discount').hidden = !c.discount;
    $('discount-sum').textContent = '−' + money(c.discount);
    $('combo-hint').hidden = c.sets > 0 || !cart.length;
    $('combo-hint').textContent = text + ' — скидка ' + COMBO.percent + '% за комбо';

    if (lastSets !== null && c.sets > lastSets) {
      burst();
      if (audio) play('combo');
    }
    lastSets = c.sets;
  }

  // Меню строится из menu.js
  window.MENU.forEach(function (group) {
    var tab = el('a', '', group.title);
    tab.href = '#' + group.id;
    $('tabs').appendChild(tab);

    var section = el('div', 'group');
    section.id = group.id;
    section.appendChild(el('h3', '', group.title));

    group.items.forEach(function (item) {
      item.hasAddons = !!group.addons;
      items[item.id] = item;

      var row = el('article', 'item');
      row.dataset.id = item.id;
      if (item.photo) {
        var img = el('img', 'photo');
        img.alt = item.name;
        img.loading = 'lazy';
        img.width = 640;
        img.height = 400;
        // нет файла — убираем картинку, чтобы не было «битого» значка
        img.onerror = function () {
          this.parentElement.classList.remove('has-photo');
          this.remove();
        };
        img.src = item.photo;
        row.classList.add('has-photo');
        row.appendChild(img);
      }
      row.appendChild(el('h4', '', item.name));
      row.appendChild(el('span', 'price', money(item.price)));
      row.appendChild(el('p', '', item.desc));

      if (item.hasAddons || item.choices) {
        var extras = el('fieldset', 'extras');
        extras.setAttribute('aria-label', (item.choices ? 'Выбор: ' : 'Добавки: ') + item.name);
        allowed(item).forEach(function (a, i) {
          var label = el('label', 'chip');
          var box = el('input');
          box.type = item.choices ? 'radio' : 'checkbox';
          box.name = 'extra-' + item.id;
          box.value = a.id;
          box.autocomplete = 'off';
          box.checked = Boolean(item.choices) && i === 0;
          label.append(box, el('span', '', a.name + (a.price ? ' +' + money(a.price) : '')));
          extras.appendChild(label);
        });
        row.appendChild(extras);
        var addButton = button('add', '');
        setAdd(addButton, item.id, 'В корзину · ' + money(item.price));
        row.classList.add('has-extras');
        row.appendChild(addButton);
      } else {
        var step = el('div', 'step');
        step.append(
          button('minus', '−', 'Убрать: ' + item.name, 'minus'),
          el('output', '', '0'),
          button('plus', '+', 'Добавить: ' + item.name, 'plus')
        );
        row.appendChild(step);
      }
      section.appendChild(row);
    });
    $('menu-list').appendChild(section);
  });

  // Сохранённая корзина. Любая ошибка в данных — начинаем с пустой.
  function load() {
    try {
      var data = JSON.parse(localStorage.getItem(KEY));
      if (!Array.isArray(data)) return [];
      var seen = {};
      var lines = [];
      data.forEach(function (l) {
        var has = Object.prototype.hasOwnProperty;
        if (typeof l.id !== 'string' || !has.call(items, l.id) || !Array.isArray(l.addons)) throw new Error('bad line');
        if (!Number.isInteger(l.qty) || l.qty < 1 || l.qty > MAX) throw new Error('bad qty');
        // порядок добавок берём из меню; лишние и повторы — признак порчи
        // «Без лука» убрали у блюд без лука — из старых корзин просто выкидываем её
        var saved = l.addons.filter(function (a) {
          return a !== 'noonion' || (items[l.id].without || []).indexOf(a) === -1;
        });
        var extra = allowed(items[l.id]).map(function (a) { return a.id; })
          .filter(function (a) { return saved.indexOf(a) !== -1; });
        if (extra.length !== saved.length) throw new Error('bad addons');
        if (items[l.id].choices) {
          if (extra.length > 1) throw new Error('bad choice');
          // корзина, сохранённая до появления выбора, получает первый вариант
          if (!extra.length) extra = [items[l.id].choices[0].id];
        }
        var key = keyOf(l.id, extra);
        var stripped = saved.length !== l.addons.length;
        var same = seen[key];
        if (same && !stripped && !same.stripped) throw new Error('duplicate');
        if (same) {
          same.line.qty = Math.min(MAX, same.line.qty + l.qty);
          return;
        }
        var line = { id: l.id, addons: extra, qty: l.qty };
        seen[key] = { line: line, stripped: stripped };
        lines.push(line);
      });
      return lines;
    } catch (e) {
      return [];
    }
  }

  function add(id, extra) {
    var line = findLine(keyOf(id, extra));
    if (line && line.qty >= MAX) return false;
    if (line) line.qty += 1;
    else cart.push({ id: id, addons: extra, qty: 1 });
    return true;
  }

  function remove(line) {
    cart.splice(cart.indexOf(line), 1);
  }

  function render() {
    var t = totals();
    var c = combo();
    var pay = t.sum - c.discount;
    var list = $('order-list');
    list.textContent = '';

    cart.forEach(function (line) {
      var item = items[line.id];
      var name = item.name + (line.addons.length ? ', ' + extraNames(line.addons) : '');
      var li = el('li');
      li.dataset.key = keyOf(line.id, line.addons);

      var top = el('div', 'line-top');
      top.append(el('span', '', item.name), el('span', 'line-sum', money(line.qty * unitPrice(line.id, line.addons))));
      li.appendChild(top);
      if (line.addons.length) li.appendChild(el('div', 'line-extra', extraNames(line.addons)));

      var step = el('div', 'step');
      var minus = button('minus', '−', 'Убавить: ' + name, 'minus');
      var plus = button('plus', '+', 'Прибавить: ' + name, 'plus');
      minus.disabled = line.qty <= 1;
      plus.disabled = line.qty >= MAX;
      step.append(minus, el('output', '', line.qty), plus, button('link remove', 'Удалить', 'Удалить: ' + name, 'remove'));
      li.appendChild(step);
      list.appendChild(li);
    });

    // счётчики у закусок и напитков
    document.querySelectorAll('#menu-list .item > .step').forEach(function (step) {
      var line = findLine(keyOf(step.parentElement.dataset.id, []));
      var n = line ? line.qty : 0;
      step.querySelector('output').textContent = n;
      step.querySelector('.minus').disabled = n === 0;
      step.querySelector('.plus').disabled = n >= MAX;
    });

    renderCombo(c);
    rollMoney($('total'), pay);
    $('empty').hidden = t.count > 0;
    $('checkout').hidden = t.count === 0 || !$('form').hidden;
    if (t.count === 0) showForm(false);
    $('clear').hidden = t.count === 0;
    $('bar-count').textContent = t.count ? 'Позиций: ' + t.count : 'Корзина пуста';
    if (t.count) rollMoney($('bar-total'), pay);
    else { rollMoney($('bar-total'), 0); clearTimeout($('bar-total').settle); cancelAnimationFrame($('bar-total').frame); $('bar-total').textContent = ''; }
    $('status').textContent = '';

    try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch (e) {}
  }

  // на телефоне открытая корзина блокирует страницу под собой
  function toggle(open) {
    $('order').classList.toggle('open', open);
    $('bar').setAttribute('aria-expanded', String(open));
    $('backdrop').hidden = !open;
    document.body.classList.toggle('sheet-open', open);
    document.querySelectorAll('.hero, .contacts, footer, #menu-title, #combo, #tabs, #menu-list, #bar')
      .forEach(function (node) { node.inert = open; });
    if (open) {
      $('order').setAttribute('role', 'dialog');
      $('order').setAttribute('aria-modal', 'true');
    } else {
      $('order').removeAttribute('role');
      $('order').removeAttribute('aria-modal');
    }
  }

  function closeSheet() {
    if (!$('order').classList.contains('open')) return;
    toggle(false);
    $('bar').focus();
  }

  // переносит фокус на видимый элемент корзины
  function focusCart() {
    var close = $('close');
    (close.offsetParent ? close : $('order-title')).focus();
  }

  function setAdd(node, id, text) {
    node.textContent = text;
    node.setAttribute('aria-label', text + ' — ' + items[id].name);
  }

  function syncWay() {
    $('address-box').hidden = !isDelivery();
    $('address').required = isDelivery();
  }

  function showForm(open) {
    $('form').hidden = !open;
    $('checkout').setAttribute('aria-expanded', String(open));
    $('checkout').hidden = open || cart.length === 0;
  }

  function isDelivery() {
    return $('form').elements.way.value === 'delivery';
  }

  // показывает или убирает ошибку под полем; возвращает true, если поле заполнено
  function check(id) {
    var ok = $(id).value.trim() !== '';
    $(id).setAttribute('aria-invalid', String(!ok));
    $(id + '-error').hidden = ok;
    return ok;
  }

  function checked(row) {
    return Array.from(row.querySelectorAll('.extras input:checked')).map(function (box) { return box.value; });
  }

  $('menu-list').addEventListener('change', function (event) {
    var row = event.target.closest('.item');
    setAdd(row.querySelector('.add'), row.dataset.id, 'В корзину · ' + money(unitPrice(row.dataset.id, checked(row))));
  });

  $('menu-list').addEventListener('click', function (event) {
    var target = event.target.closest('button');
    if (!target) return;
    var row = target.closest('.item');
    var id = row.dataset.id;

    if (target.classList.contains('add')) {
      var extra = checked(row);
      var added = add(id, extra);
      if (added) flyToCart(row);
      var name = items[id].name + (extra.length ? ', ' + extraNames(extra) : '');
      if (added) row.querySelectorAll('.extras input[type="checkbox"]').forEach(function (box) { box.checked = false; });
      setAdd(target, id, added ? 'Добавлено ✓' : 'Максимум ' + MAX);
      $('announce').textContent = added ? 'Добавлено: ' + name : 'Уже максимум: ' + name;
      clearTimeout(target.timer);
      target.timer = setTimeout(function () {
        setAdd(target, id, 'В корзину · ' + money(unitPrice(id, checked(row))));
      }, 1200);
    } else if (target.dataset.action === 'plus') {
      if (add(id, [])) flyToCart(row);
    } else {
      var line = findLine(keyOf(id, []));
      if (line && --line.qty < 1) remove(line);
    }
    render();
    // кнопка отключилась под фокусом — переходим на соседнюю
    if (target.disabled) row.querySelector('.step button:not(:disabled)').focus();
  });

  $('order-list').addEventListener('click', function (event) {
    var target = event.target.closest('button');
    if (!target) return;
    var key = target.closest('li').dataset.key;
    var action = target.dataset.action;
    var line = findLine(key);
    if (!line) return;
    if (action === 'plus') line.qty = Math.min(MAX, line.qty + 1);
    else if (action === 'minus') line.qty = Math.max(1, line.qty - 1);
    else remove(line);
    render();

    // список перерисован — возвращаем фокус на место
    var li = Array.from($('order-list').children).filter(function (n) { return n.dataset.key === key; })[0];
    if (!li) return focusCart();
    (li.querySelector('[data-action="' + action + '"]:not(:disabled)') || li.querySelector('button:not(:disabled)')).focus();
  });

  $('bar').addEventListener('click', function () {
    toggle(true);
    $('close').focus();
  });
  $('close').addEventListener('click', closeSheet);
  $('backdrop').addEventListener('click', closeSheet);
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') closeSheet();
  });
  window.matchMedia('(min-width: 900px)').addEventListener('change', function () { toggle(false); });
  $('clear').addEventListener('click', function () {
    cart = [];
    render();
    focusCart();
  });

  $('checkout').addEventListener('click', function () {
    showForm(true);
    $('name').focus();
  });

  $('form').addEventListener('change', function (event) {
    if (event.target.name === 'way') syncWay();
  });

  // ошибка пропадает, как только поле заполнили
  $('form').addEventListener('input', function (event) {
    var field = event.target;
    if (field.getAttribute('aria-invalid') === 'true') check(field.id);
    $('status').textContent = '';
  });

  $('form').addEventListener('submit', function (event) {
    event.preventDefault();
    if (!cart.length) return;
    var bad = ['name'].concat(isDelivery() ? ['address'] : []).filter(function (id) { return !check(id); });
    if (bad.length) {
      play('error');
      $(bad[0]).focus();
      return;
    }
    // учебный проект: заказ никуда не отправляется
    play('done');
    $('status').textContent = 'Это учебный проект: заказ никуда не отправлен.';
    $('status').scrollIntoView({ block: 'nearest' });
  });

  // корзину изменили в другой вкладке
  window.addEventListener('storage', function (event) {
    if (event.key !== KEY && event.key !== null) return;
    cart = load();
    render();
  });

  // браузер мог восстановить выбор «Доставка» после перезагрузки
  window.addEventListener('pageshow', syncWay);

  // подсветка раздела, который сейчас на экране
  function markTab() {
    var current = null;
    document.querySelectorAll('.group').forEach(function (group) {
      if (group.getBoundingClientRect().top <= 90) current = group.id;
    });
    document.querySelectorAll('#tabs a').forEach(function (tab) {
      if (tab.hash === '#' + current) tab.setAttribute('aria-current', 'true');
      else tab.removeAttribute('aria-current');
    });
  }
  window.addEventListener('scroll', markTab, { passive: true });

  // искры от огня на первом экране
  if (!calm.matches) {
    var sparks = el('div', 'sparks');
    sparks.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < 22; i++) {
      var spark = el('i');
      spark.style.left = 40 + Math.random() * 58 + '%';
      spark.style.animationDuration = 3 + Math.random() * 4 + 's';
      spark.style.animationDelay = -Math.random() * 7 + 's';
      spark.style.setProperty('--drift', Math.random() * 90 - 45 + 'px');
      sparks.appendChild(spark);
    }
    document.querySelector('.hero').appendChild(sparks);
  }

  // карточки плавно появляются при прокрутке
  if (!calm.matches && 'IntersectionObserver' in window) {
    var seen = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('seen');
        seen.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -40px' });
    document.querySelectorAll('.item').forEach(function (row) {
      row.classList.add('reveal');
      seen.observe(row);
    });
  }

  cart = load();
  render();
})();
