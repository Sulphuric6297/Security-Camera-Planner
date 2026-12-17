import { test as pure, expect as pureExpect } from "@playwright/test";
import { mountAdvice, type MountInput } from "../../src/lib/mountAdvice";
import { test, expect, drag, handleCenter, importSite, itemBox, itemsOfType, placeWithKey, screenOf, withOsm } from "./fixtures";

// A 90° camera 9 ft up, tilted 20° down, looking east (compass 90°)
const mount = (over: Partial<MountInput> = {}): MountInput => ({ heightFt: 9, pitch: -20, hFov: 90, rotation: 0, faceSpots: [], sun: null, ...over });

pure.describe("mounting advice (pure logic)", () => {
  pure("nothing to say about a usual wall camera", () => {
    pureExpect(mountAdvice(mount({ faceSpots: [{ label: "Door 1", distanceFt: 15 }] }))).toEqual([]);
  });
  pure("a face spot seen from too steep above: tops of heads, and how low to mount it", () => {
    const [a] = mountAdvice(mount({ heightFt: 14, faceSpots: [{ label: "Door 1", distanceFt: 6 }] }));
    pureExpect(a.text).toMatch(/^Door 1: seen from \d+° above, mostly the tops of heads/);
    // 6 ft away, 30° from above: a head 5.5 ft up + tan 30° × 6 ≈ 9 ft
    pureExpect(a.fix?.heightFt).toBe(8);
  });
  pure("too high for faces even when not steep; a doorbell off its height; tilted to the ground", () => {
    pureExpect(mountAdvice(mount({ heightFt: 16, faceSpots: [{ label: "Gate", distanceFt: 40 }] }))[0].fix?.heightFt).toBe(9);
    pureExpect(mountAdvice(mount({ mountPreset: "doorbell", heightFt: 8 }))[0].fix?.heightFt).toBe(4);
    pureExpect(mountAdvice(mount({ mountPreset: "doorbell", heightFt: 4 }))).toEqual([]);
    pureExpect(mountAdvice(mount({ pitch: -60 }))[0].fix?.pitch).toBe(-25);
  });
  pure("facing a low sun warns of glare; a high sun or one behind it doesn't", () => {
    pureExpect(mountAdvice(mount({ sun: { azimuth: 95, altitude: 10 } }))[0].text).toMatch(/low sun/);
    pureExpect(mountAdvice(mount({ sun: { azimuth: 95, altitude: 50 } }))).toEqual([]);
    pureExpect(mountAdvice(mount({ sun: { azimuth: 270, altitude: 10 } }))).toEqual([]);
  });
});

