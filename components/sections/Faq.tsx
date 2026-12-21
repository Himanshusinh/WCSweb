import { FAQ } from '@/lib/faq';
import { SITE } from '@/lib/site';

// FAQ: one answer open at a time (lib/runtime.ts).
export default function Faq() {
  return (
    <section className="faq" id="faq">
      <div className="faq__grid">
        <header>
          <p className="eyebrow">FAQ</p>
          <h2 className="section-title" data-split="">Good questions,<br /><em>straight answers.</em></h2>
          <p className="section-lede">Can&apos;t find yours? Call <a href={SITE.phoneHref}>{SITE.phone}</a> or write to <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.</p>
        </header>
        <div className="faq__list">
          {FAQ.map((f, i) => (
            <details className="faq__item" key={f.q} open={i === 0}>
              <summary>{f.q}<span className="faq__icon" aria-hidden="true"></span></summary>
              <div className="faq__a"><p>{f.a}</p></div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
