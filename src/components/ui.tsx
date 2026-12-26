import Link from "next/link";
import type { ReactNode } from "react";
import { KINDS, label } from "@/lib/catalogue";
import { compact } from "@/lib/format";
import { tone } from "@/lib/tone";
import type { searchCreators } from "@/lib/search";

/** Uploaded images are already resized WebP files, so the Next.js image service has nothing to add. */
export function Face({ id, name, small }: { id: string | null; name: string; small?: boolean }) {
  const cls = `face${small ? " sm" : ""}`;
  // eslint-disable-next-line @next/next/no-img-element
  if (id) return <img className={cls} src={`/media/${id}`} alt="" loading="lazy" />;
  return <span className={`${cls} ${tone(name)}`} aria-hidden="true">{name.trim().split(/\s+/).slice(0, 2).map((w) => [...w][0]).join("").toUpperCase()}</span>;
}
export const Verified = () => <span className="tag green">Verified</span>;
export const Featured = () => <span className="tag brass">Featured</span>;

export function CreatorCard({ c }: { c: Awaited<ReturnType<typeof searchCreators>>["rows"][number] }) {
  return (
    <li className="card">
      <div className="shot"><Face id={c.avatarId} name={c.displayName} />
        {(c.featured || c.verified) && <span className="tags">{c.featured && <Featured />}{c.verified && <Verified />}</span>}</div>
      <h3><Link href={`/creators/${c.handle}`}>{c.displayName}</Link></h3>
      <p className="small">{label(KINDS, c.kind)} in {c.city}</p>
      <p className="small soft">{c.topFollowers > 0 ? `${compact(c.topFollowers)} followers` : c.headline}</p>
    </li>
  );
}
export function Pager({ total, page, size, params, path }: { total: number; page: number; size: number; params: Record<string, unknown>; path: string }) {
  const last = Math.ceil(total / size);
  if (last <= 1) return null;
  const href = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v && k !== "page") q.set(k, String(v));
    q.set("page", String(p));
    return `${path}?${q}`;
  };
  return (
    <nav className="row section" aria-label="Pages">
      {page > 1 && <Link className="btn plain" href={href(page - 1)}>Previous</Link>}
      <span>Page {page} of {last}</span>
      {page < last && <Link className="btn plain" href={href(page + 1)}>Next</Link>}
    </nav>
  );
}
export const Empty = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="note stack"><h3>{title}</h3><div>{children}</div></div>
);
