import * as THREE from 'three';

/** Lets everything in `root` bend away downwards the further ahead it is. The value: how much. Many of the same with `sink` go down into the ground once they are passed, and so does their shadow. */
export function bender(root: THREE.Object3D, from = 14) {
  const bend = { value: 0 };
  const patch = (m: THREE.Material, sink: boolean) => {
    m.onBeforeCompile = (s) => {
      s.uniforms.bend = bend;
      s.vertexShader = `uniform float bend;\n${s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
          vec4 bent = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            bent = instanceMatrix * bent;
          #endif
          bent = modelMatrix * bent;
          ${sink ? 'bent.y -= smoothstep(3.0, 8.0, (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).z) * 9.0;' : ''}
          float ahead = max(0.0, -bent.z - ${from.toFixed(1)});
          bent.y -= bend * ahead * ahead;
          mvPosition = viewMatrix * bent;
          gl_Position = projectionMatrix * mvPosition;`)}`;
    };
    m.customProgramCacheKey = () => `bend${from}${sink ? 'sink' : ''}`;
  };
  root.traverse((o) => {
    for (const m of [(o as THREE.Mesh).material].flat()) {
      if (!m) continue;
      patch(m, !!m.userData.sink);
      if (!m.userData.sink) continue;
      const shade = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
      patch(shade, true);
      o.customDepthMaterial = shade;
    }
  });
  return bend;
}
