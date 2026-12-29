import type { ComponentChildren } from "preact";

export function Rail({
  title,
  action,
  children
}: {
  title: string;
  action?: ComponentChildren;
  children: ComponentChildren;
}) {
  return (
    <section class="rail" data-cooper-region="rail">
      <div class="rail-head">
        <h2 class="rail-title">{title}</h2>
        {action}
      </div>
      <div class="rail-scroll">{children}</div>
    </section>
  );
}
