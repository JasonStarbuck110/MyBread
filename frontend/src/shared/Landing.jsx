import logo from '../assets/logo.png'
import './landing.css'

const MODULES = [
  'Getting Started with Investing',
  'Understanding the Stock Market',
  'Exploring Investment Options',
  'Investment Research and Strategy',
  'Building and Managing Your Portfolio'
]

const STEPS = [
  {
    title: 'Read a mini-lesson',
    body: 'Short readings on one idea at a time, with a key takeaway and links to trusted sources like the SEC’s Investor.gov.'
  },
  {
    title: 'Check your understanding',
    body: 'Answer a quick question after each reading, then pass a five-question quiz to unlock the next module.'
  },
  {
    title: 'Practice with a portfolio',
    body: 'Buy and sell real stocks with virtual money, using real prices and price history, without risking a dollar.'
  }
]

const STUDENT_FEATURES = [
  'Five modules of mini-lessons and quizzes',
  'XP, levels, daily quests and achievements',
  'A simulated portfolio priced with real stock data',
  'A class leaderboard and teacher assignments'
]

const TEACHER_FEATURES = [
  'Create classes with a join code or QR code',
  'Assign modules, mini-lessons or quizzes with due dates',
  'See lesson progress and quiz scores for every student',
  'Review class portfolios, popular stocks and recent trades'
]

function Check() {
  return (
    <svg className="lp-check" width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="10" />
      <path d="M5.8 10.3l2.7 2.7 5.7-6" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function NavLink({ href, onNavigate, className, children }) {
  return (
    <a
      href={href}
      className={className}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
        e.preventDefault()
        onNavigate(href)
      }}
    >
      {children}
    </a>
  )
}

// Stylised preview of the student experience. Decorative only.
function HeroPreview() {
  return (
    <div className="lp-preview" aria-hidden="true">
      <div className="lp-stage">
      <div className="lp-card lp-card-lesson">
        <p className="lp-card-kicker">Mini-lesson 2.1 · Check your understanding</p>
        <p className="lp-card-question">What does owning a share of stock mean?</p>
        <div className="lp-option">You lent the company money</div>
        <div className="lp-option is-correct">You own a small part of the company</div>
        <div className="lp-option">You are guaranteed a profit</div>
        <p className="lp-feedback"><strong>Correct.</strong> A share is a slice of ownership.</p>
      </div>

      <div className="lp-card lp-card-portfolio">
        <p className="lp-card-kicker">Practice portfolio</p>
        <p className="lp-card-value num">$10,482.16</p>
        <p className="lp-card-gain num">+$482.16 (4.8%)</p>
        <svg className="lp-spark" viewBox="0 0 200 60" preserveAspectRatio="none">
          <path d="M0 48 L22 42 L40 46 L62 34 L84 38 L104 26 L126 30 L148 18 L170 22 L200 8" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
        </svg>
      </div>

      <div className="lp-card lp-card-xp">
        <svg viewBox="0 0 120 122" className="lp-toast">
          <defs>
            <clipPath id="lp-slice"><path d="M24 116c-6 0-9-3-9-9l2-47C7 54 4 45 4 35 4 15 20 6 38 6c10 0 17 4 22 10 5-6 12-10 22-10 18 0 34 9 34 29 0 10-3 19-13 25l2 47c0 6-3 9-9 9Z" /></clipPath>
          </defs>
          <path d="M24 116c-6 0-9-3-9-9l2-47C7 54 4 45 4 35 4 15 20 6 38 6c10 0 17 4 22 10 5-6 12-10 22-10 18 0 34 9 34 29 0 10-3 19-13 25l2 47c0 6-3 9-9 9Z" fill="#fff6f0" />
          <rect x="0" y="50" width="120" height="70" fill="#f2b04a" clipPath="url(#lp-slice)" />
          <path d="M24 116c-6 0-9-3-9-9l2-47C7 54 4 45 4 35 4 15 20 6 38 6c10 0 17 4 22 10 5-6 12-10 22-10 18 0 34 9 34 29 0 10-3 19-13 25l2 47c0 6-3 9-9 9Z" fill="none" stroke="#8a4b2a" strokeWidth="5" strokeLinejoin="round" />
        </svg>
        <div>
          <p className="lp-xp-title">+20 XP</p>
          <p className="lp-xp-sub">Level 3 · 60 of 100</p>
        </div>
      </div>
      </div>
    </div>
  )
}

