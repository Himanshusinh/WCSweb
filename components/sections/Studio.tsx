import Link from 'next/link';

// About the studio, why WildChild, numbers and rental.
export default function Studio() {
  return (
    <>
      <section className="studio page-first" id="studio">
        <div className="studio__grid">
          <div>
            <p className="crumb"><Link href="/">Home</Link><span aria-hidden="true">/</span>Studio</p>
            <p className="eyebrow">The studio</p>
            <h1 className="section-title" data-split="">Ahmedabad-born.<br />Built for <em>spectacle.</em></h1>
          </div>
          <div className="studio__copy">
            <p>WildChild Studios combines technical know-how, concept work and stubborn persistence. We have mapped 30-foot structures for national events, turned stalls into walk-in stories and given museums characters that tell their own history.</p>
            <p>We run the whole pipeline in-house, from concept and 3D to simulation, AI, code and hardware. Our own projectors, VR rigs and render workstations are available to hire, so your show arrives on time and runs precisely.</p>
          </div>
        </div>
        <div className="why">
          <div className="why__item"><span>01</span><h4>End to end, in-house</h4><p>Concept, 3D, simulation, AI, code and on-site operation under one roof. One team and one point of contact.</p></div>
          <div className="why__item"><span>02</span><h4>Our own hardware</h4><p>Projectors up to 14K lumens, VR headsets and render nodes from our own fleet, tested before they ship.</p></div>
          <div className="why__item"><span>03</span><h4>Built to the site</h4><p>Every surface is surveyed and scanned, so content fits the real building, stall or room, not a template.</p></div>
          <div className="why__item"><span>04</span><h4>Real-time &amp; AI ready</h4><p>Game-engine and generative AI pipelines give you faster previews, quicker changes and more versions.</p></div>
        </div>
        <div className="stats">
          <div className="stat"><span className="stat__num" data-count="14">0</span><span className="stat__unit">K</span><p>lumen projectors in our own rental fleet</p></div>
          <div className="stat"><span className="stat__num" data-count="30">0</span><span className="stat__unit">ft</span><p>structures mapped for national-scale events</p></div>
          <div className="stat"><span className="stat__num" data-count="9">0</span><span className="stat__unit">+</span><p>immersive technologies, from LIDAR to holograms</p></div>
          <div className="stat"><span className="stat__num" data-count="2">0</span><span className="stat__unit"></span><p>offices: Ahmedabad, India &amp; Illinois, USA</p></div>
        </div>
        <div className="rental">
          <p className="eyebrow">Hardware rental</p>
          <ul>
            <li><b>Projectors</b> up to 14K lumens</li>
            <li><b>VR headsets</b> room-scale &amp; standalone</li>
            <li><b>Workstations</b> multi-GPU render nodes</li>
            <li><b>Touch kiosks</b> &amp; holographic displays</li>
          </ul>
        </div>
      </section>
    </>
  );
}
