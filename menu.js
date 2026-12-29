// Всё меню и цены — только здесь. Цены в рублях, данные учебные.
// id у каждой позиции должен быть уникальным.
// Фото: положите файл в папку img под именем из поля photo.
// Пока файла нет, позиция показывается без картинки.
// Добавки к шаурме (раздел с addons: true).
// Чтобы убрать добавку у конкретной позиции, впишите её id в поле without.
window.ADDONS = [
  { id: 'cheese', name: 'Сыр', price: 40 },
  { id: 'hot', name: 'Острый соус', price: 30 },
  { id: 'meat', name: 'Двойное мясо', price: 90 },
  { id: 'noonion', name: 'Без лука', price: 0 }
];

// Комбо: по одному блюду из каждого раздела — скидка на эти три блюда.
// percent — размер скидки; позиция с combo: false в комбо не считается.
window.COMBO = {
  percent: 10,
  parts: [
    { group: 'shawarma', name: 'Шаурма', need: 'шаурму' },
    { group: 'snacks', name: 'Закуска', need: 'закуску' },
    { group: 'drinks', name: 'Напиток', need: 'напиток' }
  ]
};

window.MENU = [
  {
    id: 'shawarma',
    title: 'Шаурма',
    addons: true,
    items: [
      { id: 'classic', photo: 'img/classic.jpeg', name: 'Классическая с курицей', desc: 'Курица с гриля, капуста, огурец, помидор, белый соус', price: 220, without: ['noonion'] },
      { id: 'spicy', photo: 'img/spicy.jpeg', name: 'Острая', desc: 'Курица, халапеньо, маринованный лук, красный соус', price: 240 },
      { id: 'beef', photo: 'img/beef.jpeg', name: 'С говядиной', desc: 'Говядина, помидор, лук с зеленью, чесночный соус', price: 290 },
      { id: 'cheese', photo: 'img/cheese.jpeg', name: 'Сырная', desc: 'Курица, сыр, огурец, сырный соус', price: 260, without: ['noonion'] },
      { id: 'veg', photo: 'img/veg.jpeg', name: 'Овощная с фалафелем', desc: 'Фалафель, свежие овощи, соус тахини', price: 200, without: ['meat', 'noonion'] }
    ]
  },
  {
    id: 'snacks',
    title: 'Закуски',
    items: [
      { id: 'fries', photo: 'img/fries.jpeg', name: 'Картофель фри', desc: 'Порция 120 г', price: 120 },
      { id: 'nuggets', photo: 'img/nuggets.jpeg', name: 'Наггетсы', desc: '6 штук', price: 150 },
      { id: 'falafel', photo: 'img/falafel.jpeg', name: 'Фалафель', desc: '5 шариков и соус тахини', price: 140 },
      { id: 'sauce', photo: 'img/sauce.jpeg', name: 'Соус', desc: 'Белый, красный или чесночный', price: 40, combo: false,
        choices: [{ id: 'white', name: 'Белый' }, { id: 'red', name: 'Красный' }, { id: 'garlic', name: 'Чесночный' }] }
    ]
  },
  {
    id: 'drinks',
    title: 'Напитки',
    items: [
      { id: 'ayran', photo: 'img/ayran.jpeg', name: 'Айран', desc: '0,3 л', price: 70 },
      { id: 'tea', photo: 'img/tea.jpeg', name: 'Чай', desc: 'Чёрный или зелёный, 0,3 л', price: 50,
        choices: [{ id: 'black', name: 'Чёрный' }, { id: 'green', name: 'Зелёный' }] },
      { id: 'compote', photo: 'img/compote.jpeg', name: 'Компот', desc: '0,4 л', price: 80 },
      { id: 'water', photo: 'img/water.jpeg', name: 'Вода', desc: '0,5 л, без газа', price: 60 }
    ]
  }
];
