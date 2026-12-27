'use strict';

const $ = selector => document.querySelector(selector);
const tabs = [...document.querySelectorAll('.tabs button')];
const grid = $('#grid');
const prefix = 'linkday:visited:';
const clockFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone:'Asia/Tokyo', hourCycle:'h23', hour:'2-digit', minute:'2-digit', second:'2-digit'
});
const dayFormat = new Intl.DateTimeFormat('vi-VN', {
  timeZone:'Asia/Tokyo', weekday:'long', day:'numeric', month:'long', year:'numeric'
});
// Japan uses UTC+9 year-round. Never use the device's local calendar for the reset.
const dayMs = 86400000;
const jstOffset = 9 * 3600000;
const tokyoDay = ms => Math.floor((ms + jstOffset) / dayMs);
let day, mode = 'all';
const visits = new Map();
let storage;
try {
  storage = window.localStorage;
  storage.setItem('linkday:test','1');
  storage.removeItem('linkday:test');
} catch { storageUnavailable(); }

function storageUnavailable() {
  storage = null;
  $('#notice').hidden = false;
}
function save(key, value) {
  try {
    if (value === null) storage?.removeItem(key);
    else storage?.setItem(key, String(value));
  } catch { storageUnavailable(); }
}
function theme(dark) {
  document.documentElement.classList.toggle('dark', dark);
  $('#theme use').setAttribute('href',dark ? '#sun' : '#moon');
  $('#theme').title = dark ? 'Chế độ sáng' : 'Chế độ tối';
}
theme(storage?.getItem('linkday:theme') === 'dark');
$('#theme').onclick = () => {
  const dark = !document.documentElement.classList.contains('dark');
  theme(dark);
  save('linkday:theme',dark ? 'dark' : 'light');
};
$('#help').onclick = () => $('#about').showModal();
$('#dismiss').onclick = () => $('#about').close();

function mark(site, opened) {
  const now = Date.now();
  if (day !== tokyoDay(now)) refresh(now);
  if (opened) visits.set(site.name,now);
  else visits.delete(site.name);
  save(prefix + site.name,opened ? now : null);
  render();
}

const cards = sites.map(site => {
  const box = document.createElement('article');
  const host = new URL(site.url).hostname.replace(/^www\./, '');
  box.className = 'card';
  box.innerHTML = `<a target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">
    <img width="46" height="46" alt="">
    <span class="words"><strong></strong><small></small></span>
    <svg aria-hidden="true"><use href="#arrow"/></svg></a>
    <button class="undo" hidden><svg aria-hidden="true"><use href="#check"/></svg></button>`;
  const a = box.querySelector('a');
  const undo = box.querySelector('button');
  const detail = box.querySelector('small');
  a.href = site.url;
  a.title = site.url;
  a.querySelector('img').src = 'icons/' + site.name + '.webp';
  a.querySelector('strong').textContent = site.name;
  undo.setAttribute('aria-label',undo.title='Bỏ đánh dấu ' + site.name);
  undo.onclick = () => {
    mark(site,false);
    if (!box.hidden) a.focus({preventScroll:true});
  };
  a.onclick = () => mark(site,true);
  a.onauxclick = event => { if (event.button === 1) mark(site,true); };
  grid.append(box);
  return {box,site,host,undo,detail};
});

function render() {
  const query = $('#query').value.trim().toLowerCase();
  const group = $('#group').value;
  let matched=0, visible=0, seen=0;
  for (const {box,site,host,undo,detail} of cards) {
    const timestamp = visits.get(site.name);
    const opened = timestamp !== undefined;
    const match = (!group || site.group === group) &&
      (site.name + ' ' + host).toLowerCase().includes(query);
    if (match) { matched++; if (opened) seen++; }
    box.hidden = !match || (mode === 'seen' && !opened) || (mode === 'new' && opened);
    if (!box.hidden) visible++;
    box.classList.toggle('seen', opened);
    undo.hidden = !opened;
    detail.textContent = opened ? 'Đã mở · ' + clockFormat.format(timestamp).slice(0,5) : host;
  }
  const counts = {all:matched,new:matched-seen,seen};
  for(const tab of tabs) {
    tab.setAttribute('aria-pressed', String(mode === tab.dataset.mode));
    tab.querySelector('span').textContent = counts[tab.dataset.mode];
  }
  $('#groupName').textContent = group || 'Tất cả nhóm';
  $('#total').textContent = visits.size;
  $('.stats b').textContent = '/ ' + sites.length;
  const percent = Math.round(100 * visits.size/sites.length) + '%';
  $('#percent').textContent = $('#fill').style.width = percent;
  $('.track').setAttribute('aria-valuenow',visits.size);
  $('.track').setAttribute('aria-valuemax',sites.length);
  $('#empty').hidden = visible > 0;
  $('#empty h2').textContent = !matched ? 'Không tìm thấy trang phù hợp' :
    mode === 'seen' ? 'Chưa mở trang nào hôm nay' : 'Đã mở hết các trang trong danh sách này';
}

tabs.forEach(tab => tab.onclick = () => {mode = tab.dataset.mode; render();});
$('#query').oninput = $('#group').onchange = render;
$('#clear').onclick = () => {
  $('#query').value = $('#group').value = '';
  mode = 'all';
  render();
};

function refresh(now = Date.now()) {
  day = tokyoDay(now);
  const label = dayFormat.format(now);
  $('#date').textContent = label[0].toUpperCase() + label.slice(1);
  $('#clock').textContent = clockFormat.format(now);
  // Each site has its own key so concurrent opens in other tabs don't overwrite each other.
  for (const {name} of sites) {
    const key = prefix + name;
    const value = storage ? storage.getItem(key) : visits.get(name);
    if (value != null && tokyoDay(Number(value)) === day) visits.set(name,Number(value));
    else {
      visits.delete(name);
      if (value != null) save(key,null);
    }
  }
  render();
}

function tick() {
  const now = Date.now();
  if (tokyoDay(now) !== day) refresh(now);
  else $('#clock').textContent = clockFormat.format(now);
  setTimeout(tick,1000 - (now % 1000));
}
window.addEventListener('storage', event => {
  if (event.key === 'linkday:theme') theme(event.newValue === 'dark');
  if (event.key === null || event.key.startsWith(prefix)) refresh();
});
window.addEventListener('focus', () => refresh());
window.addEventListener('pageshow', () => refresh());
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
tick();
