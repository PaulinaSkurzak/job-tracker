import { describe, expect, it } from "vitest";

import { bestStatus, duotoneTables, pinRadius, summary, type MapPoint } from "./job-map";

const point = (...statuses: MapPoint["applications"][number]["status"][]): MapPoint => ({
  location: "Boston, MA",
  latitude: 42.36,
  longitude: -71.06,
  applications: statuses.map((status, i) => ({ id: i, role_title: "Co-op", company_name: "Acme", status })),
});

describe("bestStatus", () => {
  it("shows the most hopeful status in a city", () => {
    expect(bestStatus(point("applied", "interview", "rejected"))).toBe("interview");
    expect(bestStatus(point("rejected", "saved"))).toBe("saved");
    expect(bestStatus(point("withdrawn", "rejected"))).toBe("rejected");
  });
});

describe("pinRadius", () => {
  it("grows with the number of applications, up to a cap", () => {
    expect(pinRadius(1)).toBe(6);
    expect(pinRadius(5)).toBeGreaterThan(pinRadius(2));
    expect(pinRadius(100)).toBe(16);
  });
});

describe("summary", () => {
  it("counts placed applications and mentions the rest", () => {
    expect(summary({ points: [point("applied", "saved")], unplaced: [] })).toBe("2 applications in 1 place");
    expect(
      summary({
        points: [point("applied"), point("saved")],
        unplaced: [{ id: 9, role_title: "Co-op", company_name: "Acme", status: "saved", location: "Remote" }],
      }),
    ).toBe("2 applications in 2 places · 1 not on the map");
  });
});

describe("duotoneTables", () => {
  const at = (table: string, brightness: number) => {
    const values = table.split(" ").map(Number);
    return values[Math.round(brightness * (values.length - 1))];
  };

  it("leaves Grey alone", () => {
    expect(duotoneTables("grey", "light")).toBeNull();
  });

  it("turns the light canvas's water and land into the scheme's colors", () => {
    const [r, g, b] = duotoneTables("ocean", "light", 256)!;
    // Water is 208/255 on the canvas and becomes #b5d6ea; land is 239/255 and becomes #f7f5ef.
    expect([at(r, 208 / 255), at(g, 208 / 255), at(b, 208 / 255)].map((v) => Math.round(v * 255))).toEqual([0xb5, 0xd6, 0xea]);
    expect([at(r, 239 / 255), at(g, 239 / 255), at(b, 239 / 255)].map((v) => Math.round(v * 255))).toEqual([0xf7, 0xf5, 0xef]);
  });

  it("has one value per step for every channel", () => {
    const tables = duotoneTables("sand", "dark", 33)!;
    expect(tables.map((t) => t.split(" ").length)).toEqual([33, 33, 33]);
  });
});

