// MiniChat frontend-only
// Works offline (localStorage) and syncs across same-browser tabs using BroadcastChannel.

(() => {
  const STORAGE_KEY = "minichat_messages_v1";
  const NAME_KEY = "minichat_name_v1";
  const MAX_SAVE = 500; // keep last N messages

  const el = (id) => document.getElementById(id);
  const messagesEl = el("messages");
  const loginForm = el("loginForm");
  const nameInput = el("nameInput");
  const signedEl = el("signed");
  const meNameEl = el("meName");
  const signOutBtn = el("signOut");
  const composer = el("composer");
  const msgInput = el("msgInput");
  const sendBtn = el("sendBtn");
  const statusEl = el("status");

  // Broadcast channel to sync across tabs (same origin)
  let bc;
  try {
    bc = new BroadcastChannel("minichat_channel");
  } catch (e) {
    bc = null;
  }

  // load / save functions
  function loadMessages() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    try {
      return JSON.parse(raw) || [];
    } catch (e) {
      return [];
    }
  }
  function saveMessages(arr) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(arr.slice(-MAX_SAVE)));
  }

  function addMessage(msg, emit = true) {
    const list = loadMessages();
    list.push(msg);
    saveMessages(list);
    if (emit && bc) bc.postMessage({ type: "new_message", payload: msg });
    renderMessages(list);
  }

  function renderMessages(list) {
    messagesEl.innerHTML = "";
    if (!list || list.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty";
      empty.textContent = "Hali xabar yoʻq — birinchilar qatorida boʻling 👋";
      messagesEl.appendChild(empty);
      return;
    }
    list.forEach((m) => {
      const wrapper = document.createElement("div");
      wrapper.className = "msg " + (m.user === getMyName() ? "me" : "them");
      const bubble = document.createElement("div");
      bubble.className = "bubble";

      const metaRow = document.createElement("div");
      metaRow.className = "meta-row";
      const userSpan = document.createElement("span");
      userSpan.className = "user";
      userSpan.textContent = m.user;
      const timeSpan = document.createElement("span");
      timeSpan.className = "time";
      timeSpan.textContent = new Date(m.ts).toLocaleTimeString();

      metaRow.appendChild(userSpan);
      metaRow.appendChild(timeSpan);

      const textDiv = document.createElement("div");
      textDiv.className = "text";
      textDiv.textContent = m.text;

      bubble.appendChild(metaRow);
      bubble.appendChild(textDiv);
      wrapper.appendChild(bubble);
      messagesEl.appendChild(wrapper);
    });

    // scroll to bottom
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  // name helpers
  function getMyName() {
    return localStorage.getItem(NAME_KEY) || "";
  }
  function setMyName(n) {
    localStorage.setItem(NAME_KEY, n || "");
  }

  // init UI state based on name
  function updateAuthUI() {
    const name = getMyName();
    if (name) {
      loginForm.classList.add("hidden");
      signedEl.classList.remove("hidden");
      meNameEl.textContent = name;
      msgInput.disabled = false;
      sendBtn.disabled = false;
    } else {
      loginForm.classList.remove("hidden");
      signedEl.classList.add("hidden");
      msgInput.disabled = true;
      sendBtn.disabled = true;
    }
  }

  // events
  loginForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const v = nameInput.value.trim();
    if (!v) return;
    setMyName(v);
    nameInput.value = "";
    updateAuthUI();
    // announce join system message
    addMessage({
      user: "System",
      text: `${v} chatga qo'shildi`,
      ts: Date.now(),
    });
  });

  signOutBtn.addEventListener("click", () => {
    const name = getMyName();
    setMyName("");
    updateAuthUI();
    if (name)
      addMessage({
        user: "System",
        text: `${name} chiqib ketdi`,
        ts: Date.now(),
      });
  });

  composer.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = getMyName();
    if (!name) {
      alert("Ilgariroq kiring (ismingizni kiriting)");
      return;
    }
    const txt = msgInput.value.trim();
    if (!txt) return;
    const msg = { user: name, text: txt, ts: Date.now() };
    addMessage(msg, true);
    msgInput.value = "";
    msgInput.focus();
  });

  // listen to BroadcastChannel messages
  if (bc) {
    bc.onmessage = (ev) => {
      try {
        const { type, payload } = ev.data || {};
        if (type === "new_message") {
          // append without re-emitting
          const list = loadMessages();
          list.push(payload);
          saveMessages(list);
          renderMessages(list);
        } else if (type === "request_full") {
          // ignore - optional
        }
      } catch (e) {
        /* ignore */
      }
    };
  }

  // Listen to storage events (in case BroadcastChannel not available)
  window.addEventListener("storage", (ev) => {
    if (ev.key === STORAGE_KEY) {
      renderMessages(loadMessages());
    }
    if (ev.key === NAME_KEY) updateAuthUI();
  });

  // initial render
  renderMessages(loadMessages());
  updateAuthUI();

  // expose some debug controls (optional)
  window.minichat = {
    addMessage: (m) => addMessage(m),
    load: loadMessages,
    clear: () => {
      localStorage.removeItem(STORAGE_KEY);
      renderMessages([]);
      if (bc) bc.postMessage({ type: "cleared" });
    },
  };

  // UI polish
  statusEl.querySelector("span").textContent = "Local";
  // focus input if signed in
  if (getMyName()) msgInput.focus();
})();
