import Link from 'next/link';

// Home hero: particle sculpture + rotating service showcase (driven by lib/runtime.ts).
export default function Hero() {
  return (
    <>
      <section className="hero" id="hero">
        <div className="view view--hero" data-scene="hero"></div>
        <div className="hero__inner">
          <p className="eyebrow hero__eyebrow"><span className="dot"></span> Immersive media studio · Ahmedabad / Illinois</p>
          <div className="hero__count" aria-hidden="true">
            <span className="hero__idx" id="heroIdx">01</span>
            <span className="hero__bar"><i id="formBar"></i></span>
            <span className="hero__total">07</span>
            <span className="hero__tag" id="formName">Projection Mapping</span>
          </div>
          <h1 className="sr-only">WildChild Studios: projection mapping, VFX, virtual reality, 3D animation, Gen AI film, interactive architecture and immersive rooms</h1>
          <p className="hero__title" id="heroTitle" data-split="">
            <span className="line">Projection</span>
            <span className="line"><em>Mapping.</em></span>
          </p>
          <p className="hero__lede" id="heroDesc">Facades, monuments and stages turned into moving screens, scanned and built to fit every surface.</p>
          <div className="hero__ctas">
            <a href="#projection-mapping" className="btn btn--solid magnetic" id="heroCta" data-cursor="hover"><span id="heroCtaText">Explore projection mapping</span> <span aria-hidden="true">→</span></a>
            <Link href="/contact" className="btn btn--ghost magnetic" data-cursor="hover">Book a showcase</Link>
          </div>
        </div>

        <div className="disciplines" id="disciplines" role="list" aria-label="Disciplines: hover to reshape the sculpture">
          <p className="disciplines__hint"><span className="hint-icon"></span>Our services · hover one to see it in 3D</p>
          <div className="disciplines__row">
            <a role="listitem" href="#projection-mapping" data-shape="1" className="is-active"><i>01</i>Projection Mapping</a>
            <a role="listitem" href="#vfx" data-shape="2"><i>02</i>VFX</a>
            <a role="listitem" href="#vr" data-shape="3"><i>03</i>Virtual Reality</a>
            <a role="listitem" href="#3d" data-shape="4"><i>04</i>3D Animation</a>
            <a role="listitem" href="#gen-ai-film" data-shape="5"><i>05</i>Gen AI Film</a>
            <a role="listitem" href="#architecture" data-shape="6"><i>06</i>Architecture Viz</a>
            <a role="listitem" href="#immersive-room" data-shape="7"><i>07</i>Immersive Room</a>
          </div>
        </div>
      </section>
    </>
  );
}
