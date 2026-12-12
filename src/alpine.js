import * as T from '../vendor/three.module.min.js';

// A cutout fir with an irregular crown, dark needles and snow collecting on the upper branches.
function fir(rng) {
  const c = document.createElement('canvas');
  c.width = 384; c.height = 768;
  const g = c.getContext('2d');
  g.fillStyle = '#302c29'; g.fillRect(184,86,16,682);
  g.lineCap = 'round';
  function spray(x,y,dx,dy,w,n) {
    const ex=x+dx, ey=y+dy;
    g.beginPath(); g.moveTo(x,y); g.quadraticCurveTo(x+dx*.64,y+dy*.33,ex,ey);
    g.strokeStyle = n ? '#142e36' : '#25434a'; g.lineWidth=w; g.stroke();
    if (n) {
      for (let k=1;k<=6;k++) {
        const t=k/7;
        spray(x+dx*t,y+dy*t*t,dx*(.18+rng()*.22),dy*.27+(rng()-.68)*44,w*.52,n-1);
      }
    }
    if (rng()>.39) {
      g.beginPath();g.moveTo(x,y-w*.55);g.quadraticCurveTo(x+dx*.6,y+dy*.33-w,ex,ey-w*.38);
      g.strokeStyle = rng()>.58 ? '#e3efff' : '#8d9fb6';g.lineWidth=w*.57;g.stroke();
    }
  }
  for (let i=0;i<62;i++) {
    const t=1-i/62, y=26+596*t, dx=(i%2 ? -1 : 1)*(.38+rng()*.59)*(15+t*120);
    spray(192,y,dx,20+Math.abs(dx)*.53,5+t*14,2);
  }
  return c;
}

export function dressCourse(world, rng) {
  const {scene,look}=world, own=x=>world.own(x);
  const trees=own(new T.CanvasTexture(fir(rng)));trees.colorSpace=T.SRGBColorSpace;
  const grove=own(new T.InstancedMesh(world.plane,own(new T.MeshBasicMaterial({
    map:trees,alphaTest:.39,color:look.tint, fog:true
  })),32));
  const d = new T.Object3D();
  for(let i=0;i<32;i++){
    const x=(i%2?1:-1)*(8+rng()*11),z=-6-rng()*17,h=2.25+rng()*3.5;
    d.position.set(x,world.groundHeight(x,z)+h*.46,z);
    d.rotation.z=(rng()-.5)*.09; d.scale.set(h*(.31+rng()*.14),h,1);
    d.updateMatrix();grove.setMatrixAt(i,d.matrix);
    grove.setColorAt(i,new T.Color().setScalar(.63+rng()*.36));
  }
  scene.add(grove);
  // Cable and enamel gondolas share a sagging line so hangers stay attached in motion.
  const cable=x=>6.8+.077*x+.0016*x*x;
  const path=Array.from({length:61},(_,i)=>new T.Vector3(i-30,cable(i-30),-22));
  scene.add(new T.Line(own(new T.BufferGeometry().setFromPoints(path)),own(new T.LineBasicMaterial({color:0x283541}))));
  const lift=new T.Group(), box=own(new T.BoxGeometry());
  const enamel=own(new T.MeshStandardMaterial({color:0xea511c,roughness:.48}));
  const glass=own(new T.MeshStandardMaterial({color:0x142c40,roughness:.18,metalness:.28}));
  function panel(w,h,y,mat) {
    const m=new T.Mesh(box,mat);m.position.y=y;m.scale.set(w,h,w*.75);lift.add(m);
  }
  panel(.048,.64,-.32,glass);panel(1.19,.12,-.65,enamel);
  panel(1.08,.55,-.98,glass);panel(1.14,.42,-1.46,enamel);
  const snow=own(new T.MeshStandardMaterial({color:0xe6f2fa}));
  panel(1.2,.055,-.56,snow);
  for(const side of [-1,1]) {
    const frame=new T.Mesh(box,enamel);frame.scale.set(.05,.54,.87);
    frame.position.set(side*.39,-.98,0);lift.add(frame);
  }
  const cabins=[lift,lift.clone()];scene.add(...cabins);
  const mark=own(new T.InstancedMesh(world.plane,world.trampleMat,40));
  mark.frustumCulled=false;mark.count=0;scene.add(mark);
  let index=0;
  world.imprint=(x,z,size)=>{
    if(Math.abs(x)>6 || z < -7) return;
    d.rotation.set(-Math.PI/2,0,rng()*6);d.position.set(x,world.groundHeight(x,z)+.026,z);
    d.scale.set(size,size*.75,1);d.updateMatrix();
    mark.setMatrixAt(index++%40,d.matrix);mark.count=Math.min(40,index);mark.instanceMatrix.needsUpdate=true;
  };
  return (time,calm)=>{
    cabins.forEach((car,i)=>{
      const x=((calm?0:time)*.54+13+i*27)%54-27;
      car.position.set(x,cable(x),-22);car.rotation.z=calm?0:Math.sin(time*1.6+i)*.035;
    });
  };
}
