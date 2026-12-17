// Fences and walls: solid ones block cameras' views below their top, rails and chain link don't
// (pure logic); placing one with E, its 3D model, its kind (privacy, rail, chain link, wall,
// hedge) and height in its panel.
import { test as pure, expect as pureExpect } from "@playwright/test";
import { cameraSees, type CoverageCamera } from "../../src/lib/coverage";
import { fenceBlocker, fenceLine, fenceWalls } from "../../src/lib/fenceLine";
import { visibilityPolygon } from "../../src/lib/planGeom";
import { test, expect, itemsOfType, placeWithKey } from "./fixtures";

// A 4 MP camera with a 90° lens at 9 ft, looking east (+x), a little down.
const cam = (over: Partial<CoverageCamera> = {}): CoverageCamera => ({
  id: "c1", x: 0, y: 0, rotation: 0, hFov: 90, vFov: 55, pitch: -10, heightFt: 9, range: 200,
  camera: { id: "c1", type: "camera", x: 0, y: 0, rotation: 0, label: "C", fov: 90, hFov: 90, range: 200, color: "#fff", resolutionWidth: 2688 } as any,
  ...over
});
// A fence running north-south across the view, `at` ft east of the camera
const fence = (at: number, style: string, heightFt = 6) => ({ id: "f1", x: at, y: 0, rotation: 0, path: [{ x: 0, y: -30 }, { x: 0, y: 30 }], fenceStyle: style, fenceHeight: heightFt });

pure.describe("fences and walls (pure logic)", () => {
  pure("a camera's fan on the map stops at a privacy fence taller than the camera, not at one it looks over", () => {
    // A camera at the middle looking east (0 deg) 100 ft; a 6 ft board fence across its view 30 ft away
    const fence = { id: "f", type: "paving", kind: "fence", x: 30, y: 0, rotation: 0, path: [{ x: 0, y: -40 }, { x: 0, y: 40 }], fenceStyle: "boards", fenceHeight: 6 };
    const reach = (walls: ReturnType<typeof fenceWalls>) => Math.max(...visibilityPolygon({ x: 0, y: 0 }, 100, 60, 0, walls).map(p => Math.hypot(p.x, p.y)));
    pureExpect(reach([])).toBeGreaterThan(99);
    pureExpect(reach(fenceWalls([fence], 4))).toBeLessThan(36);
    // (a camera at 9 ft sees over the 6 ft fence; rail fences never stop it)
    pureExpect(reach(fenceWalls([fence], 9))).toBeGreaterThan(99);
    pureExpect(reach(fenceWalls([{ ...fence, fenceStyle: "rail" }], 4))).toBeGreaterThan(99);
  });

  pure("a fence's line is its path turned and moved into place", () => {
    const line = fenceLine({ x: 10, y: 5, rotation: 90, path: [{ x: 0, y: -4 }, { x: 0, y: 4 }] });
    pureExpect(line[0].x).toBeCloseTo(14, 5);
    pureExpect(line[0].y).toBeCloseTo(5, 5);
    pureExpect(line[1].x).toBeCloseTo(6, 5);
  });

  pure("a privacy fence or a wall blocks a person behind it; rails and chain link are seen through", () => {
    const person = { x: 40, y: 0 };
    pureExpect(cameraSees(cam(), person, []).level).not.toBeNull();
    for (const style of ["boards", "wall", "hedge"]) {
      const r = cameraSees(cam(), person, [fenceBlocker(fence(36, style))!]);
      pureExpect(r.reason).toBe("blocked");
      pureExpect(r.blockedBy).toBe("f1");
    }
    for (const style of ["rail", "chain"]) pureExpect(fenceBlocker(fence(36, style))).toBeNull();
  });

  pure("a camera mounted above a fence sees over it to a spot well beyond it", () => {
    // 6 ft fence just in front of a 9 ft camera: the sight line to the person is above it there
    pureExpect(cameraSees(cam(), { x: 40, y: 0 }, [fenceBlocker(fence(8, "boards"))!]).level).not.toBeNull();
    // A tall wall right in front of it blocks
    pureExpect(cameraSees(cam(), { x: 40, y: 0 }, [fenceBlocker(fence(8, "wall", 10))!]).reason).toBe("blocked");
  });
});

test.describe("fences and walls", () => {
  test("E places a privacy fence drawn in 3D; its panel makes it chain link and sets its height", async ({ page }) => {
    await placeWithKey(page, "e", 0.5, 0.5);
    const [f] = await itemsOfType(page, "paving");
    expect(f.kind).toBe("fence");
    expect(f.fenceStyle).toBe("boards");
    expect(f.fenceHeight).toBe(6);
    // A bendable line, 40 ft long
    expect(f.path).toHaveLength(2);
    const fenceModel = () => page.evaluate(id => {
      let name = "";
      (window as any).__scpThree().scene.traverse((o: any) => { if (!name && o.userData.itemId === id && o.name === "fence") name = o.children[0]?.name ?? ""; });
      return name;
    }, f.id);
    await expect.poll(fenceModel).toBe("fence");
    await page.getByTestId("fence-style").getByRole("button", { name: "Chain link" }).click();
    await expect.poll(async () => (await itemsOfType(page, "paving"))[0].fenceStyle).toBe("chain");
    await expect(page.getByText("Cameras see through it.")).toBeVisible();
    await page.getByLabel("Fence height in feet").fill("8");
    await expect.poll(async () => (await itemsOfType(page, "paving"))[0].fenceHeight).toBe(8);
    await page.getByTestId("fence-style").getByRole("button", { name: "Wall" }).click();
    await expect.poll(fenceModel).toBe("wall");
    await expect(page.getByText("Cameras can't see through it.")).toBeVisible();
    // A hedge: a row of the trees' own bushes, as solid to a camera as a wall
    await page.getByTestId("fence-style").getByRole("button", { name: "Hedge" }).click();
    await expect.poll(fenceModel).toBe("hedge");
    await expect(page.getByText("Cameras can't see through it.")).toBeVisible();
  });
});
