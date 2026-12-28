export async function roster(onSelect,invite) {
  const el = document.getElementById('roster');
  const tabLogin = document.getElementById('tabLogin');
  const tabCreate = document.getElementById('tabCreate');
  const loginView = document.getElementById('loginView');
  const newHero = document.getElementById('newHero');
  const loginForm = document.getElementById('loginHero');
  const loginName = document.getElementById('loginName');
  const loginPass = document.getElementById('loginPass');
  const heroName = document.getElementById('heroName');
  const heroPass = document.getElementById('heroPass');
  const joinStatus = document.getElementById('joinStatus');

  const showTab = mode => {
    const isLogin = mode === 'login';
    tabLogin?.classList.toggle('active', isLogin);
    tabCreate?.classList.toggle('active', !isLogin);
    if (loginView) loginView.style.display = isLogin ? '' : 'none';
    if (newHero) newHero.style.display = isLogin ? 'none' : 'flex';
    if (joinStatus) joinStatus.textContent = '';
  };

  tabLogin.onclick = () => showTab('login');
  tabCreate.onclick = () => showTab('create');

  // Açılır listeyi sıfırla
  loginName.replaceChildren();
  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.disabled = true;
  placeholder.selected = true;
  placeholder.textContent = 'Karakterini seç...';
  loginName.append(placeholder);

  el.setAttribute('aria-busy', 'true');

  let list;
  try {
    const headers = invite ? {'X-Game-Invite': invite} : {};
    const res = await fetch('/api/characters', {headers, redirect: 'error'});
    if (!res.ok || !res.headers.get('content-type')?.includes('application/json')) throw Error();
    const data = await res.json();
    if (!Array.isArray(data?.characters) || !data.characters.every(c => typeof c?.name === 'string' && c.name.trim())) throw Error();
    list = data.characters;
  } catch {
    showTab('login');
    if (joinStatus) joinStatus.textContent = 'Karakter listesi alınamadı.';
  }

  if (list?.length === 0) {
    placeholder.textContent = 'Henüz kayıtlı karakter yok';
    showTab('create');
  } else if (list) {
    showTab('login');
    for (const c of list) {
      const opt = document.createElement('option');
      opt.value = c.name;
      opt.textContent = `${c.name} (Sv. ${c.level || 1}${c.hasPassword ? ' 🔒' : ''})`;
      loginName.append(opt);
    }
  }

  el.removeAttribute('aria-busy');

  loginForm.onsubmit = e => {
    e.preventDefault();
    const name = loginName.value.trim();
    const password = loginPass.value;
    if (!name || password.length < 4) {
      if (joinStatus) joinStatus.textContent = 'Bir karakter seç ve en az 4 haneli parola gir.';
      return;
    }
    onSelect({ mode: 'login', name, password, heroClass: 'ranger' });
  };

  newHero.onsubmit = e => {
    e.preventDefault();
    const name = heroName.value.trim();
    const password = heroPass.value;
    if (name.length < 2 || password.length < 4) {
      if (joinStatus) joinStatus.textContent = 'Ad en az 2, parola en az 4 karakter olmalı.';
      return;
    }
    onSelect({ mode: 'create', name, password, heroClass: 'ranger' });
  };
}