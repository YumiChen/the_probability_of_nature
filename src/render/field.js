// Turns a statistical population into instanced meshes. It knows which objects
// are present and how grown they are; the world decides where they are placed
// and how they move.
import * as THREE from 'three';

const CAPACITY = 5600; // per mesh: two full crossfading populations at the largest λ
const GROW_SECONDS = 1.6;
const SHRINK_SECONDS = 1.1;
const GLIDE_SECONDS = 3;

const smooth = (x) => x * x * (3 - 2 * x);

export class Field {
  /**
   * species: [{ geometries, material, shadows, renderOrder }], one per category
   * describe(entity): fills per-object constants (tint, size, ...)
   * pose(entity, base, time, out): writes out.position / quaternion / scale
   */
  constructor(scene, { species, extent, describe, pose }) {
    this.extent = extent;
    this.describe = describe;
    this.pose = pose;
    this.active = species.map(() => []); // entity k of a category is object k of the population
    this.leaving = [];                   // entities of replaced populations
    this.present = species.map(() => 0);
    this.size = 1;
    this.scale = 1;
    this.mode = 'uniform';
    this.glide = 1;
    this.focus = null; // category to pick out, or null for all
    this.focusUniforms = species.map(({ material }) => material.userData.focus ?? material.uniforms.uFocus);
    this.meshes = species.map(({ geometries, material, shadows, renderOrder = 0 }) => {
      const depthMaterial = shadows && material.userData.createDepthMaterial();
      return geometries.map((geometry) => {
      const mesh = new THREE.InstancedMesh(geometry, material, CAPACITY);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY * 3), 3));
      geometry.setAttribute('aRand', new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY * 4), 4));
      mesh.frustumCulled = false;
      mesh.renderOrder = renderOrder;
      mesh.count = 0;
      mesh.castShadow = mesh.receiveShadow = !!shadows;
      if (shadows) mesh.customDepthMaterial = depthMaterial;
      scene.add(mesh);
      return mesh;
      });
    });
    this.membershipChanged = true;
    this.out = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), scale: new THREE.Vector3() };
    this.base = new THREE.Vector3();
    this.matrix = new THREE.Matrix4();
  }

  setPopulation(population, mode) {
    for (const entities of this.active) for (const e of entities) if (e.life > 0) this.leaving.push(e);
    this.population = population;
    this.mode = mode;
    this.glide = 1;
    this.active = this.active.map(() => []);
    this.present = this.active.map(() => 0);
    this.membershipChanged = true;
  }

  /** Shows exactly the objects present at the given rates. Returns the counts. */
  setRates(rates) {
    return rates.map((rate, i) => {
      const objects = this.population.objectsAt(i, rate);
      const list = this.active[i];
      const fresh = list.length === 0 && objects.length > 1;
      for (let k = list.length; k < objects.length; k++) list.push(this.#createEntity(objects[k], fresh));
      this.present[i] = objects.length;
      return objects.length;
    });
  }

  /** Moves the same objects to their positions under another point process. */
  setMode(mode) {
    if (mode === this.mode) return;
    const g = smooth(this.glide);
    for (const list of this.active) {
      for (const e of list) {
        e.from = e.from.map((a, k) => a + (e.to[k] - a) * g);
        e.to = e.object.positions[mode];
      }
    }
    this.mode = mode;
    this.glide = 0;
  }

  #createEntity(object, stagger) {
    const t = object.traits;
    const e = {
      object, category: object.category, traits: t,
      variant: Math.floor(t[0] * this.meshes[object.category].length),
      life: stagger ? -t[7] * 1.1 : 0,
      from: object.positions[this.mode], to: object.positions[this.mode],
      tint: [1, 1, 1],
    };
    this.describe(e);
    return e;
  }

  update(dt, time) {
    this.glide = Math.min(1, this.glide + dt / GLIDE_SECONDS);
    this.focusUniforms.forEach((u, i) => { u.value += ((this.focus === null || this.focus === i ? 1 : 0) - u.value) * Math.min(1, dt * 6); });
    const g = smooth(this.glide);
    const cursor = this.meshes.map((variants) => variants.map(() => 0));

    this.active.forEach((list, i) => {
      const present = this.present[i];
      for (let k = 0; k < list.length; k++) this.#advance(list[k], k < present, dt, time, g, cursor);
    });
    this.leaving = this.leaving.filter((e) => {
      this.#advance(e, false, dt, time, 1, cursor);
      return e.life > 0;
    });

    this.meshes.forEach((variants, i) => variants.forEach((mesh, v) => {
      const n = cursor[i][v];
      mesh.count = n;
      mesh.visible = n > 0;
      const { aTint, aRand } = mesh.geometry.attributes;
      const buffers = this.membershipChanged ? [mesh.instanceMatrix, aTint, aRand] : [mesh.instanceMatrix];
      for (const attribute of buffers) {
        attribute.clearUpdateRanges();
        attribute.addUpdateRange(0, n * attribute.itemSize);
        attribute.needsUpdate = true;
      }
    }));
    this.membershipChanged = this.nextMembershipChanged ?? false;
    this.nextMembershipChanged = false;
  }

  #advance(e, wanted, dt, time, g, cursor) {
    const was = e.life > 0;
    e.life = wanted ? Math.min(1, e.life + dt / GROW_SECONDS) : Math.max(e.life > 0 ? 0 : e.life, e.life - dt / SHRINK_SECONDS);
    if (!wanted && !was) return;
    // Slots shift when anything appears or vanishes, so tints are rewritten
    // in this frame and once more in the next.
    if (was !== e.life > 0) { this.membershipChanged = true; this.nextMembershipChanged = true; }
    if (e.life <= 0) return;

    const mesh = this.meshes[e.category][e.variant];
    const slot = cursor[e.category][e.variant];
    if (slot >= CAPACITY) return;
    cursor[e.category][e.variant]++;

    const { from, to } = e, { extent, scale, base, out } = this;
    base.set(
      (from[0] + (to[0] - from[0]) * g) * extent[0] * scale,
      (from[1] + (to[1] - from[1]) * g) * extent[1] * scale,
      (from[2] + (to[2] - from[2]) * g) * extent[2] * scale,
    );
    this.pose(e, base, time, out);
    out.scale.multiplyScalar(this.size * smooth(e.life));
    this.matrix.compose(out.position, out.quaternion, out.scale).toArray(mesh.instanceMatrix.array, slot * 16);
    mesh.geometry.attributes.aTint.array.set(e.tint, slot * 3);
    const rand = mesh.geometry.attributes.aRand.array, r = slot * 4;
    rand[r] = e.traits[1]; rand[r + 1] = e.traits[2]; rand[r + 2] = e.traits[3]; rand[r + 3] = e.traits[4];
  }
}
