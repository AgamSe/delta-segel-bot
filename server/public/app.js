const I18N = {
  he: {
    dir: 'rtl',
    toggleLabel: 'English',
    appSubtitle: 'מערכת הודעות מיידיות לכיתה',
    statusConnecting: 'מתחבר...',
    statusConnected: 'מחובר',
    statusDisconnected: 'מנותק — מתחבר מחדש...',
    onlineComputers: 'מחשבים מחוברים',
    networkInfoBtn: 'פרטי רשת',
    networkInfoTitle: 'פרטי חיבור ורשת',
    authTitle: 'נדרשת סיסמת מורה',
    authSubtitle: 'הזן את סיסמת המורה כדי להתחבר ללוח השידור ולשלוח הודעות לתלמידים.',
    authPlaceholder: 'הזן סיסמה...',
    authSubmit: 'כניסה',
    authInvalid: 'סיסמה שגויה, נסה שנית.',
    signOutBtn: 'יציאה',
    composeTitle: 'שליחת הודעה חדשה',
    shortcutHint: 'Ctrl + Enter לשליחה מהירה',
    titleLabel: 'כותרת (אופציונלי)',
    titlePlaceholder: 'למשל: הודעה חשובה לפני ההפסקה',
    messageLabel: 'תוכן ההודעה',
    messagePlaceholder: 'כתוב כאן את ההודעה שתופיע על מסכי כל התלמידים...',
    priorityLabel: 'רמת דחיפות',
    priorityNormal: 'רגילה',
    priorityImportant: 'חשובה',
    priorityUrgent: 'דחופה',
    directionLabel: 'כיוון טקסט',
    dirAuto: 'אוטומטי',
    dirRtl: 'עברית (RTL)',
    dirLtr: 'English (LTR)',
    requireConfirmLabel: 'חייב לחיצה על כפתור "אישור" כדי לסגור את החלון',
    lateJoinersLabel: 'הצג גם לתלמידים שהמחשב שלהם יידלק בהמשך',
    targetLabel: 'נמענים',
    targetAll: 'כל התלמידים',
    targetSelectedTab: (n) => `תלמידים נבחרים (${n})`,
    selectedEmptyHint: 'סמן תלמידים מהרשימה בצד כדי לשלוח רק להם.',
    searchStudentsPlaceholder: 'חפש מחשב או שם משתמש...',
    selectOnlineBtn: 'בחר מחוברים',
    clearSelectionBtn: 'נקה בחירה',
    previewCaption: 'תצוגה מקדימה של חלון התלמיד',
    previewEmpty: 'תוכן ההודעה יופיע כאן...',
    sendBtn: 'שלח לכל התלמידים',
    sendSelectedBtn: (n) => `שלח ל-${n} תלמידים נבחרים`,
    sendingToCount: (n) =>
      n === 0
        ? 'אין כרגע מחשבי תלמידים מחוברים (ההודעה תישמר למתחברים בהמשך)'
        : `ההודעה תישלח מיידית ל-${n} מחשבים מחוברים`,
    sendingToSelected: (n, online) =>
      n === 0
        ? 'בחר לפחות תלמיד אחד מהרשימה בצד'
        : `ההודעה תישלח רק ל-${n} תלמידים נבחרים (${online} מחוברים כעת)`,
    badgeTargetAll: 'לכל הכיתה',
    badgeTargetSelected: (n) => `🎯 נבחרים (${n})`,
    toastSentSelected: (n) => `ההודעה נשלחה ל-${n} תלמידים נבחרים!`,
    activeBadge: 'פעיל כעת',
    activeTrackerTitle: 'מעקב אישורים בזמן אמת',
    remindBtn: '🔔 תזכורת לממתינים',
    dismissBtn: '✕ סגור אצל כולם',
    confirmedLabel: 'אישרו קריאה',
    filterAll: 'הכל',
    filterPending: 'ממתינים לאישור',
    filterConfirmed: 'אישרו',
    historyTitle: 'היסטוריית הודעות',
    clearHistoryBtn: 'נקה היסטוריה',
    studentsTitle: 'מחשבי התלמידים',
    noStudents: 'עדיין אין מחשבי תלמידים מחוברים.\nהפעל את קובץ ההתקנה במחשבי הכיתה והם יופיעו כאן אוטומטית.',
    noHistory: 'עדיין לא נשלחו הודעות.',
    noRecipientsMatch: 'אין תלמידים בסינון זה.',
    statusConfirmed: (time) => `אישר/ה • ${time}`,
    statusDelivered: 'מוצג על המסך',
    statusPending: 'ממתין...',
    onlineLabel: 'מחובר',
    offlineLabel: 'מנותק',
    reuseBtn: 'טען לעורך',
    confirmedSummary: (c, t) => `${c} / ${t} אישרו`,
    toastSent: 'ההודעה נשלחה לכל התלמידים!',
    toastDismissed: 'החלון נסגר אצל כל התלמידים.',
    toastReminded: (n) => (n > 0 ? `נשלחה תזכורת ל-${n} תלמידים ממתינים.` : 'כולם כבר אישרו!'),
    toastCleared: 'ההיסטוריה נוקתה.',
    infoUrlsLabel: 'כתובות השרת ברשת המקומית (LAN):',
    infoDiscoveryLabel: 'זיהוי אוטומטי ברשת (UDP):',
    infoPasswordLabel: 'סיסמת מורה לגישה ממכשירים אחרים:',
    infoTip: 'מחשבי התלמידים מזהים את השרת אוטומטית ברשת המקומית. במקרה שהרשת חוסמת Broadcast, הגדר את אחת הכתובות למעלה בקובץ config.json.',
    popupBadgeNormal: 'הודעה מהמורה',
    popupBadgeImportant: 'הודעה חשובה מהמורה',
    popupBadgeUrgent: 'הודעה דחופה מהמורה',
    popupConfirmHe: 'אישור — קראתי ✓',
    popupConfirmEn: 'Confirm — Got it ✓',
  },
  en: {
    dir: 'ltr',
    toggleLabel: 'עברית',
    appSubtitle: 'Instant Classroom Announcements',
    statusConnecting: 'Connecting...',
    statusConnected: 'Connected',
    statusDisconnected: 'Disconnected — reconnecting...',
    onlineComputers: 'Computers Online',
    networkInfoBtn: 'Network Info',
    networkInfoTitle: 'Network & Setup Info',
    authTitle: 'Teacher Password Required',
    authSubtitle: 'Enter the teacher password to sign in and broadcast announcements to students.',
    authPlaceholder: 'Enter password...',
    authSubmit: 'Sign In',
    authInvalid: 'Invalid password, please try again.',
    signOutBtn: 'Sign Out',
    composeTitle: 'Send New Announcement',
    shortcutHint: 'Ctrl + Enter to send quickly',
    titleLabel: 'Title (optional)',
    titlePlaceholder: 'e.g. Important notice before break',
    messageLabel: 'Announcement Message',
    messagePlaceholder: 'Write the message that will pop up on all student computers...',
    priorityLabel: 'Urgency',
    priorityNormal: 'Normal',
    priorityImportant: 'Important',
    priorityUrgent: 'Urgent',
    directionLabel: 'Text Direction',
    dirAuto: 'Auto',
    dirRtl: 'Hebrew (RTL)',
    dirLtr: 'English (LTR)',
    requireConfirmLabel: 'Require clicking "Confirm" to close the popup window',
    lateJoinersLabel: 'Also show to students whose computers boot up later',
    targetLabel: 'Recipients',
    targetAll: 'All Students',
    targetSelectedTab: (n) => `Selected (${n})`,
    selectedEmptyHint: 'Check students in the side panel to message only them.',
    searchStudentsPlaceholder: 'Search computer or username...',
    selectOnlineBtn: 'Select Online',
    clearSelectionBtn: 'Clear',
    previewCaption: 'Student Popup Preview',
    previewEmpty: 'Your message will appear here...',
    sendBtn: 'Send to All Students',
    sendSelectedBtn: (n) => `Send to ${n} Selected Student${n === 1 ? '' : 's'}`,
    sendingToCount: (n) =>
      n === 0
        ? 'No student computers online right now (will deliver to late joiners if enabled)'
        : `Will pop up immediately on ${n} connected computer${n === 1 ? '' : 's'}`,
    sendingToSelected: (n, online) =>
      n === 0
        ? 'Select at least one student from the side panel'
        : `Will send only to ${n} selected student${n === 1 ? '' : 's'} (${online} online now)`,
    badgeTargetAll: 'All Students',
    badgeTargetSelected: (n) => `🎯 Selected (${n})`,
    toastSentSelected: (n) => `Announcement sent to ${n} selected student${n === 1 ? '' : 's'}!`,
    activeBadge: 'LIVE',
    activeTrackerTitle: 'Live Confirmation Tracker',
    remindBtn: '🔔 Remind Pending',
    dismissBtn: '✕ Close on All Screens',
    confirmedLabel: 'confirmed',
    filterAll: 'All',
    filterPending: 'Pending',
    filterConfirmed: 'Confirmed',
    historyTitle: 'Announcement History',
    clearHistoryBtn: 'Clear History',
    studentsTitle: 'Student Computers',
    noStudents: 'No student computers connected yet.\nRun the student installer on classroom PCs and they will appear here automatically.',
    noHistory: 'No announcements sent yet.',
    noRecipientsMatch: 'No students match this filter.',
    statusConfirmed: (time) => `Confirmed • ${time}`,
    statusDelivered: 'Showing on screen',
    statusPending: 'Pending...',
    onlineLabel: 'Online',
    offlineLabel: 'Offline',
    reuseBtn: 'Load in Composer',
    confirmedSummary: (c, t) => `${c} / ${t} confirmed`,
    toastSent: 'Announcement sent to all students!',
    toastDismissed: 'Popup dismissed on all student screens.',
    toastReminded: (n) => (n > 0 ? `Sent reminder to ${n} pending student(s).` : 'Everyone has already confirmed!'),
    toastCleared: 'History cleared.',
    infoUrlsLabel: 'Server LAN Addresses:',
    infoDiscoveryLabel: 'LAN Auto-Discovery (UDP):',
    infoPasswordLabel: 'Teacher Password (for remote devices):',
    infoTip: 'Student computers auto-discover this server on the local network. If your school Wi-Fi blocks UDP broadcast, put one of the URLs above into config.json.',
    popupBadgeNormal: 'Teacher Announcement',
    popupBadgeImportant: 'Important Announcement',
    popupBadgeUrgent: 'Urgent Announcement',
    popupConfirmHe: 'אישור — קראתי ✓',
    popupConfirmEn: 'Confirm — Got it ✓',
  },
};

