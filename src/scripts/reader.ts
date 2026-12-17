const modal = document.querySelector<HTMLDialogElement>('#mr-menu')!;
const root = modal.dataset.base!;
const input = modal.querySelector('input')!;
const heading = modal.querySelector('h2')!;
const status = modal.querySelector<HTMLElement>('[role=status]')!;
const list = modal.querySelector<HTMLElement>('.mr-results')!;
const clear = modal.querySelector<HTMLButtonElement>('.mr-more button')!;
const buttons = document.querySelectorAll<HTMLButtonElement>('button[data-save]');
const key = 'mr-reader-v1:' + root;
type Entry = { id: string; title: string; category: string; tags: string[] };
let entries: Entry[] | undefined;
let mode = 'search';
let persistent = true;
function read(section: string): string[] {
  try {
    const values = JSON.parse(localStorage.getItem(key + section) ?? '[]');
    if (Array.isArray(values)) return values.filter(item => typeof item === 'string');
  } catch { persistent = false; }
  return [];
}
let saved = new Set(read('saved'));
let recent = read('recent');
function write(section: string, values: string[]) {
  try { localStorage.setItem(key + section, JSON.stringify(values)); }
  catch { persistent = false; }
}
const article = document.querySelector<HTMLElement>('[data-reading-id]')?.dataset.readingId;
if (article) {
  recent = [article, ...recent.filter(id => id !== article)].slice(0, 30);
  write('recent', recent);
}
function updateButtons() {
  buttons.forEach(button => {
    const checked = saved.has(button.dataset.save!);
    button.hidden = false;
    button.setAttribute('aria-pressed', String(checked));
    button.title = checked ? '取消收藏' : '收藏文章';
    button.setAttribute('aria-label', button.title + '：' + button.dataset.title);
  });
}
function toggle(id: string) {
  if (saved.has(id)) saved.delete(id);
  else saved.add(id);
  write('saved', [...saved]);
  updateButtons();
  if (modal.open) showResults();
  if (!persistent) window.alert('無法寫入瀏覽器儲存空間，變更只保留至此頁關閉。');
}
buttons.forEach(button => button.addEventListener('click', () => toggle(button.dataset.save!)));
updateButtons();

function showResults() {
  if (!entries) return;
  const terms = input.value.toLowerCase().trim().split(/\s+/);
  const order = mode === 'saved' ? [...saved].reverse() : recent;
  let matches = entries.filter(entry => {
    if (mode !== 'search' && !order.includes(entry.id)) return false;
    const text = [entry.title, entry.category, entry.id, ...entry.tags].join(' ').toLowerCase();
    return terms.every(term => text.includes(term));
  });
  if (mode !== 'search') matches.sort((a,b) => order.indexOf(a.id) - order.indexOf(b.id));
  list.replaceChildren();
  status.textContent = matches.length ? '' : input.value ? '找不到符合的文章。' :
    mode === 'saved' ? '點文章標題旁的書籤，就能在這裡找到它。' : '還沒有閱讀紀錄。';
  clear.hidden = mode !== 'recent' || !recent.length;
  for (const entry of matches.slice(0, 50)) {
    const row = document.createElement('div');
    const link = document.createElement('a');
    link.href = root + 'posts/' + entry.id + '/';
    link.textContent = entry.title;
    row.append(link);
    if (mode === 'saved') {
      const remove = document.createElement('button');
      remove.textContent = '移除';
      remove.setAttribute('aria-label', '移除收藏：' + entry.title);
      remove.onclick = () => { toggle(entry.id); input.focus(); };
      row.append(remove);
    }
    list.append(row);
  }
  if (matches.length > 50) status.textContent = '顯示前 50 篇，可再輸入關鍵字縮小範圍。';
}
async function openMenu(section: string) {
  mode = section;
  heading.textContent = section === 'recent' ? '最近閱讀' : section === 'saved' ? '我的收藏' : '搜尋文章';
  input.value = '';
  list.replaceChildren();
  clear.hidden = true;
  status.textContent = '讀取中…';
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
  input.focus();
  try {
    if (!entries) {
      const res = await fetch(root + 'reading-index.json');
      if (!res.ok) throw Error();
      entries = await res.json();
    }
    showResults();
  } catch { status.textContent = '文章索引暫時無法載入，請重新開啟或使用全文搜尋。'; }
}
modal.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !event.isComposing) {
    event.preventDefault();
    modal.close();
  }
});
input.addEventListener('input', showResults);
clear.onclick = () => { recent = []; write('recent', []); showResults(); input.focus(); };
document.querySelectorAll<HTMLElement>('[data-reader-open]').forEach(trigger => {
  trigger.hidden = false;
  trigger.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey) return;
    event.preventDefault();
    void openMenu(trigger.dataset.readerOpen!);
  });
});
document.addEventListener('keydown', e => {
  if (e.key !== '/' || modal.open || e.ctrlKey || e.metaKey || e.altKey ||
      (e.target instanceof Element && e.target.closest('input,textarea,select,[contenteditable]'))) return;
  e.preventDefault();
  void openMenu('search');
});
window.addEventListener('pageshow', () => {
  if (!persistent) return;
  saved = new Set(read('saved'));
  recent = read('recent');
  updateButtons();
  if (modal.open) showResults();
});
window.addEventListener('storage', event => {
  if (event.key && !event.key.startsWith(key)) return;
  saved = new Set(read('saved'));
  recent = read('recent');
  updateButtons();
  if (modal.open) showResults();
});
export {};
