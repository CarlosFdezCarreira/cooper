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
  const endsWithPlus = name.endsWith("+");
  const base = endsWithPlus ? name.slice(0, -1) : name;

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
        <div class="brand-loader-lockup">
          <span class="brand-loader-word">{base}</span>
          {endsWithPlus ? (
            <svg class="brand-loader-plus" viewBox="0 0 28 28" aria-hidden="true">
              <rect x="11.2" y="3.5" width="5.6" height="21" rx="0.9" fill="currentColor" />
              <rect x="3.5" y="11.2" width="21" height="5.6" rx="0.9" fill="currentColor" />
            </svg>
          ) : (
            <span class="brand-loader-ring" aria-hidden="true" />
          )}
        </div>
      )}
      {label && <span class="brand-loader-label">{label}</span>}
    </div>
  );
}
