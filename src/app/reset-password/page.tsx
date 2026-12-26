import type { Metadata } from "next";
import Link from "next/link";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Choose a new password", referrer: "no-referrer" };
export default async function Reset({ searchParams }: PageProps<"/reset-password">) {
  const { token } = await searchParams;
  return <main id="main" className="wrap stack" style={{ maxWidth: "28rem" }}><h1>Choose a new password</h1>
    {typeof token === "string" ? <ResetForm token={token} /> : <p className="note bad">This link has expired or was already used. <Link href="/login">Ask for a new one</Link>.</p>}</main>;
}
