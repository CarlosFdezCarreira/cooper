import type { ComponentChildren } from "preact";

export function Rail({
  title,
  live,
  action,
  children
}: {
  title: string;
  live?: boolean;
  action?: ComponentChildren;
  children: ComponentChildren;
}) {
  return (
    <section class="rail">
      <div class="rail-head">
        <h2 class="rail-title">
          {live && <span class="live-dot" />}
          {title}
        </h2>
        {action}
      </div>
      <div class="rail-scroll">{children}</div>
    </section>
  );
}
