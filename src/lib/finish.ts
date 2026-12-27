import {
  BufferAttribute,
  CanvasTexture,
  Data3DTexture,
  InstancedMesh,
  LinearFilter,
  LinearMipmapLinearFilter,
  Material,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  Object3D,
  RGBAFormat,
  RepeatWrapping,
  Vector3,
} from "three";

/**
 * What his helmet is made of: chips of carbon pressed together, with blue
 * paint poured over them. Every object wears it, so they belong to one person.
 */

/** Chips of carbon. Red is how light one is, green and blue which way it leans. */
function chips() {
  const size = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "rgb(60,128,128)";
  context.fillRect(0, 0, size, size);
  for (let i = 0; i < 2600; i++) {
    const [x, y] = [Math.random() * size, Math.random() * size];
    const long = 34 + Math.random() * 62;
    const wide = 26 + Math.random() * 34;
    const lean = () => Math.round(128 + (Math.random() - 0.5) * 210);
    const colour = `rgb(${Math.round(255 * Math.random() ** 1.8)},${lean()},${lean()})`;
    const turn = Math.PI / 4 + (Math.random() - 0.5) * 1.1;
    // Drawn again over each edge, so the picture repeats without a seam.
    for (const dx of [-size, 0, size])
      for (const dy of [-size, 0, size]) {
        if (Math.abs(x + dx - size / 2) > size / 2 + 80) continue;
        if (Math.abs(y + dy - size / 2) > size / 2 + 80) continue;
        context.setTransform(
          Math.cos(turn),
          Math.sin(turn),
          -Math.sin(turn),
          Math.cos(turn),
          x + dx,
          y + dy,
        );
        context.fillStyle = colour;
        context.fillRect(-long / 2, -wide / 2, long, wide);
      }
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = 4;
  return texture;
}

/** A block of chance, 32 on each side, that repeats. */
function grit() {
  const size = 32;
  const data = Uint8Array.from({ length: size ** 3 * 4 }, () =>
    Math.floor(Math.random() * 256),
  );
  const texture = new Data3DTexture(data, size, size, size);
  texture.format = RGBAFormat;
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.wrapS = texture.wrapT = texture.wrapR = RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

const tools = /* glsl */ `
  varying vec4 vRest;
  varying vec3 vLane;
  uniform sampler2D tChips;
  uniform highp sampler3D tNoise;
  /** Soft noise, prepared once and looked up. */
  vec3 cloud(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    return texture(tNoise, (i + f * f * (3.0 - 2.0 * f) + 0.5) / 32.0).rgb;
  }
  /** Above zero there is paint. It lies on top, and runs down in threads with a round end. */
  float poured(vec4 r, vec3 lane, float level) {
    // Far above or below the edge there is nothing to work out.
    if (r.w < -0.12) return 0.05;
    if (r.w > 0.52) return -0.05;
    float edge = (cloud(r.xyz * vec3(5.0, 1.5, 5.0)).r - 0.5) * 0.12 - r.w;
    float around = atan(lane.x, lane.y) / 6.28318 + 0.5, out2 = length(lane.xy);
    for (int k = 0; k < 2; k++) {
      float count = max(5.0, floor(lane.z * (k == 0 ? 34.0 : 58.0)));
      float at = around * count;
      for (int i = -1; i <= 1; i++) {
        float id = floor(at) + float(i), key = mod(id, count) + float(k) * 61.0;
        vec3 luck = texelFetch(tNoise, ivec3(int(key) & 31, int(key) >> 5, 7), 0).rgb;
        float off = (at - id - 0.5 - (luck.r - 0.5) * 0.5) / count * 6.28318 * out2;
        float run = (k == 0 ? 0.42 : 0.2) * luck.g * luck.g;
        float wide = (k == 0 ? 0.017 : 0.01) * (0.7 + 0.6 * luck.b);
        // Thin on its way, and heavy where it hangs.
        wide *= 0.75 + 0.6 * smoothstep(run - 0.09, run, r.w);
        float thread = wide - length(vec2(off, max(r.w - run, 0.0))) - level * 0.1;
        float m = clamp(0.5 + 0.5 * (thread - edge) / 0.03, 0.0, 1.0);
        edge = mix(edge, thread, m) + 0.03 * m * (1.0 - m);
      }
    }
    return edge;
  }
  vec3 marble(vec3 p) {
    vec3 w = p * 2.1;
    w += 1.5 * cloud(w + 3.1);
    w += 0.7 * cloud(w * 2.1);
    vec3 n = cloud(w * 1.25);
    float f = n.r, line = abs(fract(f * 4.0) - 0.5) * 2.0;
    vec3 c = mix(vec3(0.004, 0.012, 0.06), vec3(0.012, 0.075, 0.46), smoothstep(0.25, 0.8, line));
    c = mix(c, vec3(0.05, 0.2, 0.86), smoothstep(0.55, 0.75, f) * 0.7);
    return mix(c, vec3(0.62, 0.76, 0.98), smoothstep(0.93, 1.0, line) * smoothstep(0.35, 0.6, n.g) * 0.55);
  }
  float swell(float thick) { return 0.022 * sqrt(clamp(thick / 0.03, 0.0, 1.0) + 0.0001); }
  /** Which way the paint leans. Measured at every pixel: the usual shortcut shows as blocks. */
  vec3 lift(vec3 n, vec3 at, float thick, float level) {
    vec3 right = dFdx(vRest.xyz), up = dFdy(vRest.xyz), x = dFdx(at), y = dFdy(at);
    if (thick < -0.002 || thick > 0.032) return n;
    float here = swell(thick);
    float h = swell(poured(vRest + vec4(right, -right.y), vLane + vec3(right.xz, 0.0), level)) - here;
    float v = swell(poured(vRest + vec4(up, -up.y), vLane + vec3(up.xz, 0.0), level)) - here;
    vec3 a = cross(y, n), b = cross(n, x);
    float d = dot(x, a);
    return normalize(abs(d) * n - sign(d) * (h * a + v * b));
  }
`;

/** Carbon, with as much paint on it as each part asks for. */
export function forged() {
  const map = chips();
  const noise = grit();
  const material = new MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0.75,
    roughness: 0.3,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
  });
  material.userData.forged = true;
  material.addEventListener("dispose", () => {
    map.dispose();
    noise.dispose();
  });
  const dress: Material["onBeforeCompile"] = (shader) => {
    shader.uniforms.tChips = { value: map };
    shader.uniforms.tNoise = { value: noise };
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec4 rest;\nattribute vec3 lane;\nvarying vec4 vRest;\nvarying vec3 vLane;",
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vRest = vec4((instanceMatrix * vec4(position, 1.0)).xyz, 1.0);
          vLane = vec3(1.0);
        #else
          vRest = rest;
          vLane = lane;
        #endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${tools}`)
      .replace(
        "#include <color_fragment>",
        `vec3 side = abs(normalize(cross(dFdx(vRest.xyz), dFdy(vRest.xyz))));
        vec2 flat2 = side.x > side.y && side.x > side.z ? vRest.zy : side.y > side.z ? vRest.xz : vRest.xy;
        float level = smoothstep(0.35, 0.75, side.y);
        float thick = poured(vRest, vLane, level);
        float grain = max(length(fwidth(vRest.xyz)), 0.0006) * 1.2;
        float wet = smoothstep(-grain, grain, thick);
        vec2 across = (dFdx(vRest.xy) + dFdx(vRest.zz) * 0.5) * 1.7, along = (dFdy(vRest.xy) + dFdy(vRest.zz) * 0.5) * 1.7;
        // What lies under the paint is not looked up.
        vec3 chip = wet < 1.0 ? textureGrad(tChips, flat2 * 1.7, across, along).rgb : vec3(0.5);
        vec3 bare = mix(vec3(0.011, 0.012, 0.014), vec3(0.05, 0.053, 0.06), chip.r);
        diffuseColor.rgb = bare * (1.0 - 0.6 * exp(-max(-thick, 0.0) * 60.0));
        if (wet > 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, marble(vRest.xyz), wet);`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "float roughnessFactor = mix(max(roughness, 0.3 + 0.25 * chip.r), 0.22, wet);",
      )
      .replace(
        "#include <metalnessmap_fragment>",
        "float metalnessFactor = mix(metalness, 0.15, wet);",
      )
      .replace(
        "#include <normal_fragment_maps>",
        `vec3 smoothNormal = normal;
        vec3 raised = lift(normal, -vViewPosition, thick, level);
        normal = normalize(mix(normal + (vec3(chip.gb, 0.5) - 0.5) * 0.3, raised, wet));`,
      )
      .replace(
        "#include <clearcoat_normal_fragment_maps>",
        "clearcoatNormal = mix(smoothNormal, raised, wet);",
      );
  };
  material.onBeforeCompile = dress;
  // A copy is made of the same stuff.
  material.clone = () => {
    const copy = new MeshPhysicalMaterial().copy(material);
    copy.onBeforeCompile = dress;
    copy.clone = material.clone;
    return copy;
  };
  return material;
}

