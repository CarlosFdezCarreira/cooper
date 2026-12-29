import { useEffect, useState } from "preact/hooks";
import { mediaApi } from "../../core/api";
import { buildUserAvatarUrl } from "../../core/api/client";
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
      if (active) setPublicUsers(users.slice(0, 5));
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
    <div class="login-shell" data-cooper-region="login">
      <main class="login-inner">
        <div style={{ textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: "8px" }}>
          <Brand size="2.1rem" />
          {serverReachable === true && info && (
            <span class="server-status-line">
              <span style={{ width: "6px", height: "6px", borderRadius: "999px", background: "var(--cooper-ok)" }} />
              {info.ServerName}
            </span>
          )}
          {serverReachable === false && (
            <span class="server-status-line" style={{ color: "#fca5a5" }}>
              <span class="live-dot" />
              Sin conexión con el servidor (/jf)
            </span>
          )}
        </div>

        {publicUsers.length > 0 && (
          <section class="login-avatars" aria-label="Acceso rápido de perfiles">
            {publicUsers.map((u) => {
              const avatar = buildUserAvatarUrl(u.Id, u.PrimaryImageTag);
              const selected = username.toLowerCase() === u.Name.toLowerCase();
              return (
                <button
                  key={u.Id}
                  type="button"
                  class={`login-avatar-item ${selected ? "active" : ""}`}
                  onClick={() => setUsername(u.Name)}
                >
                  <span class="login-avatar-ring">
                    {avatar ? <img src={avatar} alt={u.Name} /> : u.Name[0]?.toUpperCase()}
                  </span>
                  <span style={{ fontSize: "0.78rem", fontWeight: 500 }}>{u.Name}</span>
                </button>
              );
            })}
          </section>
        )}

        <form class="login-form" onSubmit={handleSubmit}>
          <div>
            <label for="cooper-user" class="field-label">
              Usuario
            </label>
            <input
              id="cooper-user"
              class="field-input"
              type="text"
              value={username}
              onInput={(e) => setUsername((e.target as HTMLInputElement).value)}
              placeholder="Tu usuario"
              autocomplete="username"
              required
            />
          </div>

          <div>
            <label for="cooper-pass" class="field-label">
              Contraseña
            </label>
            <input
              id="cooper-pass"
              class="field-input"
              type="password"
              value={password}
              onInput={(e) => setPassword((e.target as HTMLInputElement).value)}
              placeholder="••••••••"
              autocomplete="current-password"
            />
          </div>

          {error && (
            <div style={{ color: "#fca5a5", fontSize: "0.8rem" }}>{error}</div>
          )}

          <button type="submit" class="btn btn-primary" disabled={loading} style={{ width: "100%", marginTop: "4px" }}>
            {loading ? "Conectando..." : "Entrar"}
          </button>

          {appConfig.enableDemo && (
            <button type="button" class="btn btn-ghost btn-sm" onClick={enterDemo} style={{ width: "100%" }}>
              Entrar en modo demo
            </button>
          )}
        </form>
      </main>
    </div>
  );
}