const HEBREW_REGEX = /[\u0590-\u05FF]/;

const state = {
  lang: localStorage.getItem('segel_lang') || 'he',
  password: sessionStorage.getItem('segel_password') || '',
  students: [],
  announcements: [],
  activeAnnouncementId: null,
  serverInfo: null,
  recipientFilter: 'all',
  targetMode: 'all',
  selectedClientIds: new Set(),
  studentSearch: '',
  ws: null,
  reconnectTimer: null,
};

function encodeUtf8Base64(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

function getAuthHeaders() {
  return state.password
    ? { 'x-teacher-password-b64': encodeUtf8Base64(state.password) }
    : {};
}

const $ = (id) => document.getElementById(id);

function t(key, ...args) {
  const entry = I18N[state.lang][key];
  return typeof entry === 'function' ? entry(...args) : entry;
}

function detectDirection(directionSetting, title, message) {
  if (directionSetting === 'rtl' || directionSetting === 'ltr') {
    return directionSetting;
  }
  return HEBREW_REGEX.test(`${title} ${message}`) ? 'rtl' : 'ltr';
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function formatTime(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  return date.toLocaleTimeString(state.lang === 'he' ? 'he-IL' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function formatDateTime(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  return date.toLocaleString(state.lang === 'he' ? 'he-IL' : 'en-US', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

let toastTimer = null;
function showToast(message) {
  const el = $('toast');
  el.textContent = message;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 3200);
}

function applyLanguage() {
  const pack = I18N[state.lang];
  document.documentElement.lang = state.lang;
  document.documentElement.dir = pack.dir;
  $('langToggleBtn').textContent = pack.toggleLabel;

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (key && typeof pack[key] === 'string') {
      el.textContent = pack[key];
    }
  });

  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    const key = el.getAttribute('data-i18n-placeholder');
    if (key && typeof pack[key] === 'string') {
      el.setAttribute('placeholder', pack[key]);
    }
  });

  updatePreview();
  renderAll();
}

function getFormValues() {
  const title = $('titleInput').value.trim();
  const message = $('messageInput').value.trim();
  const priority = document.querySelector('input[name="priority"]:checked')?.value || 'normal';
  const direction = document.querySelector('input[name="direction"]:checked')?.value || 'auto';
  const targetMode = document.querySelector('input[name="targetMode"]:checked')?.value || 'all';
  const requireConfirm = $('requireConfirmInput').checked;
  const deliverToLateJoiners = targetMode === 'all' && $('lateJoinersInput').checked;
  const targetClientIds = targetMode === 'selected' ? Array.from(state.selectedClientIds) : undefined;
  return {
    title,
    message,
    priority,
    direction,
    requireConfirm,
    deliverToLateJoiners,
    targetMode,
    targetClientIds,
  };
}

function setTargetMode(mode) {
  state.targetMode = mode === 'selected' ? 'selected' : 'all';
  const radio = document.querySelector(`input[name="targetMode"][value="${state.targetMode}"]`);
  if (radio) radio.checked = true;
  renderTargetControls();
}

function toggleStudentSelection(clientId) {
  if (state.selectedClientIds.has(clientId)) {
    state.selectedClientIds.delete(clientId);
  } else {
    state.selectedClientIds.add(clientId);
    if (state.targetMode !== 'selected') {
      state.targetMode = 'selected';
      const radio = document.querySelector('input[name="targetMode"][value="selected"]');
      if (radio) radio.checked = true;
    }
  }
  renderStudentsList();
  renderTargetControls();
}

function updatePreview() {
  const { title, message, priority, direction } = getFormValues();
  const preview = $('popupPreview');
  const resolvedDir = detectDirection(direction, title, message);

  preview.dir = resolvedDir;
  preview.className = `popup-preview priority-${priority}`;

  const isRtlPopup = resolvedDir === 'rtl';
  const badgePack = isRtlPopup ? I18N.he : I18N.en;
  const badgeKey =
    priority === 'urgent'
      ? 'popupBadgeUrgent'
      : priority === 'important'
        ? 'popupBadgeImportant'
        : 'popupBadgeNormal';

  $('previewBadge').textContent = badgePack[badgeKey];
  $('previewConfirmBtn').textContent = isRtlPopup ? I18N.he.popupConfirmHe : I18N.en.popupConfirmEn;

  const titleEl = $('previewTitle');
  if (title) {
    titleEl.textContent = title;
    titleEl.classList.remove('hidden');
  } else {
    titleEl.classList.add('hidden');
  }

  const msgEl = $('previewMessage');
  if (message) {
    msgEl.textContent = message;
    msgEl.classList.remove('muted');
  } else {
    msgEl.textContent = t('previewEmpty');
    msgEl.classList.add('muted');
  }
}

async function apiFetch(url, options = {}) {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    ...getAuthHeaders(),
    ...(options.headers || {}),
  };
  const res = await fetch(url, { ...options, headers });
  if (res.status === 401) {
    showAuthModal();
    throw new Error('Unauthorized');
  }
  return res;
}