/** Tells every part where it is on the finished object, so paint falls straight down. */
export function lay(
  root: Object3D,
  middle: Vector3,
  size: number,
  tallest = 1,
) {
  root.updateWorldMatrix(true, true);
  const back = new Matrix4().copy(root.matrixWorld).invert();
  const at = new Vector3();
  root.traverse((part) => {
    if (!(part instanceof Mesh) || part instanceof InstancedMesh) return;
    if (!part.material.userData?.forged) return;
    if (part.geometry.hasAttribute("rest"))
      part.geometry = part.geometry.clone();
    const place = part.geometry.getAttribute("position");
    const rest = new Float32Array(place.count * 4);
    const matrix = new Matrix4().multiplyMatrices(back, part.matrixWorld);
    let top = -Infinity;
    const box = new Vector3();
    for (let i = 0; i < place.count; i++) {
      at.fromBufferAttribute(place, i)
        .applyMatrix4(matrix)
        .sub(middle)
        .multiplyScalar(size);
      at.toArray(rest, i * 4);
      top = Math.max(top, at.y);
      box.add(at);
    }
    // Paint starts at the top of the part, or of everything when it was poured over the whole.
    if (part.userData.whole) top = Math.max(tallest, top);
    const pour = part.userData.pour ?? part.material.userData.pour ?? 0.1;
    const [x, z] = [box.x / place.count, box.z / place.count];
    const lane = new Float32Array(place.count * 3);
    let far = 0;
    for (let i = 0; i < place.count; i++) {
      rest[i * 4 + 3] = top - rest[i * 4 + 1] - pour;
      lane[i * 3] = rest[i * 4] - x;
      lane[i * 3 + 1] = rest[i * 4 + 2] - z;
      far = Math.max(far, Math.hypot(lane[i * 3], lane[i * 3 + 1]));
    }
    for (let i = 0; i < place.count; i++) lane[i * 3 + 2] = far;
    part.geometry.setAttribute("lane", new BufferAttribute(lane, 3));
    part.geometry.setAttribute("rest", new BufferAttribute(rest, 4));
  });
}
