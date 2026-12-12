import * as T from '../vendor/three.module.min.js';

// The original glove photograph captures a bent thumb, curled fingers, and their
// contact shadows. Project it onto a shaped grip. Move the whole wrist as a unit.
// Coordinates below use the photograph's 640 x 640 reference frame.
export class ThrowingArm {
  constructor(camera, world, color) {
    world.scene.add(camera);
    const map = world.own(new T.Texture(world.art.glove));
    map.colorSpace = T.SRGBColorSpace;
    map.needsUpdate = true;
    const geo = world.own(new T.PlaneGeometry(1,1,64,64));
    const p = geo.attributes.position, uv = geo.attributes.uv;
    const tints = [];
    const dye = new T.Color(color);
    for (let i=0; i<p.count; i++) {
      const x=uv.getX(i)*640, y=(1-uv.getY(i))*640;
      const bulge = (cx,cy,rx,ry) => Math.sqrt(Math.max(0,1-((x-cx)/rx)**2-((y-cy)/ry)**2));
      const palm = .058*bulge(245,250,184,208);
      const snow = .115*bulge(205,179,122,126);
      const thumb = .05*bulge(344,132,91,116);
      const depth = Math.max(palm,snow,thumb);
      // Pivot near the cuff. Keep the reference grip in its native proportions.
      p.setXYZ(i,x/640-.77,.77-y/640,depth);
      const sleeve = T.MathUtils.smoothstep(x+y,836,902);
      tints.push(dye.r,dye.g,dye.b,sleeve);
    }
    geo.computeVertexNormals();
    geo.setAttribute('kit',new T.Float32BufferAttribute(tints,4));
    this.ice = {value:0};
    const mat=world.own(new T.MeshBasicMaterial({
      map,transparent:true,depthTest:false,depthWrite:false,fog:false,toneMapped:false
    }));
    mat.onBeforeCompile = shader => {
      shader.uniforms.ice = this.ice;
      shader.vertexShader = 'attribute vec4 kit; varying vec4 jacket;\n'+shader.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\njacket=kit;')
        // Orthographic foreground projection avoids lens stretch at the edge of a wide court.
        .replace('#include <project_vertex>', `vec4 mvPosition = modelViewMatrix * vec4(transformed,1.);
          mvPosition.xy *= -mvPosition.z/.68;
          gl_Position = projectionMatrix * mvPosition;`);
      shader.fragmentShader = 'varying vec4 jacket; uniform float ice;\n'+shader.fragmentShader
        .replace('#include <map_fragment>', `#include <map_fragment>
          vec3 fabric = diffuseColor.rgb;
          float orange = smoothstep(.04,.18,fabric.r-fabric.b);
          vec3 dyed = fabric.r*jacket.rgb + vec3(fabric.b*.48);
          diffuseColor.rgb = mix(fabric,dyed,jacket.a*orange);
          float powder = smoothstep(.22,.72,fabric.b)*(1.-jacket.a);
          diffuseColor.rgb *= mix(vec3(1.),vec3(.34,.85,1.45),ice*powder);`);
    };
    this.root = new T.Mesh(geo,mat);
    this.root.renderOrder=20;
    this.root.frustumCulled=false;
    this.root.visible=false;
    camera.add(this.root);
    this.t=1;
  }
  update(a,dt) {
    this.t+=dt;
    // The projectile takes over immediately on release. The wrist dips below the
    // frame to collect another ball and rises only if there is snow in the pack.
    const rapid = a.events.rapid();
    const ready = rapid ? .045 : .14;
    this.root.visible=a.events.canAct() && !a.nextRound && a.events.ammo()>0 && this.t>=ready;
    if (!this.root.visible) return;
    const h=Math.tan(a.camera.fov*Math.PI/360)*.68, w=h*a.camera.aspect;
    const size=Math.min(h*.92,w*1.13);
    const charge=a.charge(), portrait=a.width/a.height<.8;
    const scoop = a.reduced ? 0 : 1-T.MathUtils.smoothstep(this.t,ready,rapid ? .17 : .48);
    const breath=a.reduced?0:Math.sin(a.time*2.6)*.012;
    const lift=portrait ? .05 : 0;
    this.root.position.set(w-size*(.15-charge*.09),-h+size*(.14+lift-charge*.074+breath-.85*scoop-.55*a.duck),-.68);
    this.root.scale.setScalar(size);
    this.root.rotation.set(.04*charge,.11*charge,-.025-.13*charge-.12*scoop);
    this.ice.value=a.iceArmed?1:0;
  }
  snowPosition(camera) {
    const center = new T.Vector3(-.45,.49,.115);
    this.root.updateMatrix();
    center.applyMatrix4(this.root.matrix);
    center.z=-.68;
    camera.localToWorld(center);
    // Start along the same sight line, clear of the wrist and the near plane.
    return center.sub(camera.position).multiplyScalar(1.4).add(camera.position);
  }
}