function showAuthModal() {
  $('authOverlay').classList.remove('hidden');
  $('passwordInput').focus();
}

function hideAuthModal() {
  $('authOverlay').classList.add('hidden');
  $('authError').classList.add('hidden');
}

function setWsStatus(status) {
  const pill = $('wsStatusPill');
  const text = $('wsStatusText');
  pill.classList.remove('status-connecting', 'status-connected', 'status-disconnected');
  if (status === 'connected') {
    pill.classList.add('status-connected');
    text.textContent = t('statusConnected');
  } else if (status === 'disconnected') {
    pill.classList.add('status-disconnected');
    text.textContent = t('statusDisconnected');
  } else {
    pill.classList.add('status-connecting');
    text.textContent = t('statusConnecting');
  }
}

function connectWebSocket() {
  if (state.ws) {
    try {
      state.ws.close();
    } catch {
      // ignore
    }
  }

  const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const authParam = state.password ? `?password=${encodeURIComponent(state.password)}` : '';
  const ws = new WebSocket(`${protocol}//${location.host}/ws/teacher${authParam}`);
  state.ws = ws;
  setWsStatus('connecting');

  ws.addEventListener('open', () => {
    setWsStatus('connected');
  });

  ws.addEventListener('message', (event) => {
    try {
      const data = JSON.parse(event.data);
      if (data.type === 'state') {
        state.students = data.students || [];
        state.announcements = data.announcements || [];
        state.activeAnnouncementId = data.activeAnnouncementId || null;
        state.serverInfo = data.serverInfo || null;
        renderAll();
      }
    } catch {
      // ignore malformed messages
    }
  });

  ws.addEventListener('close', () => {
    setWsStatus('disconnected');
    clearTimeout(state.reconnectTimer);
    state.reconnectTimer = setTimeout(connectWebSocket, 2500);
  });
}

