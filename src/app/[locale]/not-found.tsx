import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-5xl flex-col items-center justify-center gap-4 px-5 text-center">
      <p className="font-mono text-sm text-accent">404</p>
      <h1 className="text-2xl font-semibold">Page not found · Halaman tidak ditemukan</h1>
      <Link href="/" className="btn mt-4">
        tulodo.tech
      </Link>
    </main>
  );
}
