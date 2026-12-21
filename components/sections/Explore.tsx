import Link from 'next/link';

// Home: cards linking to the other pages.
export default function Explore() {
  return (
    <>
      <section className="explore">
        <Link href="/services" className="explore__card" data-cursor="hover">
          <span className="explore__num">01</span><h3>Services</h3>
          <p>All seven disciplines, each shown live in 3D, with what you get, where it&apos;s used and the tools behind it.</p>
          <span className="explore__go">See services <span aria-hidden="true">→</span></span>
        </Link>
        <Link href="/work" className="explore__card" data-cursor="hover">
          <span className="explore__num">02</span><h3>Work</h3>
          <p>Shows, exhibitions and installations we&apos;ve delivered, filterable by discipline with live previews.</p>
          <span className="explore__go">See our work <span aria-hidden="true">→</span></span>
        </Link>
        <Link href="/studio" className="explore__card" data-cursor="hover">
          <span className="explore__num">03</span><h3>Studio</h3>
          <p>Who we are, why clients come back, our numbers and the projection and VR kit you can rent.</p>
          <span className="explore__go">Meet the studio <span aria-hidden="true">→</span></span>
        </Link>
        <Link href="/contact" className="explore__card" data-cursor="hover">
          <span className="explore__num">04</span><h3>Start a project</h3>
          <p>Tell us the goal, the venue and the date. We reply within one working day.</p>
          <span className="explore__go">Contact us <span aria-hidden="true">→</span></span>
        </Link>
      </section>
    </>
  );
}
