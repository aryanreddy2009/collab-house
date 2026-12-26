"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main id="main" className="narrow stack"><h1>This page did not load</h1><p>The problem is on our side. Try again in a moment.</p><button className="btn" onClick={reset}>Try again</button></main>;
}
