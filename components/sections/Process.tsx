// How we work: four steps.
export default function Process() {
  return (
    <>
      <section className="process" id="process">
        <header className="section-head">
          <p className="eyebrow">How we work</p>
          <h2 className="section-title" data-split="">From brief to<br /><em>opening night.</em></h2>
        </header>
        <ol className="steps">
          <li className="step"><span>01</span><h4>Discover</h4><p>Site survey, LIDAR scan and a brief that defines what visitors should feel.</p></li>
          <li className="step"><span>02</span><h4>Design</h4><p>Concept art, storyboards and real-time previz, so you see the show before we build it.</p></li>
          <li className="step"><span>03</span><h4>Produce</h4><p>3D, simulation, generative AI, sound and interactive code, all made in-house.</p></li>
          <li className="step"><span>04</span><h4>Deploy</h4><p>Install, calibrate, blend and operate the show. We stay on site until it runs without a hitch.</p></li>
        </ol>
      </section>
    </>
  );
}
