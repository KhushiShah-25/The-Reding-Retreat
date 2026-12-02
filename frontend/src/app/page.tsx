import Link from "next/link";
import LandingStartLink from "@/components/LandingStartLink";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpenText,
  Bookmark,
  Feather,
  Layers3,
  Sparkles,
} from "lucide-react";

export default function Home() {
  return (
    <main className="landing-page">
      <section className="landing-hero">
        <div className="landing-hero-inner">
          <div className="landing-copy">
            <div className="landing-eyebrow"><span className="eyebrow-spark">✳</span> A HOME FOR GOOD STORIES</div>
            <h1 className="landing-title">
              <span className="title-line title-line-one">Make a little</span>
              <span className="title-line title-line-two"><em>space for stories.</em><span className="word-art-spark" aria-hidden="true">✳</span></span>
            </h1>
            <p className="landing-description">
              A warm corner of the internet to share what you know, collect what you love, and find words that feel like yours.
            </p>
            <div className="landing-actions">
              <Link href="/blogs" className="landing-button">Explore the stories <ArrowUpRight size={17} /></Link>
              <LandingStartLink />
            </div>
            <div className="landing-proof">
              <div className="proof-dots" aria-hidden="true"><span>R</span><span>M</span><span>A</span></div>
              <span>Made for the curious, the thoughtful, and the almost-ready.</span>
            </div>
          </div>

          <div className="hero-art" aria-label="A preview of a story in The Reading Retreat">
            <span className="hero-spark hero-spark-one" aria-hidden="true">✳</span>
            <span className="hero-spark hero-spark-two" aria-hidden="true">✦</span>
            <article className="hero-paper">
              <div className="paper-topline">
                <span className="paper-author"><span className="paper-avatar">E</span> Emma’s journal</span>
                <span>4 min read</span>
              </div>
              <div className="paper-cover">
                <span className="cover-sun" aria-hidden="true" />
                <span className="cover-caption">a slower kind of sunday</span>
              </div>
              <span className="paper-category">Small rituals</span>
              <h2 className="paper-title">The art of doing one thing at a time</h2>
              <p className="paper-excerpt">On quiet mornings, open windows, and letting the day arrive at its own pace.</p>
              <div className="paper-footer"><span>October 18</span><span>♡ &nbsp; 28</span></div>
            </article>
            <div className="floating-note"><span>little note</span><br />Stay curious<br />out there ✿</div>
          </div>
        </div>
        <div className="landing-scroll"><span>01 &nbsp;—&nbsp; THE OPENING CHAPTER</span><span>SCROLL TO WANDER &nbsp; ↓</span></div>
      </section>

      <div className="story-marquee" aria-hidden="true">
        <div className="marquee-track">
          {[0, 1].map((copy) => (
            <div className="marquee-copy" key={copy}>
              <span>Read widely</span><i>✳</i><span>Think slowly</span><i>✳</i><span>Write honestly</span><i>✳</i><span>Stay curious</span><i>✳</i><span>Keep the good ones close</span><i>✳</i>
            </div>
          ))}
        </div>
      </div>

      <section className="landing-section" id="about">
        <div className="landing-section-heading">
          <div>
            <span className="section-eyebrow"><Sparkles size={14} /> YOUR SPACE TO MAKE</span>
            <h2>Somewhere between a notebook and a deep breath.</h2>
          </div>
          <p>Bring your own voice. Follow a passing thought. Find a fresh perspective. The best stories start when you feel at home.</p>
        </div>

        <div className="feature-grid">
          <article className="feature-card">
            <span className="feature-number">01 / READ</span>
            <span className="feature-icon"><BookOpenText size={22} /></span>
            <h3>Find your next rabbit hole.</h3>
            <p>Browse ideas, essays, and small discoveries from people who see the world a little differently.</p>
          </article>
          <article className="feature-card">
            <span className="feature-number">02 / CREATE</span>
            <span className="feature-icon"><Feather size={22} /></span>
            <h3>Make the page your own.</h3>
            <p>Turn the thought you keep coming back to into a story with a home of its own.</p>
          </article>
          <article className="feature-card">
            <span className="feature-number">03 / KEEP</span>
            <span className="feature-icon"><Bookmark size={22} /></span>
            <h3>Keep the good ones close.</h3>
            <p>Save a story for later, leave a kind note, and build a reading list that feels like you.</p>
          </article>
        </div>
      </section>

      <section className="shelf-section" aria-labelledby="shelf-heading">
        <div className="shelf-heading">
          <div>
            <span className="section-eyebrow"><BookOpenText size={14} /> A FEW PAGES TO LINGER OVER</span>
            <h2 id="shelf-heading">Little windows into a wider world.</h2>
          </div>
          <p>Short notes for a quiet pause: a small ritual, a fresh perspective, and a reminder to stay curious.</p>
        </div>
        <div className="shelf-grid">
          <article className="shelf-card">
            <div className="shelf-art shelf-art-morning"><span>FIELD NOTE 01</span><span className="shelf-art-sun" /></div>
            <div className="shelf-meta"><span>SMALL RITUALS</span><span>3 MIN READ</span></div>
            <h3>Let the morning belong to you first.</h3>
            <p>Before the day gets loud, leave a little room for the window light, a warm drink, and one thought of your own.</p>
          </article>
          <article className="shelf-card">
            <div className="shelf-art shelf-art-notes"><span>FIELD NOTE 02</span><span className="shelf-art-lines" /></div>
            <div className="shelf-meta"><span>CREATIVE LIFE</span><span>4 MIN READ</span></div>
            <h3>Keep a notebook for almost-forgotten things.</h3>
            <p>The phrase you overheard. A color from the walk home. Tiny details have a way of becoming the start of something.</p>
          </article>
          <article className="shelf-card">
            <div className="shelf-art shelf-art-wander"><span>FIELD NOTE 03</span><span className="shelf-art-moon">✳</span></div>
            <div className="shelf-meta"><span>WANDERING THOUGHTS</span><span>2 MIN READ</span></div>
            <h3>Follow the question that keeps returning.</h3>
            <p>Curiosity rarely arrives with a map. Give it a little time, and it may lead you somewhere worth writing down.</p>
          </article>
        </div>
      </section>

      <section className="prompt-section" aria-labelledby="prompt-heading">
        <div className="prompt-section-heading">
          <span className="section-eyebrow"><Sparkles size={14} /> WHEN THE PAGE IS BLANK</span>
          <h2 id="prompt-heading">A small spark is enough to begin.</h2>
          <p>Skip the perfect opening. Start with the detail, question, or little moment that stayed with you.</p>
        </div>
        <div className="prompt-grid">
          <article className="prompt-card">
            <span className="prompt-index">01 / NOTICE</span>
            <h3>What tiny thing made today better?</h3>
            <p>A song on the walk home. The first sip of tea. A message at just the right time.</p>
          </article>
          <article className="prompt-card">
            <span className="prompt-index">02 / REMEMBER</span>
            <h3>What did you learn the long way?</h3>
            <p>Share the advice you understand now, the habit you had to unlearn, or the mistake that helped.</p>
          </article>
          <article className="prompt-card">
            <span className="prompt-index">03 / WANDER</span>
            <h3>Where does your mind go to rest?</h3>
            <p>Take us to a place, real or imagined, that always gives you a little room to breathe.</p>
          </article>
        </div>
        <div className="prompt-cta">
          <span>Your voice is the whole point.</span>
          <LandingStartLink />
        </div>
      </section>

      <section className="landing-closing">
        <div className="closing-card">
          <div className="closing-copy">
            <span className="section-eyebrow"><Layers3 size={14} /> THERE’S ROOM ON THE PAGE</span>
            <h2>Your story doesn’t need to be loud to matter.</h2>
          </div>
          <Link href="/blogs" className="landing-button">Come on in <ArrowRight size={17} /></Link>
        </div>
      </section>

      <footer className="site-footer">
        <span>© {new Date().getFullYear()} The Reading Retreat · Made for the love of a good story.</span>
        <div className="footer-links"><Link href="/blogs">Reading room</Link><Link href="/login">Sign in</Link><Link href="/admin">Admin</Link></div>
      </footer>
    </main>
  );
}
