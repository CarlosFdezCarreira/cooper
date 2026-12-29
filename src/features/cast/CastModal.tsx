import { useEffect, useState } from "preact/hooks";
import { mediaApi } from "../../core/api";
import {
  castModalOpenSignal,
  castTargetSignal,
  playerSessionSignal,
  pushToast,
  sessionSignal
} from "../../core/state/store";
import type { RemoteDeviceSession } from "../../core/types";
import { IconCast, IconCheck, IconClose, IconPause, IconPlay } from "../../ui/icons";

export function CastModal() {
  const open = castModalOpenSignal.value;
  const session = sessionSignal.value;
  const activeTarget = castTargetSignal.value;
  const [devices, setDevices] = useState<RemoteDeviceSession[]>([]);
  const [loading, setLoading] = useState(false);

  const refresh = async () => {
    if (!session) return;
    setLoading(true);
    try {
      const list = await mediaApi.getCastDevices(session);
      setDevices(list);
    } catch {
      setDevices([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) refresh();
  }, [open, session?.userId]);

  if (!open || !session) return null;

  const close = () => {
    castModalOpenSignal.value = false;
  };

  const selectDevice = async (device: RemoteDeviceSession) => {
    castTargetSignal.value = device;
    close();

    // If something is currently playing locally, hand it off directly to the TV
    const currentPlayer = playerSessionSignal.value;
    if (currentPlayer) {
      const video = document.querySelector(".player-video") as HTMLVideoElement | null;
      const pos = video && !currentPlayer.isLive ? video.currentTime : 0;
      playerSessionSignal.value = null;
      try {
        await mediaApi.castPlayItem(session, device.id, currentPlayer.item.id, pos);
        castTargetSignal.value = {
          ...device,
          nowPlayingTitle: currentPlayer.item.name,
          isPaused: false
        };
        pushToast(`Enviando "${currentPlayer.item.name}" a ${device.deviceName}`);
      } catch {
        pushToast(`Conectado a ${device.deviceName}, pero falló el envío`);
      }
      return;
    }

    pushToast(`Conectado a ${device.deviceName}`);
  };

  const sendCommand = async (cmd: "PlayPause" | "Stop") => {
    if (!activeTarget) return;
    try {
      await mediaApi.castPlaystate(session, activeTarget.id, cmd);
      if (cmd === "Stop") {
        castTargetSignal.value = { ...activeTarget, nowPlayingTitle: undefined, isPaused: false };
        pushToast(`Detenido en ${activeTarget.deviceName}`);
      } else {
        castTargetSignal.value = { ...activeTarget, isPaused: !activeTarget.isPaused };
      }
    } catch {
      pushToast("No se pudo enviar el comando al dispositivo");
    }
  };

  return (
    <div
      class="modal-backdrop"
      style={{ zIndex: 130 }}
      data-cooper-region="cast"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div class="search-dialog" style={{ maxWidth: "520px" }} role="dialog" aria-modal="true" aria-label="Enviar a dispositivo">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <span style={{ color: activeTarget ? "var(--cooper-accent)" : "var(--cooper-text)", display: "inline-flex" }}>
              <IconCast size={22} active={Boolean(activeTarget)} />
            </span>
            <div>
              <h2 style={{ margin: 0, fontFamily: "var(--font-display)", fontSize: "1.15rem", fontWeight: 600 }}>
                Enviar a dispositivo
              </h2>
              <p style={{ margin: "2px 0 0", fontSize: "0.78rem", color: "var(--cooper-text-muted)" }}>
                Reproducción remota vía Jellyfin
              </p>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <button class="pill" onClick={refresh} disabled={loading}>
              {loading ? "..." : "Actualizar"}
            </button>
            <button class="icon-btn" onClick={close} aria-label="Cerrar">
              <IconClose size={20} />
            </button>
          </div>
        </div>

        {activeTarget && (
          <div class="source-row active" style={{ flexDirection: "column", alignItems: "stretch", gap: "10px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: "0.9rem" }}>{activeTarget.deviceName}</div>
                <div style={{ fontSize: "0.76rem", color: "var(--cooper-text-muted)" }}>
                  {activeTarget.nowPlayingTitle
                    ? `En reproducción: ${activeTarget.nowPlayingTitle}`
                    : `${activeTarget.client} · Listo para recibir`}
                </div>
              </div>
              <button
                class="pill"
                onClick={() => {
                  castTargetSignal.value = null;
                  pushToast("Reproducción devuelta a este dispositivo");
                }}
              >
                Desconectar
              </button>
            </div>

            {activeTarget.nowPlayingTitle && (
              <div style={{ display: "flex", gap: "8px" }}>
                <button class="btn btn-primary btn-sm" onClick={() => sendCommand("PlayPause")}>
                  {activeTarget.isPaused ? <IconPlay size={15} /> : <IconPause size={15} />}
                  <span>{activeTarget.isPaused ? "Reanudar" : "Pausar"}</span>
                </button>
                <button class="btn btn-glass btn-sm" onClick={() => sendCommand("Stop")}>
                  Detener
                </button>
              </div>
            )}
          </div>
        )}

        <div class="source-list">
          {loading && devices.length === 0 ? (
            <div style={{ padding: "24px 8px", textAlign: "center", color: "var(--cooper-text-muted)", fontSize: "0.86rem" }}>
              Buscando dispositivos activos...
            </div>
          ) : devices.length === 0 ? (
            <div style={{ padding: "22px 12px", textAlign: "center", color: "var(--cooper-text-muted)", fontSize: "0.84rem", lineHeight: 1.55 }}>
              No hay otros clientes de Jellyfin activos ahora mismo.
              <br />
              Abre Jellyfin en tu TV o dispositivo y pulsa <strong>Actualizar</strong>.
            </div>
          ) : (
            devices.map((d) => {
              const isSelected = activeTarget?.id === d.id;
              return (
                <button
                  key={d.id}
                  class={`source-row ${isSelected ? "active" : ""}`}
                  style={{ width: "100%", textAlign: "left" }}
                  onClick={() => selectDevice(d)}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: "0.9rem" }}>{d.deviceName}</div>
                    <div style={{ fontSize: "0.76rem", color: "var(--cooper-text-muted)", marginTop: "2px" }}>
                      {[d.client, d.userName, d.nowPlayingTitle ? `Viendo: ${d.nowPlayingTitle}` : null]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                  </div>
                  {isSelected && (
                    <span style={{ color: "var(--cooper-accent)", display: "inline-flex" }}>
                      <IconCheck size={18} />
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
