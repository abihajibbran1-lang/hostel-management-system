export default function HomePage() {
  return (
    <main className="overview-page">
      <header className="overview-heading">
        <p className="ui-eyebrow">Your hostel workspace</p>
        <h1>Hostel Management System</h1>
        <p>A shared place to organize everyday hostel life.</p>
      </header>
      <section className="overview-guide" aria-labelledby="overview-guide-heading">
        <div className="overview-guide-marker" aria-hidden="true">H</div>
        <div>
          <p className="ui-eyebrow">Getting started</p>
          <h2 id="overview-guide-heading">Choose your next task</h2>
          <p>Use the navigation to open the tools available to your account.</p>
        </div>
      </section>
      <p className="overview-footnote">Daily routines. Shared responsibilities. Everyday coordination.</p>
    </main>
  );
}
