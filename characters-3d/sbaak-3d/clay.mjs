import { MeshStandardMaterial } from 'three';

// Only replace materials on the character. The stage, lights, skeleton and
// animation mixer remain live, including when paused mid-stride.
export function makeClayView(model) {
  const clay = new MeshStandardMaterial({
    name: 'Sbaak clay', color: 0xc1c5c8, roughness: .85, metalness: 0
  });
  const parts = [];
  model.traverse(mesh => {
    if (mesh.isMesh) parts.push({mesh, material: mesh.material, visible: mesh.visible});
  });
  return enabled => {
    for (const {mesh, material, visible} of parts) {
      // The portrait is a second copy of the face used to blend painted UVs.
      mesh.visible = visible && !(enabled && material.name === 'Sbaak • portrait');
      mesh.material = enabled ? clay : material;
    }
  };
}