function renderTargetControls() {
  const onlineStudents = state.students.filter((s) => s.online);
  const selectedIds = Array.from(state.selectedClientIds);
  const studentMap = new Map(state.students.map((s) => [s.clientId, s]));

  // Prune any clientIds that no longer exist in known students
  for (const id of selectedIds) {
    if (!studentMap.has(id)) {
      state.selectedClientIds.delete(id);
    }
  }

  const validSelected = Array.from(state.selectedClientIds);
  const selectedOnlineCount = validSelected.filter((id) => studentMap.get(id)?.online).length;

  $('targetSelectedTab').textContent = t('targetSelectedTab', validSelected.length);

  const chipsBox = $('selectedChipsBox');
  const lateJoinersRow = $('lateJoinersRow');
  const sendBtn = $('sendBtn');
  const sendBtnText = $('sendBtnText');

  if (state.targetMode === 'selected') {
    chipsBox.classList.remove('hidden');
    lateJoinersRow.classList.add('hidden');

    if (validSelected.length === 0) {
      chipsBox.innerHTML = `<span class="muted" style="font-size:0.84rem">${escapeHtml(t('selectedEmptyHint'))}</span>`;
      sendBtn.disabled = true;
    } else {
      chipsBox.innerHTML = validSelected
        .map((id) => {
          const s = studentMap.get(id);
          const label = s ? `${s.machineName} (${s.username})` : id;
          return `<span class="student-chip">
            <span>${escapeHtml(label)}</span>
            <button type="button" class="chip-remove" data-remove-id="${escapeHtml(id)}" aria-label="Remove">✕</button>
          </span>`;
        })
        .join('');

      chipsBox.querySelectorAll('[data-remove-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-remove-id');
          if (id) {
            state.selectedClientIds.delete(id);
            renderStudentsList();
            renderTargetControls();
          }
        });
      });
      sendBtn.disabled = false;
    }

    sendBtnText.textContent = t('sendSelectedBtn', validSelected.length);
    $('sendTargetInfo').textContent = t('sendingToSelected', validSelected.length, selectedOnlineCount);
  } else {
    chipsBox.classList.add('hidden');
    lateJoinersRow.classList.remove('hidden');
    sendBtn.disabled = false;
    sendBtnText.textContent = t('sendBtn');
    $('sendTargetInfo').textContent = t('sendingToCount', onlineStudents.length);
  }
}

