import type { ReactNode } from "react";
import { TERMS_VERSION } from "@/lib/config";
import { day } from "@/lib/format";
export const Legal = ({ title, children }: { title: string; children: ReactNode }) => (
  <main id="main" className="narrow legal"><h1>{title}</h1><p className="soft" style={{ marginTop: ".75rem" }}>Last changed {day(TERMS_VERSION.slice(0, 10))}</p>{children}</main>
);
