import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { hideExtraDefaultGear } from '../src/game/characters/KayKitCharacterRig';

describe('hideExtraDefaultGear', () => {
  it('hides baked KayKit weapons on GLTFLoader-sanitized handslotr and handslotl nodes', () => {
    const root = new THREE.Group();
    const rightSlot = new THREE.Group();
    rightSlot.name = THREE.PropertyBinding.sanitizeNodeName('handslot.r'); // 'handslotr'
    const sword1 = new THREE.Mesh();
    sword1.name = '1H_Sword';
    const sword2 = new THREE.Mesh();
    sword2.name = '2H_Sword';
    const trail = new THREE.Object3D();
    trail.userData.trailSocket = true;
    rightSlot.add(sword1, sword2, trail);

    const leftSlot = new THREE.Group();
    leftSlot.name = THREE.PropertyBinding.sanitizeNodeName('handslot.l'); // 'handslotl'
    const offhand = new THREE.Mesh();
    offhand.name = '1H_Sword_Offhand';
    const badge = new THREE.Mesh();
    badge.name = 'Badge_Shield';
    const rect = new THREE.Mesh();
    rect.name = 'Rectangle_Shield';
    leftSlot.add(offhand, badge, rect);

    root.add(rightSlot, leftSlot);

    const result = hideExtraDefaultGear(root, '1H_Sword', 'Badge_Shield');
    expect(result.rightSlot).toBe(rightSlot);
    expect(result.leftSlot).toBe(leftSlot);
    expect(sword1.visible).toBe(true);
    expect(sword2.visible).toBe(false);
    expect(trail.visible).toBe(true);
    expect(badge.visible).toBe(true);
    expect(offhand.visible).toBe(false);
    expect(rect.visible).toBe(false);
    expect(result.hiddenNames.sort()).toEqual(['1H_Sword_Offhand', '2H_Sword', 'Rectangle_Shield']);
  });
});
