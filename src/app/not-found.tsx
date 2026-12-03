import Link from "next/link";

export default function NotFound() {
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: "2rem", textAlign: "center" }}>
      <div>
        <p className="micro">Error 404 · Off the map</p>
        <h1 style={{ fontSize: "clamp(2.5rem, 7vw, 6rem)", letterSpacing: "-0.04em", margin: "1rem 0 2rem" }}>
          This street isn&apos;t built yet.
        </h1>
        <Link href="/" className="label accent">
          ← Return to the city gate
        </Link>
      </div>
    </main>
  );
}
