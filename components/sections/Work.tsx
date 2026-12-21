import Link from 'next/link';

// Selected work: filters + live 3D preview on hover.
export default function Work() {
  return (
    <>
      <section className="work page-first" id="work">
        <header className="section-head work__head">
          <div>
            <p className="crumb"><Link href="/">Home</Link><span aria-hidden="true">/</span>Work</p>
            <p className="eyebrow">Selected work</p>
            <h1 className="section-title" data-split="">On stage,<br />on <em>site.</em></h1>
          </div>
          <div className="filters" role="tablist" aria-label="Filter work by discipline">
            <button className="is-active" data-filter="all">All <sup>12</sup></button>
            <button data-filter="mapping">Projection Mapping</button>
            <button data-filter="exhibition">Exhibitions</button>
            <button data-filter="interactive">Interactive</button>
            <button data-filter="vr3d">VR &amp; 3D</button>
            <button data-filter="labs">Labs</button>
          </div>
        </header>
        <ol className="work__list" id="workList">
          <li className="work__item" data-tags="interactive" data-preview="arch">
            <span className="work__idx">01</span>
            <div className="work__main"><h3>Aeron Heights: Live Interactive Tower</h3><p>A B+G+14 residential tower in Unreal Engine 5.9, streamed live to any browser: walk the site, change the time and weather, and check unit availability with floor plans. <a href="https://demo.wildchildstudios.com" target="_blank" rel="noopener" className="work__live">Open the live demo ↗</a></p></div>
            <span className="work__tags">Interactive · Arch Viz</span><span className="work__year">2026</span><span className="work__arrow">↗</span>
          </li>
          <li className="work__item" data-tags="vr3d exhibition" data-preview="vr">
            <span className="work__idx">02</span>
            <div className="work__main"><h3>Ramayan 360: VR Film</h3><p>An 8K 360° film of the Ramayan built in Unreal Engine for headsets and domes, from the forest ashrams to Lanka at night.</p></div>
            <span className="work__tags">VR · 360° Film</span><span className="work__year">2025</span><span className="work__arrow">↗</span>
          </li>
          <li className="work__item" data-tags="interactive exhibition" data-preview="room">
            <span className="work__idx">03</span>
            <div className="work__main"><h3>Immersive Forest Room</h3><p>A four-wall, 10K-wide real-time forest that wraps visitors in wildlife and weather, rendered with nDisplay.</p></div>
            <span className="work__tags">Immersive Room</span><span className="work__year">2026</span><span className="work__arrow">↗</span>
          </li>
          <li className="work__item" data-tags="vr3d" data-preview="model3d">
            <span className="work__idx">04</span>
            <div className="work__main"><h3>Maharana Pratap: Digital Human</h3><p>An in-house historical character, sculpted, groomed, armoured and rendered in Unreal Engine, part of a series with Chanakya, Shivaji and Garud.</p></div>
            <span className="work__tags">3D · Characters</span><span className="work__year">—</span><span className="work__arrow">↗</span>
          </li>
          <li className="work__item" data-tags="mapping" data-preview="projection">
            <span className="work__idx">05</span>
            <div className="work__main"><h3>Light &amp; Sound Show</h3><p>3D projection mapping on a 30 ft cut-out monument for a national event.</p></div>
            <span className="work__tags">Projection Mapping</span><span className="work__year">2019</span><span className="work__arrow">↗</span>
          </li>
          <li className="work__item" data-tags="exhibition interactive" data-preview="room">
            <span className="work__idx">06</span>
            <div className="work__main"><h3>Vibrant Gujarat</h3><p>Immersive pavilion experiences for the global investor summit.</p></div>
            <span className="work__tags">Exhibition · Interactive</span><span className="work__year">2019</span><span className="work__arrow">↗</span>
          </li>
          <li className="work__item" data-tags="interactive mapping" data-preview="arch">
            <span className="work__idx">07</span>
            <div className="work__main"><h3>Dholera City: Interactive Book</h3><p>A physical book that comes alive with projected masterplan stories.</p></div>
            <span className="work__tags">Interactive · Mapping</span><span className="work__year">—</span><span className="work__arrow">↗</span>
          </li>
          <li className="work__item" data-tags="mapping" data-preview="vfx">
            <span className="work__idx">08</span>
            <div className="work__main"><h3>National Conference Stage Show</h3><p>Large-format stage projection and show visuals for a 64th national conference.</p></div>
            <span className="work__tags">Projection Mapping · VFX</span><span className="work__year">2018</span><span className="work__arrow">↗</span>
          </li>
          <li className="work__item" data-tags="exhibition" data-preview="vr">
            <span className="work__idx">09</span>
            <div className="work__main"><h3>Ahmedabad Metro Stall</h3><p>Exhibition stall with immersive visuals that take visitors along the metro line.</p></div>
            <span className="work__tags">Exhibition · VR</span><span className="work__year">—</span><span className="work__arrow">↗</span>
          </li>
          <li className="work__item" data-tags="exhibition" data-preview="model3d">
            <span className="work__idx">10</span>
            <div className="work__main"><h3>Geology &amp; Mining Pavilion</h3><p>3D and holographic storytelling for the state mining department.</p></div>
            <span className="work__tags">Exhibition · 3D</span><span className="work__year">—</span><span className="work__arrow">↗</span>
          </li>
          <li className="work__item" data-tags="exhibition interactive" data-preview="arch">
            <span className="work__idx">11</span>
            <div className="work__main"><h3>Housing for All Stall</h3><p>Interactive architectural walkthroughs for a national housing scheme.</p></div>
            <span className="work__tags">Exhibition · Arch Viz</span><span className="work__year">—</span><span className="work__arrow">↗</span>
          </li>
          <li className="work__item" data-tags="labs" data-preview="genai">
            <span className="work__idx">12</span>
            <div className="work__main"><h3>WildChild Labs: Gen AI Shorts</h3><p>R&amp;D into human-directed generative film. In development.</p></div>
            <span className="work__tags">Labs · Gen AI</span><span className="work__year">2026</span><span className="work__arrow">↗</span>
          </li>
        </ol>
        <p className="work__note">Hover a project for a live preview.</p>
      </section>
    </>
  );
}