function renderAll() {
  const onlineStudents = state.students.filter((s) => s.online);
  $('onlineCountTop').textContent = String(onlineStudents.length);
  $('studentsCounterBadge').textContent = `${onlineStudents.length} / ${state.students.length}`;

  renderStudentsList();
  renderTargetControls();
  renderActiveTracker();
  renderHistory();
}

function renderStudentsList() {
  const container = $('studentsList');
  if (state.students.length === 0) {
    container.innerHTML = `<div class="empty-state">${escapeHtml(t('noStudents')).replace(/\n/g, '<br/>')}</div>`;
    return;
  }

  const query = state.studentSearch.trim().toLowerCase();
  const visible = query
    ? state.students.filter(
        (s) =>
          s.machineName.toLowerCase().includes(query) ||
          s.username.toLowerCase().includes(query) ||
          s.ip.toLowerCase().includes(query)
      )
    : state.students;

  if (visible.length === 0) {
    container.innerHTML = `<div class="empty-state">${escapeHtml(t('noRecipientsMatch'))}</div>`;
    return;
  }

  container.innerHTML = visible
    .map((s) => {
      const checked = state.selectedClientIds.has(s.clientId);
      return `
      <div class="student-item ${s.online ? '' : 'offline'} ${checked ? 'selected' : ''}" data-student-id="${escapeHtml(s.clientId)}">
        <div class="student-meta">
          <input type="checkbox" class="student-checkbox" ${checked ? 'checked' : ''} tabindex="-1" />
          <span class="dot ${s.online ? 'dot-online' : 'dot-offline'}"></span>
          <div>
            <div class="student-pc">${escapeHtml(s.machineName)}</div>
            <div class="student-user">${escapeHtml(s.username)} • ${s.online ? t('onlineLabel') : t('offlineLabel')}</div>
          </div>
        </div>
        <div class="student-ip">${escapeHtml(s.ip)}</div>
      </div>`;
    })
    .join('');

  container.querySelectorAll('[data-student-id]').forEach((row) => {
    row.addEventListener('click', (e) => {
      const id = row.getAttribute('data-student-id');
      if (!id) return;
      if (e.target && e.target.tagName === 'INPUT') {
        e.stopPropagation();
      }
      toggleStudentSelection(id);
    });
  });
}