test.describe("cameras", () => {
  test("a camera placed by a street light goes up on the pole; the pole's panel puts one there too", async ({ page }) => {
    // A street light (as the import brings one) in the middle of the plan
    const at = await page.evaluate(() => {
      const s = (window as any).__scpProject();
      const x = s.canvasSize.width / 2, y = s.canvasSize.height / 2;
      s.setField("items", [...s.items, { id: "lamp", type: "pole", kind: "light", label: "Street light", x, y, rotation: 0, height: 18 }]);
      return { x, y };
    });
    const p = await screenOf(page, at.x, at.y);
    await page.keyboard.press("c");
    await page.mouse.click(p.x + 3, p.y + 2);
    await expect.poll(async () => (await itemsOfType(page, "camera")).length).toBe(1);
    const [cam] = await itemsOfType(page, "camera");
    expect([cam.x, cam.y, cam.height, cam.mount?.type]).toEqual([at.x, at.y, 14, "free"]);
    // From the pole's panel
    await page.evaluate(() => (window as any).__scpSelect("lamp"));
    await page.getByTestId("pole-camera").click();
    await expect.poll(async () => (await itemsOfType(page, "camera")).length).toBe(2);
    expect((await itemsOfType(page, "camera")).every(c => c.x === at.x && c.y === at.y)).toBe(true);
  });

  test("aim handle points the camera where it is dragged (rotation and tilt)", async ({ page }) => {
    await placeWithKey(page, "c", 0.5, 0.5);
    const [cam] = await itemsOfType(page, "camera");
    const handle = await handleCenter(page, "aim");
    const target = await screenOf(page, cam.x + 40, cam.y); // 40 ft due east
    await drag(page, handle, target, 8);
    const [aimed] = await itemsOfType(page, "camera");
    expect(Math.min(aimed.rotation, 360 - aimed.rotation)).toBeLessThan(3);
    expect(aimed.rotation).not.toBe(cam.rotation);
    // Tilted to look at head height 40 ft away
    expect(aimed.pitch).toBeLessThan(0);
    expect(aimed.pitch).toBeGreaterThan(-15);
    // The dot sits where the camera now looks
    const after = await handleCenter(page, "aim");
    expect(Math.hypot(after.x - target.x, after.y - target.y)).toBeLessThan(12);
  });

  test("hovering the map tells how far from the selected camera and what it sees there", async ({ page }) => {
    await placeWithKey(page, "c", 0.5, 0.5);
    const [cam] = await itemsOfType(page, "camera");
    const p = await screenOf(page, cam.x, cam.y + 30); // 30 ft south
    await page.mouse.move(p.x, p.y);
    const readout = page.getByTestId("camera-readout");
    await expect(readout).toHaveText(/^(29|30|31) ft from Camera 1: /);
    await expect(readout).not.toContainText("px/ft"); // no jargon
  });

  test("field of view and range handles", async ({ page }) => {
    await placeWithKey(page, "c", 0.5, 0.5);
    const [cam] = await itemsOfType(page, "camera");
    const range = await handleCenter(page, "range");
    const c = await screenOf(page, cam.x, cam.y);
    await drag(page, range, { x: c.x + (range.x - c.x) * 0.5, y: c.y + (range.y - c.y) * 0.5 }, 6);
    const [shorter] = await itemsOfType(page, "camera");
    expect(shorter.range).toBeLessThan(cam.range * 0.7);

    const edge = await handleCenter(page, "fov-r");
    // Swing the edge further out: the view widens
    const a = Math.atan2(edge.y - c.y, edge.x - c.x) + 0.35;
    const r = Math.hypot(edge.x - c.x, edge.y - c.y);
    await drag(page, edge, { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r }, 6);
    const [wider] = await itemsOfType(page, "camera");
    expect(wider.hFov).toBeGreaterThan(cam.hFov + 20);
  });

  test("a doorbell camera mounted too high says so, and its fix puts it at 4 ft", async ({ page }) => {
    await placeWithKey(page, "c", 0.5, 0.5);
    await page.getByRole("button", { name: "Doorbell" }).click();
    const [cam] = await itemsOfType(page, "camera");
    await page.evaluate(id => (window as any).__scpProject().setField("items", (prev: any[]) => prev.map(i => (i.id === id ? { ...i, height: 8, mount: { ...(i.mount ?? { type: "free" }), height: 8 } } : i))), cam.id);
    const verdict = page.getByTestId("camera-verdict");
    await expect(verdict).toContainText("A doorbell camera sees faces best about 4 ft up");
    await verdict.getByRole("button", { name: "Set to 4 ft" }).click();
    await expect.poll(async () => (await itemsOfType(page, "camera"))[0].height).toBe(4);
    await expect(verdict).not.toContainText("doorbell camera sees faces best");
  });

  test("dragging a camera next to a wall mounts it there", async ({ page }) => {
    await placeWithKey(page, "b", 0.35, 0.35);
    await page.keyboard.press("Escape");
    await placeWithKey(page, "c", 0.35, 0.7);
    const [b] = await itemsOfType(page, "building");
    const [cam] = await itemsOfType(page, "camera");
    expect(cam.mount.type).toBe("free");
    const box = await itemBox(page, b.id);
    const from = await screenOf(page, cam.x, cam.y, 9);
    await drag(page, from, { x: box.x + box.width / 2, y: box.y + box.height + 4 }, 10);
    const [mounted] = await itemsOfType(page, "camera");
    expect(mounted.mount.type).toBe("building");
    expect(mounted.mount.buildingId).toBe(b.id);
    expect(Math.round(mounted.rotation)).toBe(90); // facing out of the south wall
  });

  test("presets update lens, mount and the coverage distances", async ({ page }) => {
    await placeWithKey(page, "c", 0.5, 0.5);
    await page.getByRole("button", { name: /^Eave/ }).click();
    await page.getByRole("button", { name: /^12mm/ }).click();
    await page.getByRole("button", { name: /^4K/ }).click();
    const [cam] = await itemsOfType(page, "camera");
    expect(cam.hFov).toBe(28);
    expect(cam.mount.height).toBe(11);
    expect(cam.resolutionWidth).toBe(3840);
    // 4K + 12 mm identifies faces well beyond 50 ft
    const identify = page.locator("text=Identify").locator("xpath=..").getByText(/up to \d+ ft/);
    const ft = Number((await identify.textContent())!.match(/(\d+)/)![1]);
    expect(ft).toBeGreaterThan(50);
    await expect(page.getByText(/Blind spot:/)).toBeVisible();
  });

  test("changes made in the camera panel can be undone, one step each", async ({ page }) => {
    await placeWithKey(page, "c", 0.5, 0.5);
    const [before] = await itemsOfType(page, "camera");
    await page.getByRole("button", { name: /^12mm/ }).click();
    await page.waitForTimeout(700);
    await page.getByRole("button", { name: /^4K/ }).click();
    await page.waitForTimeout(700);
    const [changed] = await itemsOfType(page, "camera");
    expect(changed.hFov).toBe(28);
    expect(changed.resolutionWidth).toBe(3840);
    await page.keyboard.press("Control+z");
    const [undone1] = await itemsOfType(page, "camera");
    expect(undone1.resolutionWidth).toBe(before.resolutionWidth);
    expect(undone1.hFov).toBe(28); // only the last change
    await page.keyboard.press("Control+z");
    const [undone2] = await itemsOfType(page, "camera");
    expect(undone2.hFov).toBe(before.hFov);
  });

  test("a new camera starts with the setup of the last one", async ({ page }) => {
    await placeWithKey(page, "c", 0.4, 0.5);
    await page.getByRole("button", { name: /^12mm/ }).click();
    await page.getByRole("button", { name: /^4K/ }).click();
    await placeWithKey(page, "c", 0.6, 0.5);
    const [, second] = await itemsOfType(page, "camera");
    expect(second.hFov).toBe(28);
    expect(second.resolutionWidth).toBe(3840);
    expect(second.label).toBe("Camera 2");
  });

  test("copy one camera's settings and paste them onto another", async ({ page }) => {
    await placeWithKey(page, "c", 0.4, 0.5);
    await page.getByRole("button", { name: /^12mm/ }).click();
    await placeWithKey(page, "c", 0.6, 0.5);
    await page.getByRole("button", { name: /^2.8mm/ }).click();
    const [first, second] = await itemsOfType(page, "camera");
    expect(second.hFov).not.toBe(28);
    await page.evaluate(id => (window as any).__scpSelect(id), first.id);
    await page.getByRole("button", { name: "Copy settings" }).click();
    await page.evaluate(id => (window as any).__scpSelect(id), second.id);
    await page.getByRole("button", { name: "Paste settings" }).click();
    const [, pasted] = await itemsOfType(page, "camera");
    expect(pasted.hFov).toBe(28);
    // Undo takes the paste back
    await page.keyboard.press("Control+z");
    expect((await itemsOfType(page, "camera"))[1].hFov).toBe(second.hFov);
  });

  test("duplicating a camera on a wall puts the copy further along the same wall", async ({ page }) => {
    await placeWithKey(page, "b", 0.5, 0.5);
    const [b] = await itemsOfType(page, "building");
    const box = await itemBox(page, b.id);
    await page.keyboard.press("c");
    await page.mouse.click(box.x + box.width / 2, box.y + box.height + 2);
    await page.keyboard.press("Control+d");
    const [cam, copy] = await itemsOfType(page, "camera");
    expect(copy.mount.type).toBe("building");
    expect(copy.mount.buildingId).toBe(b.id);
    expect(copy.mount.edgeIndex).toBe(cam.mount.edgeIndex);
    expect(Math.abs(copy.mount.edgeT - cam.mount.edgeT)).toBeGreaterThan(0.05);
    expect(copy.label).toBe("Camera 2");
  });

  test("height slider works for free-standing cameras", async ({ page }) => {
    await placeWithKey(page, "c", 0.5, 0.5);
    await page.getByRole("button", { name: /^Pole/ }).click();
    const [cam] = await itemsOfType(page, "camera");
    expect(cam.mount.type).toBe("free");
    expect(cam.mount.height).toBe(15);
    await expect(page.getByText("15 ft high")).toBeVisible();
  });

  test("camera placed next to a wall mounts at a face-friendly 9 ft, facing out", async ({ page }) => {
    await placeWithKey(page, "b", 0.5, 0.5);
    const [b] = await itemsOfType(page, "building");
    const box = await itemBox(page, b.id);
    await page.keyboard.press("c");
    await page.mouse.click(box.x + box.width / 2, box.y + box.height + 2); // just below the south wall
    const [cam] = await itemsOfType(page, "camera");
    expect(cam.mount.type).toBe("building");
    expect(cam.mount.buildingId).toBe(b.id);
    expect(cam.mount.height).toBe(9); // not at the roofline (13 ft): faces need a low camera
    expect(Math.round(cam.rotation)).toBe(90); // facing south (down the plan)
  });

  test("camera far from buildings stays free-standing where clicked", async ({ page }) => {
    await placeWithKey(page, "b", 0.3, 0.3);
    await placeWithKey(page, "c", 0.7, 0.7);
    const [cam] = await itemsOfType(page, "camera");
    expect(cam.mount.type).toBe("free");
  });

  test("rotating a building rotates its mounted cameras", async ({ page }) => {
    await placeWithKey(page, "b", 0.5, 0.5);
    const [b] = await itemsOfType(page, "building");
    const box = await itemBox(page, b.id);
    await page.keyboard.press("c");
    await page.mouse.click(box.x + box.width / 2, box.y + box.height + 2);
    const [cam] = await itemsOfType(page, "camera");
    // select the building and turn it 90° with the rotation slider
    await page.evaluate(id => (window as any).__scpSelect(id), b.id);
    // Rotation is an advanced building setting (the action bar rotates in 15° steps)
    await page.getByRole("button", { name: /More options/ }).click();
    const slider = page.locator('label:has-text("Rotation") + input[type=range]').first();
    await slider.fill("90");
    const [after] = await itemsOfType(page, "camera");
    expect(Math.round((after.rotation - cam.rotation + 360) % 360)).toBe(90);
  });
});

