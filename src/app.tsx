import { useEffect, useState } from "preact/hooks";
import { appConfig } from "./core/config";
import { installGlobalShortcuts } from "./core/navigation/spatialNav";
import {
  activeViewSignal,
  type AppView,
  searchOpenSignal,
  sessionSignal,
  setSession,
  toastsSignal
} from "./core/state/store";
import { LoginView } from "./features/auth/LoginView";
import { CatalogView } from "./features/catalog/CatalogView";
import { DetailModal } from "./features/detail/DetailModal";
import { HomeView } from "./features/home/HomeView";
import { LiveTvView } from "./features/live/LiveTvView";
import { PlayerOverlay } from "./features/player/PlayerOverlay";
import { SearchModal } from "./features/search/SearchModal";
import { Brand } from "./ui/components/Brand";

export function App() {
  const session = sessionSignal.value;
  const view = activeViewSignal.value;
  const toasts = toastsSignal.value;
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const uninstall = installGlobalShortcuts();
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      uninstall();
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  if (!session) {
    return (
      <>
        <LoginView />
        <div class="toast-root" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} class="toast">
              {t.message}
            </div>
          ))}
        </div>
      </>
    );
  }

  const navItems: { id: AppView; label: string; live?: boolean; icon: string }[] = [
    { id: "home", label: "Inicio", icon: "⌂" },
    { id: "movies", label: "Películas", icon: "🎬" },
    { id: "series", label: "Series", icon: "📺" },
    ...(appConfig.enableLiveTv ? [{ id: "live" as const, label: "En directo", live: true, icon: "🔴" }] : []),
    { id: "favorites", label: "Mi lista", icon: "★" }
  ];

  const goTo = (next: AppView) => {
    activeViewSignal.value = next;
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <>
      <header class={`topbar ${scrolled ? "scrolled" : ""}`}>
        <div class="topbar-left">
          <button onClick={() => goTo("home")} aria-label={appConfig.brandName}>
            <Brand />
          </button>
          <nav class="nav-links" aria-label="Navegación">
            {navItems.map((n) => (
              <button
                key={n.id}
                class={`nav-link ${view === n.id ? "active" : ""}`}
                onClick={() => goTo(n.id)}
              >
                {n.live && <span class="live-dot" />}
                {n.label}
              </button>
            ))}
          </nav>
        </div>

        <div class="topbar-right">
          <button class="search-trigger" onClick={() => (searchOpenSignal.value = true)}>
            <span>🔍</span>
            <span>Buscar</span>
            <span class="kbd">/</span>
          </button>

          {session.isDemo && <span class="badge badge-tech">DEMO</span>}

          <button
            class="user-pill"
            onClick={() => setSession(null)}
            title="Cerrar sesión / Cambiar cuenta"
          >
            <span class="user-avatar">
              {session.avatarUrl ? (
                <img src={session.avatarUrl} alt={session.username} />
              ) : (
                session.username[0]?.toUpperCase()
              )}
            </span>
            <span class="user-name-label">{session.username}</span>
          </button>
        </div>
      </header>

      {view === "home" && <HomeView />}
      {view === "movies" && <CatalogView kind="movies" />}
      {view === "series" && <CatalogView kind="series" />}
      {view === "favorites" && <CatalogView kind="favorites" />}
      {view === "live" && <LiveTvView />}

      <nav class="mobile-nav" aria-label="Navegación móvil">
        {navItems.map((n) => (
          <button
            key={n.id}
            class={`mobile-nav-btn ${view === n.id ? "active" : ""}`}
            onClick={() => goTo(n.id)}
          >
            <span>{n.icon}</span>
            <span>{n.label}</span>
          </button>
        ))}
      </nav>

      <DetailModal />
      <SearchModal />
      <PlayerOverlay />

      <div class="toast-root" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} class="toast">
            {t.message}
          </div>
        ))}
      </div>
    </>
  );
}