function renderActiveTracker() {
  const card = $('activeCard');
  const active = state.announcements.find((a) => a.id === state.activeAnnouncementId && a.active);
  if (!active) {
    card.classList.add('hidden');
    return;
  }

  card.classList.remove('hidden');

  const dir = detectDirection(active.direction, active.title, active.message);
  const msgBox = $('activeMessageBox');
  msgBox.dir = dir;
  msgBox.innerHTML = `
    ${active.title ? `<div class="active-msg-title">${escapeHtml(active.title)}</div>` : ''}
    <div class="active-msg-text">${escapeHtml(active.message)}</div>
  `;

  const recipients = Object.values(active.recipients || {});
  const total = recipients.length;

  $('activeTargetBadge').textContent =
    active.targetMode === 'selected'
      ? t('badgeTargetSelected', total)
      : t('badgeTargetAll');
  const confirmed = recipients.filter((r) => Boolean(r.confirmedAt)).length;
  const percent = total > 0 ? Math.round((confirmed / total) * 100) : 0;

  $('confirmedCount').textContent = String(confirmed);
  $('totalTargetCount').textContent = String(total);

  const percentEl = $('confirmedPercent');
  percentEl.textContent = `${percent}%`;
  percentEl.classList.toggle('done', total > 0 && confirmed === total);

  const fillEl = $('progressFill');
  fillEl.style.width = `${percent}%`;
  fillEl.classList.toggle('done', total > 0 && confirmed === total);

  const filtered = recipients
    .filter((r) => {
      if (state.recipientFilter === 'confirmed') return Boolean(r.confirmedAt);
      if (state.recipientFilter === 'pending') return !r.confirmedAt;
      return true;
    })
    .sort((a, b) => {
      // Pending first so the teacher immediately sees who hasn't confirmed yet
      if (Boolean(a.confirmedAt) !== Boolean(b.confirmedAt)) {
        return a.confirmedAt ? 1 : -1;
      }
      return a.displayName.localeCompare(b.displayName);
    });

  const onlineMap = new Map(state.students.map((s) => [s.clientId, s.online]));
  const listEl = $('recipientsList');

  if (filtered.length === 0) {
    listEl.innerHTML = `<div class="empty-state">${escapeHtml(t('noRecipientsMatch'))}</div>`;
    return;
  }

  listEl.innerHTML = filtered
    .map((r) => {
      const isOnline = onlineMap.get(r.clientId) ?? false;
      let badgeHtml = `<span class="badge badge-pending">${escapeHtml(t('statusPending'))}</span>`;
      if (r.confirmedAt) {
        badgeHtml = `<span class="badge badge-confirmed">✓ ${escapeHtml(t('statusConfirmed', formatTime(r.confirmedAt)))}</span>`;
      } else if (r.deliveredAt) {
        badgeHtml = `<span class="badge badge-delivered">👁 ${escapeHtml(t('statusDelivered'))}</span>`;
      }

      return `
        <div class="recipient-row">
          <div class="recipient-info">
            <span class="dot ${isOnline ? 'dot-online' : 'dot-offline'}"></span>
            <div>
              <div class="recipient-name">${escapeHtml(r.machineName)}</div>
              <div class="recipient-sub">${escapeHtml(r.username)}</div>
            </div>
          </div>
          ${badgeHtml}
        </div>`;
    })
    .join('');
}

