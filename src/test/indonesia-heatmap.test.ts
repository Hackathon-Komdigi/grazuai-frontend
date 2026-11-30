import { describe, expect, it } from "vitest";
import mapData from "@/data/indonesia-provinces.json";
import { provinces } from "@/lib/adoption";
import { heatLegend, heatLevel } from "@/components/grazu/indonesia-heatmap";

describe("Indonesia geospatial heat map", () => {
  it("has a map shape for every one of the 38 provinces in the data", () => {
    const names = new Set(mapData.provinces.map((p) => p.name));
    expect(names.size).toBe(38);
    expect(provinces.filter((p) => !names.has(p))).toEqual([]);
  });

  it("gives provinces without use cases no heat and the busiest the highest heat", () => {
    expect(heatLevel(0, 4)).toBe(0);
    expect(heatLevel(4, 4)).toBe(5);
    expect(heatLevel(1, 10)).toBe(1);
  });

  it("legend ranges cover every count from 1 to the maximum exactly once", () => {
    for (const max of [1, 3, 7, 12]) {
      const covered = heatLegend(max).flatMap((l) =>
        Array.from({ length: l.to - l.from + 1 }, (_, i) => l.from + i),
      );
      expect(covered).toEqual(Array.from({ length: max }, (_, i) => i + 1));
      for (const l of heatLegend(max)) expect(heatLevel(l.from, max)).toBe(l.level);
    }
  });
});
