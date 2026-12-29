import { useEffect, useState } from "preact/hooks";
import { appConfig } from "./core/config";
import { installGlobalShortcuts } from "./core/navigation/spatialNav";
import {
  activeViewSignal,
  type AppView,
  castModalOpenSignal,
  castTargetSignal,
  searchOpenSignal,
  sessionSignal,
  setSession,
  toastsSignal
} from "./core/state/store";
import { LoginView } from "./features/auth/LoginView";
import { CastModal } from "./features/cast/CastModal";
import { CatalogView } from "./features/catalog/CatalogView";
import { DetailModal } from "./features/detail/DetailModal";
import { HomeView } from "./features/home/HomeView";
import { LiveTvView } from "./features/live/LiveTvView";
import { PlayerOverlay } from "./features/player/PlayerOverlay";
import { SearchModal } from "./features/search/SearchModal";
import { Brand } from "./ui/components/Brand";
import {
  IconBookmark,
  IconCast,
  IconHome,
  IconMovie,
  IconSearch,
  IconSensors,
  IconTv
} from "./ui/icons";

export function App() {
  const session = sessionSignal.value;
  const view = activeViewSignal.value;
  const toasts = toastsSignal.value;
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const uninstall = installGlobalShortcuts();
    const onScroll = () => setScrolled(window.scrollY > 24);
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

  const navItems: { id: AppView; label: string; mobileLabel: string; live?: boolean }[] = [
    { id: "home", label: "Inicio", mobileLabel: "Inicio" },
    { id: "movies", label: "Películas", mobileLabel: "Películas" },
    { id: "series", label: "Series", mobileLabel: "Series" },
    ...(appConfig.enableLiveTv
      ? [{ id: "live" as const, label: "En directo", mobileLabel: "Directo", live: true }]
      : []),
    { id: "favorites", label: "Mi lista", mobileLabel: "Mi lista" }
  ];

  const goTo = (next: AppView) => {
    activeViewSignal.value = next;
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const renderMobileIcon = (id: AppView, active: boolean) => {
    switch (id) {
      case "home":
        return <IconHome size={22} filled={active} />;
      case "movies":
        return <IconMovie size={22} />;
      case "series":
        return <IconTv size={22} />;
      case "live":
        return <IconSensors size={22} />;
      case "favorites":
        return <IconBookmark size={22} filled={active} />;
    }
  };

  return (
    <>
      <header
        class={`topbar ${scrolled ? "scrolled" : ""} ${view !== "home" ? "solid" : ""}`}
        data-cooper-region="topbar"
      >
        <div class="topbar-inner">
          <div class="topbar-left">
            <button onClick={() => goTo("home")} aria-label={appConfig.brandName}>
              <Brand size="1.375rem" />
            </button>

            <nav class="nav-links" aria-label="Navegación principal">
              {navItems.map((n) => (
                <button
                  key={n.id}
                  class={`nav-link ${view === n.id ? "active" : ""}`}
                  aria-current={view === n.id ? "page" : undefined}
                  onClick={() => goTo(n.id)}
                >
                  {n.live && <span class="live-dot" aria-hidden="true" />}
                  <span>{n.label}</span>
                </button>
              ))}
            </nav>
          </div>

          <div class="topbar-right">
            <button
              class="icon-btn"
              onClick={() => (castModalOpenSignal.value = true)}
              style={{ color: castTargetSignal.value ? "var(--cooper-accent)" : undefined }}
              aria-label="Enviar a dispositivo"
              title={
                castTargetSignal.value
                  ? `Conectado a ${castTargetSignal.value.deviceName}`
                  : "Enviar a TV / dispositivo"
              }
            >
              <IconCast size={20} active={Boolean(castTargetSignal.value)} />
            </button>

            <button
              class="icon-btn"
              onClick={() => (searchOpenSignal.value = true)}
              aria-label="Buscar"
              title="Buscar (/)"
            >
              <IconSearch size={21} />
            </button>

            <button
              class="avatar-btn"
              onClick={() => setSession(null)}
              aria-label={`Perfil de ${session.username} (cerrar sesión)`}
              title={`${session.username} — Cambiar usuario`}
            >
              {session.avatarUrl ? (
                <img src={session.avatarUrl} alt={session.username} />
              ) : (
                session.username[0]?.toUpperCase()
              )}
            </button>
          </div>
        </div>
      </header>

      {view === "home" && <HomeView />}
      {view === "movies" && <CatalogView kind="movies" />}
      {view === "series" && <CatalogView kind="series" />}
      {view === "favorites" && <CatalogView kind="favorites" />}
      {view === "live" && <LiveTvView />}

      <nav class="mobile-nav" aria-label="Navegación móvil" data-cooper-region="mobile-nav">
        {navItems.map((n) => {
          const isActive = view === n.id;
          return (
            <button
              key={n.id}
              class={`mobile-nav-btn ${isActive ? "active" : ""}`}
              aria-current={isActive ? "page" : undefined}
              onClick={() => goTo(n.id)}
            >
              {n.live && <span class="mobile-live-dot" aria-hidden="true" />}
              {renderMobileIcon(n.id, isActive)}
              <span>{n.mobileLabel}</span>
            </button>
          );
        })}
      </nav>

      <DetailModal />
      <SearchModal />
      <PlayerOverlay />
      <CastModal />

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