function renderHistory() {
  const container = $('historyList');
  const past = state.announcements.filter((a) => !a.active);
  if (past.length === 0) {
    container.innerHTML = `<div class="empty-state">${escapeHtml(t('noHistory'))}</div>`;
    return;
  }

  container.innerHTML = past
    .map((a) => {
      const recipients = Object.values(a.recipients || {});
      const confirmed = recipients.filter((r) => Boolean(r.confirmedAt)).length;
      const total = recipients.length;
      const dir = detectDirection(a.direction, a.title, a.message);
      return `
        <div class="history-item">
          <div class="history-top">
            <div>
              <strong>${escapeHtml(a.title || formatDateTime(a.createdAt))}</strong>
              <span class="target-pill" style="margin-inline-start:6px">
                ${escapeHtml(a.targetMode === 'selected' ? t('badgeTargetSelected', total) : t('badgeTargetAll'))}
              </span>
            </div>
            <span class="badge ${total > 0 && confirmed === total ? 'badge-confirmed' : 'badge-pending'}">
              ${escapeHtml(t('confirmedSummary', confirmed, total))}
            </span>
          </div>
          <div class="history-msg" dir="${dir}">${escapeHtml(a.message)}</div>
          <div class="history-footer">
            <span>${escapeHtml(formatDateTime(a.createdAt))}</span>
            <button class="btn btn-ghost btn-sm" data-reuse-id="${escapeHtml(a.id)}" type="button">
              ${escapeHtml(t('reuseBtn'))}
            </button>
          </div>
        </div>`;
    })
    .join('');

  container.querySelectorAll('[data-reuse-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-reuse-id');
      const found = state.announcements.find((a) => a.id === id);
      if (!found) return;
      $('titleInput').value = found.title || '';
      $('messageInput').value = found.message || '';
      const prio = document.querySelector(`input[name="priority"][value="${found.priority}"]`);
      if (prio) prio.checked = true;
      const dir = document.querySelector(`input[name="direction"][value="${found.direction}"]`);
      if (dir) dir.checked = true;
      updatePreview();
      $('messageInput').focus();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });
}

function renderNetworkModal() {
  const body = $('serverInfoBody');
  const info = state.serverInfo;
  if (!info) {
    body.innerHTML = '<div class="muted">...</div>';
    return;
  }

  const urls = info.ips
    .map((ip) => (info.port === 80 ? `http://${ip}` : `http://${ip}:${info.port}`))
    .join('\n');
  body.innerHTML = `
    <div>
      <strong>${escapeHtml(t('infoUrlsLabel'))}</strong>
      <div class="info-box">${escapeHtml(urls).replace(/\n/g, '<br/>')}</div>
    </div>
    <div>
      <strong>${escapeHtml(t('infoDiscoveryLabel'))}</strong>
      <div class="info-box">UDP :${info.discoveryPort} (${escapeHtml(info.hostname)})</div>
    </div>
    ${
      info.teacherPassword
        ? `<div>
            <strong>${escapeHtml(t('infoPasswordLabel'))}</strong>
            <div class="info-box">${escapeHtml(info.teacherPassword)}</div>
          </div>`
        : ''
    }
    <p class="muted" style="margin:0">${escapeHtml(t('infoTip'))}</p>
  `;
}

