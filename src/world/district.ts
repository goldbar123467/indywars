import * as T from 'three/webgpu'
import { mx_noise_float, positionWorld } from 'three/tsl'
import R from '@dimforge/rapier3d-compat'
import type { Assets } from './assets'
import { box } from '../physics/car'

type Prop = { body: R.RigidBody; home: T.Vector3; kind: 'cone' | 'barrel'; index: number }
export class District {
  props: Prop[] = []
  batches: { cone: T.InstancedMesh[]; barrel: T.InstancedMesh[] } = { cone: [], barrel: [] }
  private object = new T.Object3D()
  constructor(scene: T.Scene, world: R.World, assets: Assets) {
    const { city, manifest } = assets
    city.updateMatrixWorld(true)
    for (const item of manifest.downtown.colliders) {
      const mesh = city.getObjectByName(item.name) as T.Mesh
      mesh.visible = false
      if (item.name === 'COL_walls' || item.name === 'COL_island') {
        const geom = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld)
        world.createCollider(
          R.ColliderDesc.trimesh(
            new Float32Array(geom.getAttribute('position').array),
            new Uint32Array(geom.index!.array),
          ).setFriction(0.18),
        )
        geom.dispose()
      } else world.createCollider(box(item))
    }
    city.traverse((obj) => {
      if (!(obj instanceof T.Mesh) || !obj.visible) return
      obj.receiveShadow = true
      obj.castShadow = !['Ground', 'Roads', 'PaintLines'].includes(obj.name)
      if (obj.name === 'Roads') {
        const road = new T.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.91 })
        road.colorNode = mx_noise_float(positionWorld.xz.mul(13), 0.21, 1).add(
          mx_noise_float(positionWorld.xz.mul(0.7), 0.16, 0),
        )
        obj.material = road
      }
    })
    scene.add(city)
    const places: { cone: number[][]; barrel: number[][] } = { cone: [], barrel: [] }
    for (let i = 0; i < 12; i++) {
      const z = 124 - i * 4.9
      places[i % 3 === 0 ? 'barrel' : 'cone'].push([5.1 - z * 0.029, z])
      if (i % 2 === 0) places.barrel.push([-4.99 - z * 0.029, z - 0.4])
    }
    for (let i = 0; i < 44; i++) {
      const t = (i * Math.PI) / 22
      if (Math.abs(Math.sin(t * 2)) > 0.29)
        places[i % 3 === 0 ? 'barrel' : 'cone'].push([52.6 * Math.cos(t), 52.6 * Math.sin(t)])
    }
    for (const kind of ['cone', 'barrel'] as const) {
      const model = assets[kind]
      model.getObjectByName('COL_' + kind)!.visible = false
      model.traverseVisible((child) => {
        if (!(child instanceof T.Mesh)) return
        const batch = new T.InstancedMesh(child.geometry, child.material, places[kind].length)
        batch.name = kind
        batch.castShadow = batch.receiveShadow = true
        batch.frustumCulled = false
        batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
        scene.add(batch)
        this.batches[kind].push(batch)
      })
      places[kind].forEach(([x, z], index) => {
        const home = new T.Vector3(x, 0.02, z)
        const body = world.createRigidBody(
          R.RigidBodyDesc.dynamic()
            .setTranslation(x, home.y, z)
            .setLinearDamping(1)
            .setAngularDamping(2),
        )
        world.createCollider(box(manifest[kind].colliders[0]).setMass(kind === 'barrel' ? 16 : 3), body)
        this.props.push({ home, body, kind, index })
      })
    }
  }
  reset() {
    for (const { body, home } of this.props) {
      body.setTranslation(home, true)
      body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true)
      body.setAngvel({ x: 0, y: 0, z: 0 }, true)
      body.setLinvel({ x: 0, y: 0, z: 0 }, true)
    }
  }
  sync() {
    const obj = this.object
    for (const { body, index, kind } of this.props) {
      obj.position.copy(body.translation())
      obj.quaternion.copy(body.rotation())
      obj.updateMatrix()
      for (const batch of this.batches[kind]) batch.setMatrixAt(index, obj.matrix)
    }
    for (const batch of [...this.batches.barrel, ...this.batches.cone])
      batch.instanceMatrix.needsUpdate = true
  }
}
