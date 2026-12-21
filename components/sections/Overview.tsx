import Link from 'next/link';

// At a glance: one card per service, linking to its block on the home page.
export default function Overview() {
  return (
    <>
      <section className="overview" id="overview">
        <div className="overview__intro">
          <div>
            <p className="eyebrow">At a glance</p>
            <h2 className="section-title" data-split="">One studio.<br />Seven <em>disciplines.</em></h2>
          </div>
          <div className="overview__copy">
            <p>WildChild Studios is an immersive media studio based in Ahmedabad, India, with an office in Illinois, USA. We plan, design, produce and run experiences end to end.</p>
            <p>We work with governments, brands, real-estate developers, museums and event agencies, from a single launch film to a full pavilion.</p>
          </div>
        </div>
        <div className="overview__grid">
          <a href="#projection-mapping" className="ov-card" data-cursor="hover">
            <span className="ov-card__num">01</span>
            <h3>Projection Mapping</h3>
            <p>Turn buildings, stages and objects into moving screens.</p>
            <span className="ov-card__for"><b>Best for</b>Launches, festivals, heritage shows</span>
            <span className="ov-card__go">Explore <span aria-hidden="true">→</span></span>
          </a>
          <a href="#vfx" className="ov-card" data-cursor="hover">
            <span className="ov-card__num">02</span>
            <h3>VFX</h3>
            <p>Fire, water, crowds and set extensions for film and ads.</p>
            <span className="ov-card__for"><b>Best for</b>Films, TV commercials, music videos</span>
            <span className="ov-card__go">Explore <span aria-hidden="true">→</span></span>
          </a>
          <a href="#vr" className="ov-card" data-cursor="hover">
            <span className="ov-card__num">03</span>
            <h3>Virtual Reality</h3>
            <p>Walk-in VR, 360° films and AR for any headset or phone.</p>
            <span className="ov-card__for"><b>Best for</b>Real estate, training, exhibitions</span>
            <span className="ov-card__go">Explore <span aria-hidden="true">→</span></span>
          </a>
          <a href="#3d" className="ov-card" data-cursor="hover">
            <span className="ov-card__num">04</span>
            <h3>3D Animation</h3>
            <p>Products, characters and explainers, modelled and animated.</p>
            <span className="ov-card__for"><b>Best for</b>E-commerce, pharma, kids content</span>
            <span className="ov-card__go">Explore <span aria-hidden="true">→</span></span>
          </a>
          <a href="#gen-ai-film" className="ov-card" data-cursor="hover">
            <span className="ov-card__num">05</span>
            <h3>Gen AI Film</h3>
            <p>Human-directed AI films, made in days instead of months.</p>
            <span className="ov-card__for"><b>Best for</b>Ad films, pitches, social campaigns</span>
            <span className="ov-card__go">Explore <span aria-hidden="true">→</span></span>
          </a>
          <a href="#architecture" className="ov-card" data-cursor="hover">
            <span className="ov-card__num">06</span>
            <h3>Architecture Viz</h3>
            <p>Real-time walkthroughs and interactive masterplans.</p>
            <span className="ov-card__for"><b>Best for</b>Developers, sales galleries, government</span>
            <span className="ov-card__go">Explore <span aria-hidden="true">→</span></span>
          </a>
          <a href="#immersive-room" className="ov-card" data-cursor="hover">
            <span className="ov-card__num">07</span>
            <h3>Immersive Room</h3>
            <p>360° rooms that react to the people inside them.</p>
            <span className="ov-card__for"><b>Best for</b>Museums, experience centres, malls</span>
            <span className="ov-card__go">Explore <span aria-hidden="true">→</span></span>
          </a>
          <Link href="/contact" className="ov-card ov-card--cta" data-cursor="hover">
            <span className="ov-card__num">?</span>
            <h3>Not sure what fits?</h3>
            <p>Tell us the goal, the venue and the date. We&apos;ll suggest the right format and budget.</p>
            <span className="ov-card__go">Talk to us <span aria-hidden="true">→</span></span>
          </Link>
        </div>
      </section>
    </>
  );
}
