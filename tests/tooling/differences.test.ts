import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

interface Row { id: string; state: string; said?: string; when?: string; where?: string; do?: string; why?: string; task?: string; captures?: string[] }
interface View { id: string; screen: string; captures: string[]; rows: Row[] }
const read = (file: string) => JSON.parse(readFileSync(`docs/report/${file}`, "utf8"));
const views: View[] = read("differences.json").views;
const roadmap: { screens: { id: string }[]; tasks: { id: string }[] } = read("roadmap.json");
const rows = views.flatMap((v) => v.rows);

describe("NR-049: the differences from the original", () => {
  it("has one id per view and row, and names screens, tasks and pictures that exist", () => {
    const ids = [...views, ...rows].map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
    const screens = roadmap.screens.map((s) => s.id);
    const tasks = roadmap.tasks.map((t) => t.id);
    expect(views.filter((v) => !screens.includes(v.screen)).map((v) => v.id)).toEqual([]);
    expect(rows.filter((r) => r.task && !tasks.includes(r.task)).map((r) => r.id)).toEqual([]);
    const pictures = [...views, ...rows].flatMap((x) => x.captures ?? []);
    expect(pictures.filter((p) => !existsSync(`docs/report/${p}`))).toEqual([]);
  });

  it("calls a row approved only with what the owner said, when and where", () => {
    expect(rows.filter((r) => !["approved", "not", "progress", "closed"].includes(r.state)).map((r) => r.id)).toEqual([]);
    expect(rows.filter((r) => (r.state === "approved") !== Boolean(r.said && r.when && r.where)).map((r) => r.id)).toEqual([]);
  });

  it("says what to do with every difference not approved, and why one should stay", () => {
    const plans = ["follow", "keep", "confirm", "later"];
    expect(rows.filter((r) => (r.state === "not") !== plans.includes(r.do ?? "")).map((r) => r.id)).toEqual([]);
    expect(rows.filter((r) => r.do === "keep" && !r.why).map((r) => r.id)).toEqual([]);
  });
});