export default function Landing({ onNavigate }) {
  const year = new Date().getFullYear()

  return (
    <div className="lp">
      <a className="lp-skip" href="#main">Skip to content</a>

      <header className="lp-nav">
        <a className="lp-brand" href="/" aria-label="MyBread home">
          <img src={logo} alt="" width="36" height="36" />
          <span>MyBread</span>
        </a>
        <nav className="lp-nav-links" aria-label="Page sections">
          <a href="#how">How it works</a>
          <a href="#learn">What you’ll learn</a>
          <a href="#teachers">For teachers</a>
        </nav>
        <div className="lp-nav-actions">
          <NavLink href="/login" onNavigate={onNavigate} className="lp-btn lp-btn-quiet">Log in</NavLink>
          <NavLink href="/signup" onNavigate={onNavigate} className="lp-btn lp-btn-primary">Sign up</NavLink>
        </div>
      </header>

      <main id="main">
        <section className="lp-hero">
          <div className="lp-hero-copy">
            <p className="lp-eyebrow">Financial literacy for the classroom</p>
            <h1>Learn how <span className="lp-mark">money works</span> by practicing with it.</h1>
            <p className="lp-lede">
              MyBread pairs short lessons on investing with a simulated stock portfolio,
              so students can test what they read with real market data and virtual money.
            </p>
          </div>
          <HeroPreview />
        </section>

        <section className="lp-section" id="how" aria-labelledby="how-title">
          <p className="lp-eyebrow">How it works</p>
          <h2 id="how-title">Read it, check it, try it.</h2>
          <ol className="lp-steps">
            {STEPS.map((step, i) => (
              <li key={step.title} className="lp-step">
                <span className="lp-step-num num">{i + 1}</span>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="lp-section lp-curriculum" id="learn" aria-labelledby="learn-title">
          <div className="lp-curriculum-intro">
            <p className="lp-eyebrow">What you’ll learn</p>
            <h2 id="learn-title">Five modules, from first stock to full portfolio.</h2>
            <p className="lp-muted">Each module ends with a quiz. Get four of five right to pass and unlock the next one.</p>
          </div>
          <ol className="lp-modules">
            {MODULES.map((title, i) => (
              <li key={title}>
                <span className="lp-module-num num">Module {i + 1}</span>
                <span className="lp-module-title">{title}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="lp-section lp-audiences" id="teachers" aria-label="Who MyBread is for">
          <article className="lp-audience">
            <p className="lp-eyebrow">For students</p>
            <h2>Earn XP while you learn.</h2>
            <ul>
              {STUDENT_FEATURES.map(item => <li key={item}><Check />{item}</li>)}
            </ul>
          </article>
          <article className="lp-audience lp-audience-dark">
            <p className="lp-eyebrow">For teachers</p>
            <h2>Run it with your whole class.</h2>
            <ul>
              {TEACHER_FEATURES.map(item => <li key={item}><Check />{item}</li>)}
            </ul>
            <aside className="lp-teacher-setup" aria-labelledby="teacher-setup-title">
              <h3 id="teacher-setup-title">
                <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
                  <circle cx="10" cy="10" r="10" fill="currentColor" />
                  <path d="M10 5.2v6" stroke="#163f33" strokeWidth="2.2" strokeLinecap="round" />
                  <circle cx="10" cy="14.6" r="1.3" fill="#163f33" />
                </svg>
                Setting up a teacher account
              </h3>
              <ol>
                <li>Sign up and log in for the first time.</li>
                <li>Before doing anything else, open <strong>Account</strong> and choose <strong>Switch to Teacher Account</strong>.</li>
              </ol>
              <p>
                The switch is permanent and only offered during your first login. Opening a lesson or quiz,
                making a trade, claiming a daily quest, joining a class, or logging in a second time locks the
                account as a student.
              </p>
            </aside>
          </article>
        </section>

      </main>

      <footer className="lp-footer">
        <div className="lp-footer-top">
          <span className="lp-brand lp-brand-small"><img src={logo} alt="" width="24" height="24" />MyBread</span>
          <span>© {year} MyBread</span>
        </div>
        <section className="lp-disclaimer" aria-labelledby="disclaimer-title">
          <h2 id="disclaimer-title">Paper trading disclaimer</h2>
          <p>
            All trading on MyBread is simulated (paper trading) and uses virtual money only. No real money is
            deposited, invested or withdrawn, and no real stocks or other securities are bought or sold.
            Virtual cash, portfolio values and rewards have no cash value.
          </p>
          <p>
            Stock prices come from a third-party data provider and may be delayed by several minutes, incomplete
            or inaccurate. Simulated trades do not include fees, taxes or real-world order execution, so
            simulated results do not reflect how real investments would perform.
          </p>
          <p>
            MyBread is for education only. Nothing on MyBread is financial, investment, tax or legal advice, or a
            recommendation to buy or sell any security. All investing involves risk, including the loss of money.
          </p>
        </section>
      </footer>
    </div>
  )
}
