import { useEffect, useState } from "preact/hooks";
import { mediaApi } from "../../core/api";
import { appConfig } from "../../core/config";
import { pushToast, serverInfoSignal, setSession } from "../../core/state/store";
import type { PublicUser } from "../../core/types";
import { Brand } from "../../ui/components/Brand";

export function LoginView() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [publicUsers, setPublicUsers] = useState<PublicUser[]>([]);
  const [serverReachable, setServerReachable] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    mediaApi
      .getPublicInfo()
      .then((info) => {
        if (!active) return;
        serverInfoSignal.value = info;
        setServerReachable(true);
      })
      .catch(() => {
        if (!active) return;
        setServerReachable(false);
      });

    mediaApi.getPublicUsers().then((users) => {
      if (active) setPublicUsers(users.slice(0, 6));
    });

    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    if (!username.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const session = await mediaApi.authenticate(username.trim(), password);
      setSession(session);
      pushToast(`Hola, ${session.username}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Usuario o contraseña incorrectos");
    } finally {
      setLoading(false);
    }
  };

  const enterDemo = () => {
    const demo = mediaApi.createDemoSession();
    setSession(demo);
    pushToast("Modo demo activado");
  };

  const info = serverInfoSignal.value;

  return (
    <div class="login-shell">
      <div class="login-card">
        <div style={{ textAlign: "center", marginBottom: "24px" }}>
          <Brand size="2.2rem" />
          <p style={{ margin: "8px 0 0", color: "var(--text-muted)", fontSize: "0.9rem" }}>
            {appConfig.brandTagline}
          </p>
          <div style={{ marginTop: "12px" }}>
            {serverReachable === true && info && (
              <span class="badge badge-ok">
                ● {info.ServerName} · Jellyfin {info.Version}
              </span>
            )}
            {serverReachable === false && (
              <span class="badge badge-live">
                ● Sin conexión con el servidor Jellyfin (/jf)
              </span>
            )}
          </div>
        </div>

        {publicUsers.length > 0 && (
          <div class="public-users-grid">
            {publicUsers.map((u) => (
              <button
                key={u.Id}
                type="button"
                class="public-user-chip"
                onClick={() => setUsername(u.Name)}
              >
                <span class="user-avatar" style={{ width: "24px", height: "24px", fontSize: "0.72rem" }}>
                  {u.Name[0]?.toUpperCase()}
                </span>
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {u.Name}
                </span>
              </button>
            ))}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: "grid", gap: "12px" }}>
          <div style={{ display: "grid", gap: "6px" }}>
            <label for="cooper-user" style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
              Usuario
            </label>
            <input
              id="cooper-user"
              class="input-field"
              type="text"
              value={username}
              onInput={(e) => setUsername((e.target as HTMLInputElement).value)}
              placeholder="Tu usuario de Jellyfin"
              autocomplete="username"
              required
            />
          </div>

          <div style={{ display: "grid", gap: "6px" }}>
            <label for="cooper-pass" style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
              Contraseña
            </label>
            <input
              id="cooper-pass"
              class="input-field"
              type="password"
              value={password}
              onInput={(e) => setPassword((e.target as HTMLInputElement).value)}
              placeholder="••••••••"
              autocomplete="current-password"
            />
          </div>

          {error && (
            <div style={{ color: "#fca5a5", fontSize: "0.82rem", padding: "8px 10px", borderRadius: "10px", background: "rgba(239,68,68,0.14)" }}>
              {error}
            </div>
          )}

          <button type="submit" class="btn btn-accent" disabled={loading} style={{ width: "100%", marginTop: "4px" }}>
            {loading ? "Conectando..." : "Iniciar sesión"}
          </button>
        </form>

        {appConfig.enableDemo && (
          <div style={{ marginTop: "14px", paddingTop: "14px", borderTop: "1px solid var(--border)", textAlign: "center" }}>
            <button type="button" class="btn btn-ghost btn-sm" onClick={enterDemo}>
              Probar modo demo sin servidor
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
