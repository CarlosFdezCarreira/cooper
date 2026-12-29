import { appConfig } from "../../core/config";

export function Brand({ size = "1.375rem" }: { size?: string }) {
  if (appConfig.logoUrl) {
    return (
      <span class="brand" data-cooper-brand="logo" style={{ fontSize: size }}>
        <img class="brand-logo-img" src={appConfig.logoUrl} alt={appConfig.brandName} />
      </span>
    );
  }

  return (
    <span class="brand" data-cooper-brand="wordmark" style={{ fontSize: size }}>
      <span>{appConfig.brandName}</span>
    </span>
  );
}
