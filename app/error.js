'use client';

// If a screen fails, keep the menu and offer a retry instead of a blank error page.
export default function Error({ reset }) {
  return (
    <main className="wrap">
      <div className="concepts-empty">
        <h2>משהו השתבש במסך הזה</h2>
        <div className="img-actions">
          <button type="button" className="chip primary" onClick={() => reset()}>נסה שוב</button>
          <button type="button" className="chip" onClick={() => window.location.reload()}>רענן</button>
        </div>
      </div>
    </main>
  );
}
