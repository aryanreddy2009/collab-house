"use client";
import { authClient } from "@/lib/auth-client";
export const SignOut = () => <button className="btn" onClick={async () => { await authClient.signOut(); window.location.assign("/"); }}>Sign out</button>;
