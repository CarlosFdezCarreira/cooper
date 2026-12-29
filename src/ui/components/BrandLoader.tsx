import { appConfig } from "../../core/config";

export function BrandLoader({
  label,
  compact = false
}: {
  label?: string;
  compact?: boolean;
}) {
  const loaderUrl = appConfig.loaderUrl;
  const name = appConfig.brandName;

  return (
    <div
      class={`brand-loader ${compact ? "compact" : ""}`}
      role="status"
      aria-live="polite"
      data-cooper-region="loader"
    >
      {loaderUrl ? (
        /\.(mp4|webm)(\?|$)/i.test(loaderUrl) ? (
          <video
            class="brand-loader-media"
            src={loaderUrl}
            autoPlay
            muted
            loop
            playsInline
          />
        ) : (
          <img class="brand-loader-media" src={loaderUrl} alt={name} />
        )
      ) : (
        <span class="brand-loader-spinner" aria-label={label || "Cargando"} />
      )}
      {label && <span class="brand-loader-label">{label}</span>}
    </div>
  );
}
