/**
 * CharGenUI Companion Sync — Lumiverse Spindle Frontend
 */

export async function setup(ctx: any) {
  const container = document.createElement("div");
  container.id = "cg-spindle-sync-root";
  container.style.cssText =
    "position:fixed;right:16px;bottom:16px;width:300px;background:#0f172a;color:#f8fafc;border:1px solid #334155;border-radius:10px;padding:10px;font-family:system-ui,sans-serif;font-size:12px;z-index:9999;box-shadow:0 10px 25px rgba(0,0,0,0.45);";

  container.innerHTML = `
    <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;font-weight:600;">
      <span>🔄 CharGenUI Sync</span>
      <button id="cg-spindle-refresh" style="margin-left:auto;background:#334155;color:#e2e8f0;border:none;border-radius:4px;padding:2px 8px;cursor:pointer;">↻</button>
    </div>
    <label style="display:flex;align-items:center;gap:6px;margin-bottom:8px;color:#cbd5e1;">
      <input type="checkbox" id="cg-spindle-autosync" checked />
      <span>Auto-sync tracked cards</span>
    </label>
    <div id="cg-spindle-list" style="max-height:280px;overflow-y:auto;"></div>
  `;

  document.body.appendChild(container);

  async function render() {
    const listEl = document.getElementById("cg-spindle-list");
    const autoChk = document.getElementById("cg-spindle-autosync") as HTMLInputElement | null;
    if (!listEl) return;

    try {
      const state = (await ctx?.rpc?.call?.("getState")) || { autoSync: true, trackedCards: {} };
      if (autoChk) autoChk.checked = Boolean(state.autoSync);
      const cards = (await ctx?.rpc?.call?.("getLibrary")) || [];

      if (!cards.length) {
        listEl.innerHTML = `<div style="color:#64748b;">No characters in CharGenUI library.</div>`;
        return;
      }

      listEl.innerHTML = cards
        .map((c: any) => {
          const id = c.id || c.character?.name;
          const name = c.character?.name || c.name || "Unnamed";
          const tracked = state.trackedCards?.[id];
          return `
            <div style="padding:8px;border:1px solid #1e293b;border-radius:6px;background:#111827;margin-bottom:6px;">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                <strong>${name}</strong>
                <span style="font-size:10px;padding:2px 6px;border-radius:999px;background:${tracked ? "#065f46" : "#334155"};color:${tracked ? "#6ee7b7" : "#cbd5e1"};">${tracked ? "Synced" : "Available"}</span>
              </div>
              <div style="display:flex;gap:6px;">
                <button data-cg-import="${id}" style="background:#4f46e5;color:#fff;border:none;border-radius:4px;padding:4px 8px;font-size:11px;cursor:pointer;">${tracked ? "Re-Sync" : "Import .charx"}</button>
                ${tracked ? `<button data-cg-unlink="${id}" style="background:#7f1d1d;color:#fecaca;border:none;border-radius:4px;padding:4px 8px;font-size:11px;cursor:pointer;">Unlink</button>` : ""}
              </div>
            </div>
          `;
        })
        .join("");

      listEl.querySelectorAll("[data-cg-import]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const id = btn.getAttribute("data-cg-import");
          const card = cards.find((c: any) => (c.id || c.character?.name) === id);
          if (card) {
            await ctx?.rpc?.call?.("importCard", card);
            await render();
          }
        });
      });

      listEl.querySelectorAll("[data-cg-unlink]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const id = btn.getAttribute("data-cg-unlink");
          await ctx?.rpc?.call?.("unlinkCard", id);
          await render();
        });
      });
    } catch {
      listEl.innerHTML = `<div style="color:#f87171;">CharGenUI offline (:3333).</div>`;
    }
  }

  document.getElementById("cg-spindle-refresh")?.addEventListener("click", render);
  document.getElementById("cg-spindle-autosync")?.addEventListener("change", async (e) => {
    const target = e.target as HTMLInputElement;
    await ctx?.rpc?.call?.("setAutoSync", target.checked);
  });

  ctx?.on?.("chargen_library_changed", render);
  await render();
}
