export async function roster(onSelect) {
  const el = document.getElementById('roster');
  const profiles = document.getElementById('profiles');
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

  profiles.replaceChildren();
  el.setAttribute('aria-busy', 'true');

  let list = [];
  try {
    const res = await fetch('/api/characters');
    const data = await res.json();
    list = Array.isArray(data?.characters) ? data.characters : [];
  } catch {
    if (joinStatus) joinStatus.textContent = 'Karakter listesi alınamadı.';
  }

  if (list.length === 0) {
    const empty = document.createElement('p');
    empty.textContent = 'Henüz kayıtlı karakter yok. Yeni Karakter sekmesinden oluştur.';
    profiles.append(empty);
    showTab('create');
  } else {
    showTab('login');
    for (const c of list) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'profile-card';
      btn.style.cssText = 'display:flex;justify-content:space-between;width:100%;margin-bottom:6px;padding:8px 12px;cursor:pointer;';
      btn.innerHTML = `<strong></strong><span>Sv. ${c.level || 1}${c.hasPassword ? ' 🔒' : ''}</span>`;
      btn.querySelector('strong').textContent = c.name;
      btn.onclick = () => {
        loginName.value = c.name;
        loginPass.focus();
      };
      profiles.append(btn);
    }
  }

  el.removeAttribute('aria-busy');

  loginForm.onsubmit = e => {
    e.preventDefault();
    const name = loginName.value.trim();
    const password = loginPass.value;
    if (!name || password.length < 4) {
      if (joinStatus) joinStatus.textContent = 'Karakter adı ve en az 4 haneli parola gir.';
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