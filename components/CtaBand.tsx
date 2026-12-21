import Link from 'next/link';

type Props = { title: React.ReactNode; text: string; cta: string; href: string };

// Closing call to action on inner pages.
export default function CtaBand({ title, text, cta, href }: Props) {
  return (
    <section className="cta-band">
      <div className="cta-band__inner">
        <h2 className="cta-band__title" data-split="">{title}</h2>
        <div>
          <p>{text}</p>
          <Link href={href} className="btn btn--solid magnetic" data-cursor="hover">{cta} <span aria-hidden="true">→</span></Link>
        </div>
      </div>
    </section>
  );
}
