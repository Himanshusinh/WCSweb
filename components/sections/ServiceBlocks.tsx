import Link from 'next/link';

// The seven service blocks, each with a live 3D stage (scenes/*).
export default function ServiceBlocks() {
  return (
    <>


        {/* 01 Projection mapping */}
        <article className="service" id="projection-mapping">
          <div className="service__text">
            <span className="service__num">01</span>
            <h3 className="service__title">Projection<br />Mapping</h3>
            <p className="service__kicker">Buildings become screens.</p>
            <p className="service__desc">Large-format 3D projection mapping on facades, monuments, stages and sculptures. We scan each surface, build content to fit it exactly, then align and blend it on site with projectors of up to 14K lumens.</p>
            <div className="specs"><div><b>14K</b><span>lumen projector fleet</span></div><div><b>LIDAR</b><span>surface scanning</span></div><div><b>4K</b><span>content per projector</span></div></div>
            <div className="tabs" data-tabs="">
              <div className="tabs__nav" role="tablist">
                <button role="tab" className="is-active" aria-selected="true">What you get</button>
                <button role="tab" aria-selected="false">Where it&apos;s used</button>
                <button role="tab" aria-selected="false">Tools &amp; tech</button>
                <span className="tabs__ink"></span>
              </div>
              <div className="tabs__panels">
                <ul className="tabs__panel service__list is-active" role="tabpanel"><li>Site survey &amp; LIDAR scan of the surface</li><li>Show content built to the exact geometry (2–15 min)</li><li>Projector plan: throw distance, lumens, blending</li><li>On-site alignment, show operation &amp; teardown</li></ul>
                <ul className="tabs__panel service__list" role="tabpanel"><li>Heritage &amp; government buildings</li><li>Product launches &amp; brand reveals</li><li>Festivals, weddings &amp; stage shows</li><li>Museums, sculptures &amp; car mapping</li></ul>
                <div className="tabs__panel tags" role="tabpanel"><span>LIDAR scanning</span><span>Blender / Cinema 4D</span><span>Unreal Engine</span><span>Resolume</span><span>MadMapper</span><span>Edge blending</span><span>14K lm projectors</span></div>
              </div>
            </div>
            <div className="service__cta">
              <Link href="/contact?service=Projection%20Mapping" className="btn btn--solid magnetic" data-cursor="hover" data-service="Projection Mapping">Plan a mapping show <span aria-hidden="true">→</span></Link>
              <Link href="/work?filter=mapping" className="link-arrow" data-cursor="hover" data-filter-link="mapping">Related work <span aria-hidden="true">↗</span></Link>
            </div>
          </div>
          <div className="stage" data-cursor="Light it">
            <div className="view" data-scene="projection"></div>
            <div className="hud">
              <span className="hud__tl">01 / PROJECTION_MAP.live</span>
              <span className="hud__tr"><i className="rec"></i> REALTIME</span>
              <span className="hud__bl hint"><span className="hint-icon"></span>Hover: paint the facade with light</span>
              <span className="hud__br">7 shows · looping</span>
            </div>
            <div className="modes" role="group" aria-label="Show"><span className="modes__label">Show</span><button className="is-active" data-mode="auto">Auto</button><button data-mode="film">Film</button><button data-mode="greenery">Greenery</button><button data-mode="illusion">Illusion</button><button data-mode="grid">Grid</button><button data-mode="ripple">Ripple</button><button data-mode="fire">Fire</button><button data-mode="mosaic">Mosaic</button></div>
          </div>
        </article>

        {/* 02 VFX */}
        <article className="service service--flip" id="vfx">
          <div className="service__text">
            <span className="service__num">02</span>
            <h3 className="service__title">Visual<br />Effects</h3>
            <p className="service__kicker">Simulated, then made believable.</p>
            <p className="service__desc">Particles, fire, water, smoke, destruction and photogrammetry, simulated and composited for films, commercials and live shows. If it can&apos;t be shot, we build it.</p>
            <div className="specs"><div><b>4K</b><span>final delivery</span></div><div><b>FX</b><span>fire · fluid · smoke</span></div><div><b>CG</b><span>integration &amp; comp</span></div></div>
            <div className="tabs" data-tabs="">
              <div className="tabs__nav" role="tablist">
                <button role="tab" className="is-active" aria-selected="true">What you get</button>
                <button role="tab" aria-selected="false">Where it&apos;s used</button>
                <button role="tab" aria-selected="false">Tools &amp; tech</button>
                <span className="tabs__ink"></span>
              </div>
              <div className="tabs__panels">
                <ul className="tabs__panel service__list is-active" role="tabpanel"><li>FX shots: fire, water, smoke, destruction</li><li>CG set extensions, clean-up &amp; paint-outs</li><li>Digital doubles via photogrammetry</li><li>Final compositing &amp; colour</li></ul>
                <ul className="tabs__panel service__list" role="tabpanel"><li>Films, OTT &amp; short films</li><li>TV commercials &amp; agency ads</li><li>Music videos</li><li>Backplates for live shows</li></ul>
                <div className="tabs__panel tags" role="tabpanel"><span>Houdini</span><span>Nuke</span><span>Blender</span><span>After Effects</span><span>EmberGen</span><span>RealityCapture</span><span>DaVinci Resolve</span></div>
              </div>
            </div>
            <div className="service__cta">
              <Link href="/contact?service=VFX" className="btn btn--solid magnetic" data-cursor="hover" data-service="VFX">Brief a VFX shot <span aria-hidden="true">→</span></Link>
              <Link href="/work?filter=mapping" className="link-arrow" data-cursor="hover" data-filter-link="mapping">Related work <span aria-hidden="true">↗</span></Link>
            </div>
          </div>
          <div className="stage">
            <div className="view" data-scene="vfx"></div>
            <div className="hud">
              <span className="hud__tl">02 / FX_SIM.disintegrate</span>
              <span className="hud__tr"><i className="rec"></i> 90,000 PARTICLES</span>
              <span className="hud__bl hint"><span className="hint-icon"></span>Move: push the particles · Click: shatter</span>
              <span className="hud__br">GPU · our UE5 character</span>
            </div>
            <div className="modes" role="group" aria-label="Element"><span className="modes__label">Element</span><button className="is-active" data-mode="fire">Fire</button><button data-mode="smoke">Smoke</button><button data-mode="water">Water</button><button data-mode="magic">Magic</button></div>
          </div>
        </article>

        {/* 03 VR */}
        <article className="service" id="vr">
          <div className="service__text">
            <span className="service__num">03</span>
            <h3 className="service__title">Virtual<br />Reality</h3>
            <p className="service__kicker">Put them inside the story.</p>
            <p className="service__desc">VR experiences for exhibitions, real estate, training and brand activations, built for standalone headsets and room-scale setups. AR companions extend them to any phone.</p>
            <div className="specs"><div><b>6DoF</b><span>room-scale freedom</span></div><div><b>90fps</b><span>comfort-tuned</span></div><div><b>WebXR</b><span>no app install</span></div></div>
            <div className="tabs" data-tabs="">
              <div className="tabs__nav" role="tablist">
                <button role="tab" className="is-active" aria-selected="true">What you get</button>
                <button role="tab" aria-selected="false">Where it&apos;s used</button>
                <button role="tab" aria-selected="false">Tools &amp; tech</button>
                <span className="tabs__ink"></span>
              </div>
              <div className="tabs__panels">
                <ul className="tabs__panel service__list is-active" role="tabpanel"><li>Interactive VR apps for Quest, Vive &amp; PC</li><li>360° films &amp; virtual tours</li><li>AR filters, WebAR &amp; print activations</li><li>Headset rental &amp; on-site staff</li></ul>
                <ul className="tabs__panel service__list" role="tabpanel"><li>Real estate walkthroughs</li><li>Training &amp; safety simulations</li><li>Exhibition booths &amp; launches</li><li>Museums &amp; digital heritage</li></ul>
                <div className="tabs__panel tags" role="tabpanel"><span>Unity</span><span>Unreal Engine</span><span>WebXR</span><span>Meta Quest</span><span>HTC Vive</span><span>360° capture</span><span>8th Wall / WebAR</span></div>
              </div>
            </div>
            <div className="service__cta">
              <Link href="/contact?service=Virtual%20Reality" className="btn btn--solid magnetic" data-cursor="hover" data-service="Virtual Reality">Build a VR experience <span aria-hidden="true">→</span></Link>
              <Link href="/work?filter=exhibition" className="link-arrow" data-cursor="hover" data-filter-link="exhibition">Related work <span aria-hidden="true">↗</span></Link>
            </div>
          </div>
          <div className="stage">
            <div className="view" data-scene="vr"></div>
            <div className="hud">
              <span className="hud__tl">03 / USER ↔ HEADSET VIEW</span>
              <span className="hud__tr"><i className="rec"></i> 6DoF</span>
              <span className="hud__bl hint"><span className="hint-icon"></span>Move: turn their head and see what they see</span>
              <span className="hud__br">Portal open</span>
            </div>
            <div className="modes" role="group" aria-label="World" data-cycle="7"><span className="modes__label">World</span><button className="is-active" data-mode="coral">Coral</button><button data-mode="ramayan">Ramayan 360</button><button data-mode="synthwave">Synthwave</button><button data-mode="galaxy">Galaxy</button><button data-mode="museum">Museum</button></div>
          </div>
        </article>

        {/* 04 3D */}
        <article className="service service--flip" id="3d">
          <div className="service__text">
            <span className="service__num">04</span>
            <h3 className="service__title">3D Animation<br />&amp; Modelling</h3>
            <p className="service__kicker">From wireframe to final frame.</p>
            <p className="service__desc">Modelling, texturing, rigging, motion capture and rendering. We make characters, products, packaging and whole worlds for TV, games, stereoscopic films and campaigns.</p>
            <div className="specs"><div><b>PBR</b><span>physically based look</span></div><div><b>Mocap</b><span>sensor capture</span></div><div><b>S3D</b><span>stereoscopic ready</span></div></div>
            <div className="tabs" data-tabs="">
              <div className="tabs__nav" role="tablist">
                <button role="tab" className="is-active" aria-selected="true">What you get</button>
                <button role="tab" aria-selected="false">Where it&apos;s used</button>
                <button role="tab" aria-selected="false">Tools &amp; tech</button>
                <span className="tabs__ink"></span>
              </div>
              <div className="tabs__panels">
                <ul className="tabs__panel service__list is-active" role="tabpanel"><li>Product &amp; packaging renders, stills + turntables</li><li>Character design, rigging &amp; animation</li><li>Motion capture sessions</li><li>Stereoscopic &amp; holographic content</li></ul>
                <ul className="tabs__panel service__list" role="tabpanel"><li>E-commerce &amp; catalogues</li><li>Pharma &amp; engineering explainers</li><li>TV, YouTube &amp; kids animation</li><li>Game &amp; AR-ready assets</li></ul>
                <div className="tabs__panel tags" role="tabpanel"><span>Blender</span><span>Maya</span><span>Cinema 4D</span><span>ZBrush</span><span>Substance</span><span>Redshift / Octane</span><span>Mocap suits</span></div>
              </div>
            </div>
            <div className="service__cta">
              <Link href="/contact?service=3D%20Animation" className="btn btn--solid magnetic" data-cursor="hover" data-service="3D Animation">Start a 3D project <span aria-hidden="true">→</span></Link>
              <Link href="/work?filter=exhibition" className="link-arrow" data-cursor="hover" data-filter-link="exhibition">Related work <span aria-hidden="true">↗</span></Link>
            </div>
          </div>
          <div className="stage">
            <div className="view" data-scene="model3d"></div>
            <div className="hud">
              <span className="hud__tl">04 / CHARACTER → RENDER</span>
              <span className="hud__tr"><i className="rec"></i> UE5 · IN-HOUSE</span>
              <span className="hud__bl hint"><span className="hint-icon"></span>Move: turn Maharana Pratap</span>
              <span className="hud__br">360° · 48 frames</span>
            </div>
            <div className="modes" role="group" aria-label="Pass"><span className="modes__label">Pass</span><button className="is-active" data-mode="scan">Scan</button><button data-mode="wire">Wireframe</button><button data-mode="clay">Clay</button><button data-mode="final">Final</button></div>
          </div>
        </article>

        {/* 05 Gen AI */}
        <article className="service" id="gen-ai-film">
          <div className="service__text">
            <span className="service__num">05</span>
            <h3 className="service__title">Gen AI<br />Film</h3>
            <p className="service__kicker">Directed by humans. Rendered at the speed of thought.</p>
            <p className="service__desc">Generative AI pipelines combined with real CG craft. We go from concept to storyboard to finished shots in days instead of months, and keep characters, style and brand consistent from frame to frame.</p>
            <div className="specs"><div><b>Days</b><span>not months, to first cut</span></div><div><b>Style-lock</b><span>consistent characters</span></div><div><b>4K</b><span>upscaled masters</span></div></div>
            <div className="tabs" data-tabs="">
              <div className="tabs__nav" role="tablist">
                <button role="tab" className="is-active" aria-selected="true">What you get</button>
                <button role="tab" aria-selected="false">Where it&apos;s used</button>
                <button role="tab" aria-selected="false">Tools &amp; tech</button>
                <span className="tabs__ink"></span>
              </div>
              <div className="tabs__panels">
                <ul className="tabs__panel service__list is-active" role="tabpanel"><li>AI storyboards &amp; animatics</li><li>Generated shots with locked style &amp; characters</li><li>AI + live action / CG composites</li><li>Voice, music &amp; multi-language versions</li></ul>
                <ul className="tabs__panel service__list" role="tabpanel"><li>Ad films &amp; social campaigns</li><li>Pitch films &amp; previz</li><li>Music videos</li><li>Museum &amp; brand narratives</li></ul>
                <div className="tabs__panel tags" role="tabpanel"><span>ComfyUI</span><span>Custom LoRA training</span><span>Video diffusion models</span><span>AI upscaling</span><span>Nuke finishing</span><span>Human edit &amp; grade</span></div>
              </div>
            </div>
            <div className="service__cta">
              <Link href="/contact?service=Gen%20AI%20Film" className="btn btn--solid magnetic" data-cursor="hover" data-service="Gen AI Film">Pitch a Gen AI film <span aria-hidden="true">→</span></Link>
              <Link href="/work?filter=labs" className="link-arrow" data-cursor="hover" data-filter-link="labs">Related work <span aria-hidden="true">↗</span></Link>
            </div>
          </div>
          <div className="stage">
            <div className="view" data-scene="genai"></div>
            <div className="hud">
              <span className="hud__tl">05 / GEN_REEL.diffusion</span>
              <span className="hud__tr"><i className="rec"></i> GENERATING</span>
              <span className="hud__bl prompt"><span className="prompt__caret">&gt;</span> <span id="prompt"></span><i className="prompt__cursor"></i></span>
              <span className="hud__br">seed · random</span>
            </div>
            <div className="modes" role="group" aria-label="Style"><span className="modes__label">Style</span><button className="is-active" data-mode="cinematic">Cinematic</button><button data-mode="anime">Anime</button><button data-mode="noir">Noir</button><button data-mode="neon">Neon</button></div>
          </div>
        </article>

        {/* 06 Architecture */}
        <article className="service service--flip" id="architecture">
          <div className="service__text">
            <span className="service__num">06</span>
            <h3 className="service__title">Interactive<br />Architecture Viz</h3>
            <p className="service__kicker">Walk the building before it exists.</p>
            <p className="service__desc">Real-time, explorable 3D for real estate and urban projects: walkthroughs, unit configurators, day/night studies and touch tables for sales galleries. Buyers can explore the project in 3D instead of reading a brochure.</p>
            <div className="specs"><div><b>Real-time</b><span>Unreal &amp; WebGL</span></div><div><b>Touch</b><span>sales-gallery tables</span></div><div><b>VR</b><span>walk-in ready</span></div></div>
            <div className="tabs" data-tabs="">
              <div className="tabs__nav" role="tablist">
                <button role="tab" className="is-active" aria-selected="true">What you get</button>
                <button role="tab" aria-selected="false">Where it&apos;s used</button>
                <button role="tab" aria-selected="false">Tools &amp; tech</button>
                <span className="tabs__ink"></span>
              </div>
              <div className="tabs__panels">
                <ul className="tabs__panel service__list is-active" role="tabpanel"><li>Real-time walkthrough app for PC or web</li><li>Interactive masterplan with live unit availability</li><li>3D renders &amp; flythrough films</li><li>Touch tables &amp; VR for sales galleries</li></ul>
                <ul className="tabs__panel service__list" role="tabpanel"><li>Residential launches</li><li>Commercial &amp; township projects</li><li>Government infrastructure</li><li>Hospitality &amp; interiors</li></ul>
                <div className="tabs__panel tags" role="tabpanel"><span>Unreal Engine</span><span>WebGL / Three.js</span><span>Twinmotion</span><span>Touch screens</span><span>VR headsets</span><span>BIM / CAD import</span></div>
              </div>
            </div>
            <div className="service__cta">
              <Link href="/contact?service=Interactive%20Architecture%20Viz" className="btn btn--solid magnetic" data-cursor="hover" data-service="Interactive Architecture Viz">Visualise your project <span aria-hidden="true">→</span></Link>
              <Link href="/work?filter=interactive" className="link-arrow" data-cursor="hover" data-filter-link="interactive">Related work <span aria-hidden="true">↗</span></Link>
            </div>
          </div>
          <div className="stage stage--interactive">
            <div className="view" data-scene="arch"></div>
            <div className="hud">
              <span className="hud__tl">06 / TOWER_A.realtime</span>
              <span className="hud__tr"><i className="rec"></i> INTERACTIVE</span>
              <span className="hud__bl hint"><span className="hint-icon"></span>Drag: orbit the site</span>
            </div>
            <div className="modes" role="group" aria-label="Visualization mode"><span className="modes__label">View</span>
              <button className="is-active" data-mode="render">Render</button>
              <button data-mode="blueprint">Blueprint</button>
              <button data-mode="explode">Explode</button>
              <button data-mode="night">Night</button>
              <button data-mode="unreal">Unreal</button>
            </div>
          </div>
        </article>

        {/* 07 Immersive room */}
        <article className="service" id="immersive-room">
          <div className="service__text">
            <span className="service__num">07</span>
            <h3 className="service__title">Interactive<br />Immersive Room</h3>
            <p className="service__kicker">360° rooms that respond to you.</p>
            <p className="service__desc">Floor-to-ceiling projection rooms with motion tracking. Walls ripple, react and change as visitors move through them. Built for museums, experience centres, launches and kids&apos; zones.</p>
            <div className="specs"><div><b>360°</b><span>wall-to-floor coverage</span></div><div><b>Depth</b><span>body tracking</span></div><div><b>Spatial</b><span>surround audio</span></div></div>
            <div className="tabs" data-tabs="">
              <div className="tabs__nav" role="tablist">
                <button role="tab" className="is-active" aria-selected="true">What you get</button>
                <button role="tab" aria-selected="false">Where it&apos;s used</button>
                <button role="tab" aria-selected="false">Tools &amp; tech</button>
                <span className="tabs__ink"></span>
              </div>
              <div className="tabs__panels">
                <ul className="tabs__panel service__list is-active" role="tabpanel"><li>Room design, projector &amp; sensor layout</li><li>Generative and reactive show content</li><li>Visitor tracking with depth / LIDAR sensors</li><li>Show control, audio &amp; maintenance</li></ul>
                <ul className="tabs__panel service__list" role="tabpanel"><li>Museums &amp; experience centres</li><li>Brand pop-ups &amp; launches</li><li>Kids zones &amp; malls</li><li>Corporate lobbies &amp; galleries</li></ul>
                <div className="tabs__panel tags" role="tabpanel"><span>TouchDesigner</span><span>Unreal / Unity</span><span>Depth cameras</span><span>LIDAR tracking</span><span>Multi-projector blending</span><span>Spatial audio</span></div>
              </div>
            </div>
            <div className="service__cta">
              <Link href="/contact?service=Interactive%20Immersive%20Room" className="btn btn--solid magnetic" data-cursor="hover" data-service="Interactive Immersive Room">Design an immersive room <span aria-hidden="true">→</span></Link>
              <Link href="/work?filter=interactive" className="link-arrow" data-cursor="hover" data-filter-link="interactive">Related work <span aria-hidden="true">↗</span></Link>
            </div>
          </div>
          <div className="stage">
            <div className="view" data-scene="room"></div>
            <div className="hud">
              <span className="hud__tl">07 / ROOM_360.cutaway</span>
              <span className="hud__tr"><i className="rec"></i> TRACKING</span>
              <span className="hud__bl hint"><span className="hint-icon"></span>Hover the walls: they ripple</span>
              <span className="hud__br">3 projectors · 4 surfaces</span>
            </div>
            <div className="modes" role="group" aria-label="Theme" data-cycle="7"><span className="modes__label">Theme</span><button className="is-active" data-mode="bloom">Bloom</button><button data-mode="forest">Forest</button><button data-mode="aurora">Aurora</button><button data-mode="ocean">Ocean</button><button data-mode="galaxy">Galaxy</button><button data-mode="grid">Grid</button></div>
          </div>
        </article>

    </>
  );
}