test("a camera off to the side of the front door says it sees faces side-on; one in front doesn't", async ({ page }) => {
  await withOsm(page);
  await importSite(page);
  const door = (await itemsOfType(page, "target")).find((t: any) => t.label === "Front door")!;
  const house = (await itemsOfType(page, "building")).find((b: any) => b.mine)!;
  // The way the door faces: out from the house's middle through the spot
  const ox = door.x - house.x, oy = door.y - house.y, len = Math.hypot(ox, oy), ux = ox / len, uy = oy / len;
  const place = async (id: string, x: number, y: number) => {
    const rot = (Math.atan2(door.y - y, door.x - x) * 180) / Math.PI;
    await page.evaluate(c => (window as any).__scpProject().setField("items", (prev: any[]) => [...prev.filter((i: any) => i.type !== "camera"), { id: c.id, type: "camera", x: c.x, y: c.y, rotation: c.rot, label: "Door cam", description: "", fov: 60, hFov: 60, range: 120, color: "#3b82f6", pitch: -15, height: 8 }]), { id, x, y, rot });
    await page.evaluate(i => (window as any).__scpSelect(i), id);
  };
  // Along the wall, 14 ft to the side and 2 ft out: side-on
  await place("side", door.x - uy * 14 + ux * 2, door.y + ux * 14 + uy * 2);
  await expect(page.getByTestId("camera-verdict")).toContainText("Sees Front door from the side");
  // 14 ft straight out in front: no such advice
  await place("front", door.x + ux * 14, door.y + uy * 14);
  await expect(page.getByTestId("camera-verdict")).toContainText("Front door");
  await expect(page.getByTestId("camera-verdict")).not.toContainText("from the side");
});
