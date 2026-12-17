// The photographed sky in camera views (from GlideLine): midday's for a high sun, the late
// afternoon's, or the sunset's for a low one (by the height of each photo's own sun), turned so the
// photo's sun is where the plan's sun is. Its color just over the horizon is the distance haze, so
// the land far off melts into it. Photos: public/sky (CC0, Poly Haven; see public/ground/SOURCES.md).
import * as THREE from "three";

type SkyInfo = { sunU: number; sunV: number; average: string; source: string };
const DEG = Math.PI / 180;

export class PhotoSky {
  /** The sky (a sphere drawn at the far limit, around the eye), once its picture has come. */
  mesh: THREE.Mesh | null = null;
  /** Its color just over the horizon (the haze's). */
  horizon: THREE.Color | null = null;
  /** Its average color (the sky's light takes a little of it). */
  average: THREE.Color | null = null;
  name = "";
  private photos: Record<string, SkyInfo> | null = null;
  private asked = false;
  private disposed = false;
  private haze = { value: new THREE.Color("#d6e2ea") };

  constructor(private big: boolean, private onLoaded: () => void) {}

  /** The photo for a sun shining from `dir` (toward the sun, world axes): loaded once, then turned. */
  update(dir: THREE.Vector3) {
    if (typeof document === "undefined") return;
    if (!this.photos) {
      if (this.asked) return;
      this.asked = true;
      void fetch(`${import.meta.env.BASE_URL}sky/skies.json`)
        .then(r => r.json())
        .then(j => { if (this.disposed) return; this.photos = j; this.update(dir); })
        .catch(() => {});
      return;
    }
    const alt = Math.asin(Math.min(1, Math.max(-1, dir.y))) / DEG;
    const name = alt <= 1 ? "" : alt >= 34 ? "midday" : alt >= 12 ? "afternoon" : "sunset";
    const info = name ? this.photos[name] : null;
    const turn = () => {
      // (the photo's sun, as three.js lays out a photo of all round: its angle round from +x; the
      // sky turned by the difference to the plan's)
      if (this.mesh && info) this.mesh.rotation.y = (info.sunU - 0.5) * Math.PI * 2 - Math.atan2(dir.z, dir.x);
    };
    if (!info) { this.name = ""; return; }
    if (this.name === name && this.mesh?.userData.sky === name) { turn(); return; }
    if (this.name === name) return; // (loading)
    this.name = name;
    new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}sky/${name}-${this.big ? "4k" : "2k"}.jpg`, tex => {
      if (this.disposed || this.name !== name) { tex.dispose(); return; }
      tex.colorSpace = THREE.SRGBColorSpace;
      // (its color just over the horizon, all the way round)
      try {
        const img = tex.image as HTMLImageElement, c = document.createElement("canvas");
        c.width = 64; c.height = 2;
        const g = c.getContext("2d", { willReadFrequently: true })!;
        g.drawImage(img, 0, img.height * 0.9, img.width, img.height * 0.08, 0, 0, 64, 2);
        const px = g.getImageData(0, 0, 64, 2).data;
        let r = 0, gg = 0, b = 0;
        for (let i = 0; i < px.length; i += 4) { r += px[i]; gg += px[i + 1]; b += px[i + 2]; }
        const n = px.length / 4;
        this.horizon = new THREE.Color().setRGB(r / n / 255, gg / n / 255, b / n / 255, THREE.SRGBColorSpace);
      } catch { this.horizon = null; }
      this.average = new THREE.Color(info.average);
      // (the picture is the upper half, horizon to overhead; three.js's sphere runs the other way round)
      tex.wrapS = THREE.RepeatWrapping;
      tex.repeat.set(-1, 2);
      tex.offset.set(1, -1);
      tex.anisotropy = 4;
      if (this.horizon) this.haze.value.copy(this.horizon);
      const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false });
      const haze = this.haze;
      mat.onBeforeCompile = shader => {
        shader.uniforms.uHaze = haze;
        // (pinned to the far limit: never cut away by it, whatever its size)
        shader.vertexShader = shader.vertexShader
          .replace("#include <common>", "#include <common>\nvarying vec3 vSkyDir;")
          .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSkyDir = position;")
          .replace("#include <project_vertex>", "#include <project_vertex>\ngl_Position.z = gl_Position.w;");
        // (melting into the haze at the horizon, as the land does; under it, the haze)
        shader.fragmentShader = shader.fragmentShader
          .replace("#include <common>", "#include <common>\nvarying vec3 vSkyDir;\nuniform vec3 uHaze;")
          .replace("#include <map_fragment>", "#include <map_fragment>\ndiffuseColor.rgb = mix( uHaze, diffuseColor.rgb, smoothstep( -0.01, 0.1, normalize( vSkyDir ).y ) );");
      };
      mat.customProgramCacheKey = () => "scp-photo-sky";
      const old = this.mesh;
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), mat);
      mesh.name = "photo-sky";
      mesh.renderOrder = -9;
      mesh.frustumCulled = false;
      mesh.visible = false;
      mesh.raycast = () => {};
      mesh.userData.noPick = true;
      mesh.userData.sky = name;
      this.mesh = mesh;
      turn();
      if (old) { old.removeFromParent(); this.free(old); }
      this.onLoaded();
    }, undefined, () => { if (this.name === name) this.name = ""; });
  }

  /** Whether a photo is up for this sun (none at night, or before it has come). */
  ready() {
    return !!this.mesh && this.mesh.userData.sky === this.name && this.name !== "";
  }

  private free(m: THREE.Mesh) {
    (m.material as THREE.MeshBasicMaterial).map?.dispose();
    (m.material as THREE.Material).dispose();
    m.geometry.dispose();
  }

  dispose() {
    this.disposed = true;
    if (this.mesh) { this.mesh.removeFromParent(); this.free(this.mesh); this.mesh = null; }
  }
}
