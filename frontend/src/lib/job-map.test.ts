import { describe, expect, it } from "vitest";

import { bestStatus, pinRadius, summary, type MapPoint } from "./job-map";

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
