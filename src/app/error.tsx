'use client';

export default function SiteError({ reset }: { reset: () => void }) {
  return <main>
    <h1>Rivington Marx Interiors</h1>
    <p>We could not load this page. Please try again in a moment.</p>
    <button onClick={reset}>Try again</button>
  </main>;
}
