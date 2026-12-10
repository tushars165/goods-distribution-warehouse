import type { ReactNode } from 'react';

/** Page intro card: title, a line of context, key figures and actions. `image` is kept for older callers but no longer shown. */
export default function Banner({ title, children, actions }: { image?: string; title: ReactNode; children?: ReactNode; actions?: ReactNode }) {
  return (
    <section className="banner">
      <div className="banner-in">
        <h2>{title}</h2>
        {children}
      </div>
      {actions && <div className="row banner-actions">{actions}</div>}
    </section>
  );
}
