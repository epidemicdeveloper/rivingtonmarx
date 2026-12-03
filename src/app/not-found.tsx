/* eslint-disable @next/next/no-html-link-for-pages -- The studio homepage initializes on a fresh document. */
export default function NotFound() {
  return <main>
    <h1>Page unavailable</h1>
    <p>The page you requested may have moved.</p>
    <a href="/">Return to Rivington Marx Interiors</a>
  </main>;
}
