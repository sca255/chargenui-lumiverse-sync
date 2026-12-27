/**
 * CharGenUI Companion Sync — Lumiverse Spindle Backend
 * Runs in Lumiverse's isolated Bun worker with access to `spindle.*` APIs.
 */

interface SyncState {
  chargenUrl: string;
  autoSync: boolean;
  trackedCards: Record<string, { name: string; updatedAt: string; lastSyncedAt: string }>;
}

const DEFAULT_STATE: SyncState = {
  chargenUrl: "http://localhost:3333",
  autoSync: true,
  trackedCards: {},
};

export async function setup(ctx: any) {
  const storage = ctx?.storage;
  let state: SyncState = {
    ...DEFAULT_STATE,
    ...((await storage?.get?.("sync_state")) || {}),
  };

  let ws: WebSocket | null = null;

  async function saveState() {
    if (storage?.set) {
      await storage.set("sync_state", state);
    }
  }

  async function fetchLibrary() {
    const base = state.chargenUrl.replace(/\/+$/, "");
    const res = await fetch(`${base}/api/library`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return Array.isArray(data) ? data : data.cards || [];
  }

  async function importCardToLumiverse(card: any) {
    const base = state.chargenUrl.replace(/\/+$/, "");
    const res = await fetch(`${base}/api/export-charx`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        character: card.character || card,
        avatarDataUrl: card.avatarBase64 || card.character?.avatar || "",
      }),
    });
    if (!res.ok) throw new Error(`CharX export failed: HTTP ${res.status}`);
    const bytes = new Uint8Array(await res.arrayBuffer());

    const spindleApi = (globalThis as any).spindle;
    if (spindleApi?.characters?.importCharx) {
      await spindleApi.characters.importCharx(bytes);
    } else if (spindleApi?.characters?.import) {
      await spindleApi.characters.import(bytes, `${card.character?.name || "character"}.charx`);
    }

    const id = card.id || card.character?.name;
    if (id) {
      state.trackedCards[id] = {
        name: card.character?.name || card.name || id,
        updatedAt: card.updatedAt || new Date().toISOString(),
        lastSyncedAt: new Date().toISOString(),
      };
      await saveState();
    }
    return { ok: true, id };
  }

  function connectWs() {
    const wsUrl = state.chargenUrl.replace(/\/+$/, "").replace(/^http/i, "ws") + "/api/ipc/ws";
    try {
      ws = new WebSocket(wsUrl);
      ws.onmessage = async (ev) => {
        try {
          const msg = JSON.parse(String(ev.data));
          if (msg.type === "card_updated" || msg.type === "avatar_updated" || msg.type === "library_updated") {
            if (state.autoSync && msg.cardId && state.trackedCards[msg.cardId]) {
              const cards = await fetchLibrary();
              const target = cards.find((c: any) => c.id === msg.cardId);
              if (target) await importCardToLumiverse(target);
            }
            ctx?.emit?.("chargen_library_changed", msg);
          }
        } catch {
          // ignore non-JSON frames
        }
      };
      ws.onclose = () => {
        setTimeout(connectWs, 5000);
      };
    } catch {
      setTimeout(connectWs, 5000);
    }
  }

  ctx?.rpc?.handle?.("getState", async () => state);
  ctx?.rpc?.handle?.("setAutoSync", async (enabled: boolean) => {
    state.autoSync = Boolean(enabled);
    await saveState();
    return state;
  });
  ctx?.rpc?.handle?.("getLibrary", async () => fetchLibrary());
  ctx?.rpc?.handle?.("importCard", async (card: any) => importCardToLumiverse(card));
  ctx?.rpc?.handle?.("unlinkCard", async (cardId: string) => {
    delete state.trackedCards[cardId];
    await saveState();
    return state;
  });

  connectWs();
}