// Event Listeners
function setupEvents() {
  $('langToggleBtn').addEventListener('click', () => {
    state.lang = state.lang === 'he' ? 'en' : 'he';
    localStorage.setItem('segel_lang', state.lang);
    applyLanguage();
  });

  ['titleInput', 'messageInput'].forEach((id) => {
    $(id).addEventListener('input', updatePreview);
  });

  document.querySelectorAll('input[name="priority"], input[name="direction"]').forEach((el) => {
    el.addEventListener('change', updatePreview);
  });

  document.querySelectorAll('input[name="targetMode"]').forEach((el) => {
    el.addEventListener('change', () => setTargetMode(el.value));
  });

  $('studentSearchInput').addEventListener('input', (e) => {
    state.studentSearch = e.target.value || '';
    renderStudentsList();
  });

  $('selectOnlineBtn').addEventListener('click', () => {
    for (const s of state.students) {
      if (s.online) state.selectedClientIds.add(s.clientId);
    }
    setTargetMode('selected');
    renderStudentsList();
  });

  $('clearSelectionBtn').addEventListener('click', () => {
    state.selectedClientIds.clear();
    setTargetMode('all');
    renderStudentsList();
  });

  $('messageInput').addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      $('announceForm').requestSubmit();
    }
  });

  $('announceForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = getFormValues();
    if (!payload.message) return;
    if (payload.targetMode === 'selected' && (!payload.targetClientIds || payload.targetClientIds.length === 0)) {
      return;
    }

    const btn = $('sendBtn');
    btn.disabled = true;
    try {
      const res = await apiFetch('/api/announcements', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        $('titleInput').value = '';
        $('messageInput').value = '';
        updatePreview();
        showToast(
          payload.targetMode === 'selected'
            ? t('toastSentSelected', payload.targetClientIds.length)
            : t('toastSent')
        );
      }
    } catch {
      // handled by apiFetch
    } finally {
      renderTargetControls();
    }
  });

  $('dismissBtn').addEventListener('click', async () => {
    if (!state.activeAnnouncementId) return;
    try {
      const res = await apiFetch(`/api/announcements/${state.activeAnnouncementId}/dismiss`, {
        method: 'POST',
      });
      if (res.ok) showToast(t('toastDismissed'));
    } catch {
      // ignore
    }
  });

  $('remindBtn').addEventListener('click', async () => {
    if (!state.activeAnnouncementId) return;
    try {
      const res = await apiFetch(`/api/announcements/${state.activeAnnouncementId}/remind`, {
        method: 'POST',
      });
      if (res.ok) {
        const data = await res.json();
        showToast(t('toastReminded', data.resentCount || 0));
      }
    } catch {
      // ignore
    }
  });

  $('clearHistoryBtn').addEventListener('click', async () => {
    try {
      const res = await apiFetch('/api/announcements/history', { method: 'DELETE' });
      if (res.ok) showToast(t('toastCleared'));
    } catch {
      // ignore
    }
  });

  document.querySelectorAll('.filter-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.recipientFilter = btn.getAttribute('data-filter') || 'all';
      document.querySelectorAll('.filter-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      renderActiveTracker();
    });
  });

  $('networkInfoBtn').addEventListener('click', () => {
    renderNetworkModal();
    $('infoModal').classList.remove('hidden');
  });

  $('closeInfoModal').addEventListener('click', () => {
    $('infoModal').classList.add('hidden');
  });

  $('infoModal').addEventListener('click', (e) => {
    if (e.target === $('infoModal')) {
      $('infoModal').classList.add('hidden');
    }
  });

  $('authForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const candidate = $('passwordInput').value.trim();
    const res = await fetch('/api/auth/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ password: candidate }),
    });
    if (res.ok) {
      state.password = candidate;
      sessionStorage.setItem('segel_password', candidate);
      $('passwordInput').value = '';
      $('signOutBtn').classList.remove('hidden');
      hideAuthModal();
      connectWebSocket();
    } else {
      $('authError').textContent = t('authInvalid');
      $('authError').classList.remove('hidden');
    }
  });

  $('signOutBtn').addEventListener('click', () => {
    state.password = '';
    sessionStorage.removeItem('segel_password');
    if (state.ws) {
      try {
        state.ws.close();
      } catch {
        // ignore
      }
    }
    clearTimeout(state.reconnectTimer);
    $('signOutBtn').classList.add('hidden');
    showAuthModal();
  });
}

async function init() {
  setupEvents();
  applyLanguage();

  try {
    const res = await fetch('/api/auth/status', { headers: getAuthHeaders() });
    const status = await res.json();
    if ((status.requiresPassword || status.requiresPin) && status.authorized) {
      $('signOutBtn').classList.remove('hidden');
    }
    if (!status.authorized) {
      showAuthModal();
      return;
    }
    connectWebSocket();
  } catch {
    connectWebSocket();
  }
}

init();
