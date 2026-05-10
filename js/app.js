(function () {
  'use strict';

  const STORAGE_KEY = 'ballet-ai-chat-v1';

  const els = {
    modeSelect: document.getElementById('modeSelect'),
    modeBadge: document.getElementById('modeBadge'),
    modeHint: document.getElementById('modeHint'),
    newChannelBtn: document.getElementById('newChannelBtn'),
    channelList: document.getElementById('channelList'),
    activeChannelTitle: document.getElementById('activeChannelTitle'),
    messageThread: document.getElementById('messageThread'),
    composerForm: document.getElementById('composerForm'),
    messageInput: document.getElementById('messageInput'),
    sendBtn: document.getElementById('sendBtn'),
  };

  /** @typedef {{ id: string, name: string, messages: ChatMessage[], mode: 'text'|'image', updatedAt: number }} Channel */
  /** @typedef {{ id: string, role: 'user'|'assistant', content: string, createdAt: number, mode?: 'text'|'image', imageDataUrl?: string }} ChatMessage */

  /** @returns {{ channels: Channel[], activeId: string|null }} */
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const data = JSON.parse(raw);
      if (!data.channels || !Array.isArray(data.channels)) return defaultState();
      return {
        channels: data.channels.map(normalizeChannel),
        activeId: data.activeId && typeof data.activeId === 'string' ? data.activeId : null,
      };
    } catch {
      return defaultState();
    }
  }

  function defaultState() {
    const ch = createChannel('General');
    return { channels: [ch], activeId: ch.id };
  }

  /** @param {unknown} c */
  function normalizeChannel(c) {
    const id = typeof c.id === 'string' ? c.id : uid();
    const name = typeof c.name === 'string' ? c.name : 'Channel';
    const mode = c.mode === 'image' ? 'image' : 'text';
    const messages = Array.isArray(c.messages) ? c.messages.map(normalizeMessage) : [];
    const updatedAt = typeof c.updatedAt === 'number' ? c.updatedAt : Date.now();
    return { id, name, messages, mode, updatedAt };
  }

  /** @param {unknown} m */
  function normalizeMessage(m) {
    return {
      id: typeof m.id === 'string' ? m.id : uid(),
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: typeof m.content === 'string' ? m.content : '',
      createdAt: typeof m.createdAt === 'number' ? m.createdAt : Date.now(),
      mode: m.mode === 'image' ? 'image' : 'text',
      imageDataUrl: typeof m.imageDataUrl === 'string' ? m.imageDataUrl : undefined,
    };
  }

  /** @param {{ channels: Channel[], activeId: string|null }} state */
  function saveState(state) {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ channels: state.channels, activeId: state.activeId })
    );
  }

  function uid() {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }

  /** @param {string} name @returns {Channel} */
  function createChannel(name) {
    const id = uid();
    const now = Date.now();
    return {
      id,
      name: name.trim() || 'Untitled',
      messages: [
        {
          id: uid(),
          role: 'assistant',
          content:
            'Welcome to Basbosa AI. Pick **Text** or **Image** in the header. Each channel keeps its own history.',
          createdAt: now,
          mode: 'text',
        },
      ],
      mode: 'text',
      updatedAt: now,
    };
  }

  let state = loadState();

  function getActiveChannel() {
    if (!state.activeId) return null;
    return state.channels.find((c) => c.id === state.activeId) || null;
  }

  function sortChannels() {
    state.channels.sort((a, b) => b.updatedAt - a.updatedAt);
  }

  function updateModeUI() {
    const ch = getActiveChannel();
    const mode = ch ? ch.mode : 'text';
    els.modeSelect.value = mode;
    els.modeBadge.textContent = mode === 'image' ? 'Image' : 'Text';
    els.modeHint.textContent =
      mode === 'image'
        ? 'Image mode: uses generateImageViaApi (HF router image generations). Same hf_ token as text chat.'
        : 'Text mode: Hugging Face Inference via AIchat(); paste your token once when prompted (stored only in this browser).';
  }

  function renderChannelList() {
    sortChannels();
    els.channelList.innerHTML = '';
    state.channels.forEach((ch) => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className =
        'list-group-item list-group-item-action d-flex justify-content-between align-items-center' +
        (ch.id === state.activeId ? ' active' : '');
      item.setAttribute('role', 'option');
      item.setAttribute('aria-selected', ch.id === state.activeId ? 'true' : 'false');
      item.dataset.channelId = ch.id;

      const label = document.createElement('span');
      label.className = 'text-truncate me-2';
      label.textContent = ch.name;

      const mini = document.createElement('span');
      mini.className = 'badge bg-light text-dark border';
      mini.style.fontSize = '0.65rem';
      mini.textContent = ch.mode === 'image' ? 'Img' : 'Txt';

      item.appendChild(label);
      item.appendChild(mini);
      els.channelList.appendChild(item);
    });
  }

  function escapeHtml(s) {
    return s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /** basic **bold** for assistant welcome */
  function formatContent(htmlEscaped) {
    return htmlEscaped.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  }

  function renderMessages() {
    const ch = getActiveChannel();
    els.messageThread.innerHTML = '';
    if (!ch) {
      els.activeChannelTitle.textContent = '—';
      return;
    }
    els.activeChannelTitle.textContent = ch.name;

    ch.messages.forEach((m) => {
      const wrap = document.createElement('div');
      wrap.className = 'msg ' + (m.role === 'user' ? 'msg-user' : 'msg-assistant');

      const meta = document.createElement('div');
      meta.className = 'msg-meta';
      const when = new Date(m.createdAt).toLocaleString(undefined, {
        dateStyle: 'short',
        timeStyle: 'short',
      });
      meta.textContent = (m.role === 'user' ? 'You' : 'Assistant') + ' · ' + when;

      const body = document.createElement('div');
      body.innerHTML = formatContent(escapeHtml(m.content));

      wrap.appendChild(meta);
      wrap.appendChild(body);

      if (m.role === 'assistant' && m.mode === 'image') {
        if (m.imageDataUrl) {
          const img = document.createElement('img');
          img.className = 'msg-image img-fluid rounded mt-2';
          img.src = m.imageDataUrl;
          img.alt = m.content.slice(0, 200);
          wrap.appendChild(img);
        } else {
          const ph = document.createElement('div');
          ph.className = 'img-placeholder';
          ph.setAttribute('role', 'img');
          ph.setAttribute('aria-label', 'No image: ' + m.content.slice(0, 80));
          ph.textContent = m.content || 'No image data (generation error or old message).';
          wrap.appendChild(ph);
        }
      }

      els.messageThread.appendChild(wrap);
    });

    els.messageThread.scrollTop = els.messageThread.scrollHeight;
  }

  function syncUI() {
    updateModeUI();
    renderChannelList();
    renderMessages();
  }

  /** Fixed system prompt (prepended before channel history). */
  const INSTRUCTOR_SYSTEM =
    'you are an instructor for student teaching programing fundamentals';

  const HF_TOKEN_STORAGE = 'huggingface_api_key';

  function getHuggingfaceToken() {
    let token = localStorage.getItem(HF_TOKEN_STORAGE);
    if (!token || !token.trim()) {
      token = window.prompt(
        'Hugging Face Access Token (stored as localStorage.' + HF_TOKEN_STORAGE + '; create at huggingface.co/settings/tokens):',
        ''
      );
      if (token != null && token.trim()) localStorage.setItem(HF_TOKEN_STORAGE, token.trim());
      else token = '';
    }
    return (token || '').trim();
  }

  /**
   * Hugging Face OpenAI-compat router; `messages` is full thread (system + turns).
   * @param {Array<{ role: string, content: string }>} messages
   */
  async function AIchat(messages) {
    const token = getHuggingfaceToken();
    if (!token) {
      return 'No Hugging Face token set. Reload and paste a valid hf_ token when prompted.';
    }

    const response = await fetch('https://router.huggingface.co/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + token,
      },
      body: JSON.stringify({
        model: 'openai/gpt-oss-120b:groq',
        messages,
        max_tokens: 200,
      }),
    });

    const data = /** @type {Record<string, unknown>} */ (await response.json());

    if (!response.ok) {
      let detail =
        typeof data.error === 'string'
          ? data.error
          : data.error && typeof data.error === 'object' && typeof (/** @type {{ message?: string }} */ (data.error)).message === 'string'
            ? /** @type {{ message?: string }} */ (data.error).message
            : JSON.stringify(data).slice(0, 280);
      if (response.status === 401) {
        detail +=
          ' · Remove the bad token: DevTools → Application → Local Storage → delete huggingface_api_key → reload and paste a new hf_ token.';
      }
      throw new Error(response.status + ' ' + detail);
    }

    const choices = /** @type {{ choices?: Array<{ message?: { content?: unknown } }> }} */ (data).choices;
    const content = choices && choices[0] && choices[0].message ? choices[0].message.content : undefined;
    if (typeof content !== 'string') {
      throw new Error('Unexpected response shape from Hugging Face: ' + JSON.stringify(data).slice(0, 200));
    }
    return content;
  }

  /**
   * Build API messages: one system instructor line, then stored turns (assistant welcome,
   * user text in `content` for user messages, assistant replies).
   * @param {Channel} channel
   * @returns {Array<{ role: string, content: string }>}
   */
  function channelToApiMessages(channel) {
    const systemMsg = {
      role: 'system',
      content: INSTRUCTOR_SYSTEM,
    };
    const turns = channel.messages.map((m) => ({
      role: m.role,
      content: m.content,
    }));
    return [systemMsg, ...turns];
  }

  /**
   * Text-to-image via Hugging Face router (Together-style images API).
   * @param {string} prompt
   * @returns {Promise<{ caption: string, imageDataUrl: string }>}
   */
  async function generateImageViaApi(prompt) {
    const token = getHuggingfaceToken();
    if (!token) {
      throw new Error('No Hugging Face token set.');
    }

    const response = await fetch('https://router.huggingface.co/together/v1/images/generations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + token,
      },
      body: JSON.stringify({
        model: 'black-forest-labs/FLUX.1-schnell',
        prompt: prompt.trim().slice(0, 2000),
        response_format: 'b64_json',
      }),
    });

    const data = /** @type {Record<string, unknown>} */ (await response.json());

    if (!response.ok) {
      throw new Error(
        typeof data.error === 'string'
          ? data.error
          : 'HTTP ' + response.status + ' ' + JSON.stringify(data).slice(0, 400)
      );
    }

    const root = /** @type {{ data?: Array<{ b64_json?: string }> }} */ (data);
    const b64 = root.data && root.data[0] && typeof root.data[0].b64_json === 'string' ? root.data[0].b64_json : '';
    if (!b64) {
      throw new Error('Unexpected image response: ' + JSON.stringify(data).slice(0, 240));
    }

    const short = prompt.trim().slice(0, 120);
    return {
      caption: 'Generated: ' + short + (prompt.trim().length > 120 ? '…' : ''),
      imageDataUrl: 'data:image/png;base64,' + b64,
    };
  }

  /** @returns {Promise<{ content: string, imageDataUrl?: string }>} */
  async function assistantReply(userText, mode, channel) {
    if (mode === 'image') {
      try {
        const { caption, imageDataUrl } = await generateImageViaApi(userText);
        return { content: caption, imageDataUrl };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        return { content: 'Error generating image: ' + msg };
      }
    }
    try {
      const text = await AIchat(channelToApiMessages(channel));
      return { content: text };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return { content: 'Error calling the model: ' + msg };
    }
  }

  els.modeSelect.addEventListener('change', () => {
    const ch = getActiveChannel();
    if (!ch) return;
    ch.mode = els.modeSelect.value === 'image' ? 'image' : 'text';
    ch.updatedAt = Date.now();
    saveState(state);
    syncUI();
  });

  els.newChannelBtn.addEventListener('click', () => {
    const name = window.prompt('Channel name', 'New chat');
    if (name === null) return;
    const ch = createChannel(name);
    ch.mode = els.modeSelect.value === 'image' ? 'image' : 'text';
    state.channels.push(ch);
    state.activeId = ch.id;
    saveState(state);
    syncUI();
  });

  els.channelList.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-channel-id]');
    if (!btn) return;
    state.activeId = btn.dataset.channelId;
    saveState(state);
    syncUI();
  });

  els.composerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const ch = getActiveChannel();
    if (!ch) return;

    const text = els.messageInput.value.trim();
    if (!text) return;

    const mode = ch.mode;
    const userMsg = {
      id: uid(),
      role: /** @type {'user'} */ ('user'),
      content: text,
      createdAt: Date.now(),
      mode,
    };
    ch.messages.push(userMsg);
    ch.updatedAt = Date.now();
    els.messageInput.value = '';
    els.sendBtn.disabled = true;
    saveState(state);
    renderMessages();

    const reply = await assistantReply(text, mode, ch);

    const assistantMsg = {
      id: uid(),
      role: /** @type {'assistant'} */ ('assistant'),
      content: reply.content,
      ...(reply.imageDataUrl ? { imageDataUrl: reply.imageDataUrl } : {}),
      createdAt: Date.now(),
      mode,
    };
    ch.messages.push(assistantMsg);
    ch.updatedAt = Date.now();
    saveState(state);
    els.sendBtn.disabled = false;
    syncUI();
  });

  syncUI();
})();