let session = null; // { username, password }
let currentCharacters = [];

export function roster(onEnterGame) {
  const el = document.getElementById('roster');
  const authStep = document.getElementById('authStep');
  const charStep = document.getElementById('charStep');
  const loginForm = document.getElementById('loginAccountForm');
  const regForm = document.getElementById('registerAccountForm');
  const goToRegisterBtn = document.getElementById('goToRegisterBtn');
  const backToLoginBtn = document.getElementById('backToLoginBtn');
  const loginUser = document.getElementById('loginUsername');
  const loginPass = document.getElementById('loginPassword');
  const regUser = document.getElementById('regUsername');
  const regPass = document.getElementById('regPassword');
  const activeAccountLabel = document.getElementById('activeAccountLabel');
  const logoutBtn = document.getElementById('logoutBtn');
  const charSelect = document.getElementById('charSelect');
  const enterGameBtn = document.getElementById('enterGameBtn');
  const deleteCharBtn = document.getElementById('deleteCharBtn');
  const createCharForm = document.getElementById('createCharForm');
  const newCharName = document.getElementById('newCharName');
  const joinStatus = document.getElementById('joinStatus');
  const confirmDialog = document.getElementById('confirmDeleteDialog');
  const confirmText = document.getElementById('confirmDeleteText');
  const cancelDeleteBtn = document.getElementById('cancelDeleteBtn');
  const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');

  const setStatus = msg => { if (joinStatus) joinStatus.textContent = msg || ''; };

  const showAuthTab = mode => {
    const isLogin = mode === 'login';
    loginForm.style.display = isLogin ? 'flex' : 'none';
    regForm.style.display = isLogin ? 'none' : 'flex';
    setStatus('');
  };

  goToRegisterBtn.onclick = () => showAuthTab('register');
  backToLoginBtn.onclick = () => showAuthTab('login');

  function renderCharacters(list, selectId = null) {
    currentCharacters = list || [];
    charSelect.replaceChildren();
    if (currentCharacters.length === 0) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.disabled = true;
      opt.selected = true;
      opt.textContent = 'Henüz karakterin yok — aşağıdan oluştur';
      charSelect.append(opt);
      enterGameBtn.disabled = true;
      deleteCharBtn.disabled = true;
      return;
    }
    for (const c of currentCharacters) {
      const opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = `${c.name} (Sv. ${c.level || 1})`;
      if (selectId && c.id === selectId) opt.selected = true;
      charSelect.append(opt);
    }
    if (!selectId) charSelect.selectedIndex = 0;
    enterGameBtn.disabled = false;
    deleteCharBtn.disabled = false;
  }

  function openCharacterStep(username, password, characters) {
    session = { username, password };
    activeAccountLabel.textContent = `Hoşgeldin ${username}!`;
    authStep.style.display = 'none';
    charStep.style.display = 'flex';
    renderCharacters(characters);
    setStatus('');
  }

  logoutBtn.onclick = () => {
    session = null;
    charStep.style.display = 'none';
    authStep.style.display = 'block';
    loginPass.value = '';
    setStatus('');
  };

  async function postJson(url, payload) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'İşlem başarısız.');
    return data;
  }

  loginForm.onsubmit = async e => {
    e.preventDefault();
    setStatus('Giriş yapılıyor...');
    try {
      const username = loginUser.value.trim();
      const password = loginPass.value;
      const data = await postJson('/api/auth/login', { username, password });
      openCharacterStep(data.username, password, data.characters);
    } catch (err) {
      setStatus(err.message);
    }
  };

  regForm.onsubmit = async e => {
    e.preventDefault();
    setStatus('Hesap oluşturuluyor...');
    try {
      const username = regUser.value.trim();
      const password = regPass.value;
      const data = await postJson('/api/auth/register', { username, password });
      openCharacterStep(data.username, password, data.characters);
    } catch (err) {
      setStatus(err.message);
    }
  };

  createCharForm.onsubmit = async e => {
    e.preventDefault();
    if (!session) return;
    setStatus('Karakter oluşturuluyor...');
    try {
      const name = newCharName.value.trim();
      const data = await postJson('/api/auth/characters/create', {
        ...session,
        name,
        classId: 'ranger'
      });
      newCharName.value = '';
      renderCharacters(data.characters, data.createdId);
      setStatus('Karakter oluşturuldu!');
    } catch (err) {
      setStatus(err.message);
    }
  };

  enterGameBtn.onclick = () => {
    const characterId = charSelect.value;
    if (!session || !characterId) return;
    onEnterGame({
      username: session.username,
      password: session.password,
      characterId
    });
  };

  let pendingDeleteId = null;
  deleteCharBtn.onclick = () => {
    const characterId = charSelect.value;
    const target = currentCharacters.find(c => c.id === characterId);
    if (!target) return;
    pendingDeleteId = characterId;
    confirmText.textContent = `"${target.name}" (Sv. ${target.level || 1}) karakteri kalıcı olarak silinecek. Emin misin?`;
    confirmDialog.showModal();
  };

  cancelDeleteBtn.onclick = () => {
    pendingDeleteId = null;
    confirmDialog.close();
  };

  confirmDeleteBtn.onclick = async () => {
    if (!session || !pendingDeleteId) return;
    const idToDelete = pendingDeleteId;
    pendingDeleteId = null;
    confirmDialog.close();
    setStatus('Karakter siliniyor...');
    try {
      const data = await postJson('/api/auth/characters/delete', {
        ...session,
        characterId: idToDelete
      });
      renderCharacters(data.characters);
      setStatus('Karakter silindi.');
    } catch (err) {
      setStatus(err.message);
    }
  };
  if (session) {
    authStep.style.display = 'none';
    charStep.style.display = 'flex';
    activeAccountLabel.textContent = `Hoşgeldin ${session.username}!`;
    renderCharacters(currentCharacters, charSelect.value || null);
  } else {
    authStep.style.display = 'block';
    charStep.style.display = 'none';
  }
  el.removeAttribute('aria-busy');
}