const ArrowUpRightIcon = () => (
  <svg
    aria-hidden="true"
    className="paradise-icon"
    viewBox="0 0 20 20"
    fill="none"
    focusable="false"
  >
    <path
      d="M5 15 15 5M6 5h9v9"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const SparkIcon = () => (
  <svg
    aria-hidden="true"
    className="paradise-icon"
    viewBox="0 0 24 24"
    fill="none"
    focusable="false"
  >
    <path
      d="M12 2c.5 5.8 4.2 9.5 10 10-5.8.5-9.5 4.2-10 10-.5-5.8-4.2-9.5-10-10 5.8-.5 9.5-4.2 10-10Z"
      fill="currentColor"
    />
  </svg>
);

const FEATURES = [
  {
    number: "01",
    symbol: "✦",
    title: "Simple par design",
    description:
      "Une interface claire et intuitive qui laisse toute la place à vos idées, sans distraction superflue.",
  },
  {
    number: "02",
    symbol: "⌁",
    title: "Intelligent par nature",
    description:
      "La puissance de Mistral au service d’expériences plus fluides, plus utiles et plus humaines.",
  },
  {
    number: "03",
    symbol: "↗",
    title: "Pensé pour grandir",
    description:
      "Une base moderne et flexible, prête à donner vie à vos prochaines idées et à vos plus belles ambitions.",
  },
] as const;

export const MistralParadiseHome = ({ appName }: { appName: string }) => {
  const words = appName.trim().split(/\s+/u);
  const firstWord = words.shift() ?? appName;
  const remainingWords = words.join(" ");

  return (
    <div className="paradise" id="accueil" lang="fr">
      <div className="paradise__ambient" aria-hidden="true" />
      <header className="paradise-header paradise-shell">
        <a className="paradise-brand" href="#accueil" aria-label={`${appName} — Accueil`}>
          <span className="paradise-brand__logo">
            <img src="/mistral-logo.png" alt="" />
          </span>
          <span>{appName}</span>
        </a>
        <nav className="paradise-nav" aria-label="Navigation principale">
          <a href="#experience">L’expérience</a>
          <a href="#atouts">Les atouts</a>
          <a href="#vision">Notre vision</a>
          <a href="/workflows">Workflows</a>
        </nav>
        <a className="paradise-header__cta" href="#experience">
          Entrer dans le paradis
          <ArrowUpRightIcon />
        </a>
      </header>

      <main>
        <section className="paradise-hero paradise-shell" aria-labelledby="paradise-title">
          <div className="paradise-hero__copy">
            <p className="paradise-eyebrow">
              <span aria-hidden="true" />
              L’intelligence artificielle, version paradis
            </p>
            <h1 className="paradise-hero__title" id="paradise-title">
              <span className="paradise-hero__title-top">{firstWord}</span>{" "}
              {remainingWords !== "" && (
                <span className="paradise-hero__title-accent">{remainingWords}</span>
              )}
            </h1>
            <p className="paradise-hero__lead">
              Bienvenue dans un espace où la technologie rencontre l’émerveillement. Une expérience
              élégante, lumineuse et pensée pour vous.
            </p>
            <div className="paradise-hero__actions">
              <a className="paradise-button paradise-button--primary" href="#experience">
                Commencer l’expérience
                <ArrowUpRightIcon />
              </a>
              <a className="paradise-button paradise-button--secondary" href="#vision">
                Découvrir notre vision
              </a>
            </div>
            <div className="paradise-hero__note">
              <span className="paradise-hero__note-icon" aria-hidden="true">
                <SparkIcon />
              </span>
              <p>
                Une expérience pensée pour <strong>vous surprendre.</strong>
              </p>
            </div>
          </div>

          <div className="paradise-visual">
            <div className="paradise-visual__halo" aria-hidden="true" />
            <div className="paradise-visual__ring" aria-hidden="true">
              <span />
            </div>
            <div
              className="paradise-visual__ring paradise-visual__ring--inner"
              aria-hidden="true"
            />
            <div className="paradise-logo-card">
              <div className="paradise-logo-card__label" aria-hidden="true">
                <span>MI</span>
                <span>STRAL</span>
              </div>
              <img src="/mistral-logo.png" alt="Logo Mistral" />
              <div className="paradise-logo-card__pixels" aria-hidden="true">
                <span />
                <span />
                <span />
                <span />
                <span />
              </div>
            </div>
            <div className="paradise-float paradise-float--top">
              <span className="paradise-float__icon" aria-hidden="true">
                <SparkIcon />
              </span>
              <span>
                <strong>Créatif par nature</strong>
                <small>Des idées sans limites</small>
              </span>
            </div>
            <div className="paradise-float paradise-float--bottom">
              <span className="paradise-float__pulse" aria-hidden="true" />
              <span>
                <strong>Propulsé par Mistral</strong>
                <small>Une technologie d’exception</small>
              </span>
            </div>
          </div>
        </section>

        <section
          className="paradise-experience paradise-shell"
          id="experience"
          aria-labelledby="experience-title"
        >
          <div className="paradise-section-heading">
            <p className="paradise-eyebrow">
              <span aria-hidden="true" />
              L’expérience Paradise
            </p>
            <h2 id="experience-title">
              Tout ce qu’il faut pour se sentir <em>exceptionnel.</em>
            </h2>
          </div>
          <div className="paradise-features" id="atouts">
            {FEATURES.map((feature) => (
              <article className="paradise-feature" key={feature.number}>
                <div className="paradise-feature__top">
                  <span className="paradise-feature__symbol" aria-hidden="true">
                    {feature.symbol}
                  </span>
                  <span className="paradise-feature__number">{feature.number}</span>
                </div>
                <h3>{feature.title}</h3>
                <p>{feature.description}</p>
              </article>
            ))}
          </div>
        </section>

        <section
          className="paradise-vision paradise-shell"
          id="vision"
          aria-labelledby="vision-title"
        >
          <div className="paradise-vision__glow" aria-hidden="true" />
          <p className="paradise-eyebrow">
            <span aria-hidden="true" />
            Notre vision
          </p>
          <h2 id="vision-title">
            La technologie rencontre <em>l’émerveillement.</em>
          </h2>
          <p>
            Mistral Paradise est une invitation à imaginer autrement : plus simplement, plus
            audacieusement, plus lumineux.
          </p>
          <a className="paradise-button paradise-button--secondary" href="#accueil">
            Retour au sommet
            <span aria-hidden="true">↑</span>
          </a>
        </section>
      </main>

      <footer className="paradise-footer paradise-shell">
        <a className="paradise-brand" href="#accueil">
          <span className="paradise-brand__logo">
            <img src="/mistral-logo.png" alt="" />
          </span>
          <span>{appName}</span>
        </a>
        <p>L’avenir n’a jamais été aussi lumineux.</p>
        <span className="paradise-footer__signature">Made with Mistral</span>
      </footer>
    </div>
  );
};
