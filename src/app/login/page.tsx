import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { signInMethods } from "@/lib/env";
import { getViewer } from "@/lib/viewer";
import { LoginPanel } from "./login-panel";

export const metadata: Metadata = { title: "Sign in" };
export default async function Login({ searchParams }: PageProps<"/login">) {
  if (await getViewer()) redirect("/dashboard");
  const q = await searchParams;
  return <main id="main" className="door">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <div className="art"><img src="/rings.webp" alt="" /><p>Where influencers and brands meet.</p></div><div className="in"><div>
    {q.error && <p className="note bad" role="alert" style={{ marginBottom: "1rem" }}>
      {q.error === "state_mismatch" ? "That sign-in was started twice or took too long. Close other sign-in tabs, then click the button once and finish in the same tab."
        : "That sign-in did not finish. Try again, or use another way to sign in."}</p>}
    <LoginPanel methods={signInMethods} startNew={q.new === "1"} /></div></div></main>;
}
