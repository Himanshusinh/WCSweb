import Link from 'next/link';

// Project form (opens the visitor's mail app) and contact details.
export default function Contact() {
  return (
    <>
      <section className="contact page-first" id="contact">
        <div className="contact__head">
          <p className="crumb"><Link href="/">Home</Link><span aria-hidden="true">/</span>Contact</p>
            <p className="eyebrow">Start a project</p>
          <h1 className="contact__title" data-split="">Let&apos;s make<br />something <em>impossible.</em></h1>
        </div>
        <div className="contact__grid">
          <form className="form" id="contactForm">
            <div className="form__row">
              <label><span>Name*</span><input name="name" required autoComplete="name" /></label>
              <label><span>Email*</span><input name="email" type="email" required autoComplete="email" /></label>
            </div>
            <div className="form__row">
              <label><span>Phone</span><input name="phone" type="tel" autoComplete="tel" /></label>
              <label><span>Interested in</span>
                <select name="service">
                  <option>Projection Mapping</option>
                  <option>VFX</option>
                  <option>Virtual Reality</option>
                  <option>3D Animation</option>
                  <option>Gen AI Film</option>
                  <option>Interactive Architecture Viz</option>
                  <option>Interactive Immersive Room</option>
                  <option>Hardware Rental</option>
                </select>
              </label>
            </div>
            <label><span>Tell us about it*</span><textarea name="message" rows={4} required></textarea></label>
            <button className="btn btn--solid btn--wide" type="submit" data-cursor="hover">Send brief <span aria-hidden="true">→</span></button>
          </form>
          <div className="contact__info">
            <div>
              <h5>Write</h5>
              <a href="mailto:info@wildchildstudios.com" className="big-link">info@wildchildstudios.com</a>
            </div>
            <div>
              <h5>Call</h5>
              <a href="tel:+919227428262" className="big-link">+91 92274 28262</a>
            </div>
            <div className="offices">
              <div>
                <h5>Head office · India</h5>
                <p>511 Satyamev Eminence, Science City Road, Sola, Ahmedabad 380 060, Gujarat</p>
              </div>
              <div>
                <h5>USA office</h5>
                <p>1437 Jason Ct, Carol Stream, Illinois 60103</p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
