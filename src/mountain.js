import * as T from '../vendor/three.module.min.js';

const images=new Map();
function loadImage(file) {
  if(!images.has(file)){
    const img=new Image(); img.src='assets/'+file;
    images.set(file,img.decode().then(()=>img).catch(error=>{images.delete(file);throw error;}));
  }
  return images.get(file);
}
export async function loadArt(grade) {
  const [panorama,players,motion,powder,glove]=await Promise.all([
    loadImage('course-'+grade+'.webp'),loadImage('players.webp'),loadImage('player-motion.webp'),loadImage('packed-snow.webp'),loadImage('glove.webp')
  ]);
  return {panorama,players,motion,powder,glove};
}

function texture(image,repeatX=1,repeatY=1) {
  const map=new T.Texture(image);
  map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.repeat.set(repeatX,repeatY);
  map.anisotropy=4;map.needsUpdate=true;
  return map;
}
function inkTexture(paint,size=128){
  const c=document.createElement('canvas');c.width=c.height=size;
  paint(c.getContext('2d'),size);
  return new T.CanvasTexture(c);
}
function addMesh(parent,geo,mat,x=0,y=0,z=0) {
  const m=new T.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m;
}
function shadowInk() {
  return inkTexture((c,n)=>{
    const g=c.createRadialGradient(n/2,n/2,0,n/2,n/2,n/2);
    g.addColorStop(0,'rgba(43,62,84,.65)');g.addColorStop(.45,'rgba(53,72,96,.32)');g.addColorStop(1,'rgba(60,78,97,0)');
    c.fillStyle=g;c.fillRect(0,0,n,n);
  });
}
function bermGeometry(seed){
  const geo=new T.SphereGeometry(1,40,22);
  const a=geo.attributes.position,uv=geo.attributes.uv;
  for(let i=0;i<a.count;i++){
    let x=a.getX(i),y=a.getY(i),z=a.getZ(i);
    const curve=n=>Math.sign(n)*Math.pow(Math.abs(n),.63);
    const grit=.035*Math.sin(8*x+seed)*Math.cos(11*z-3*y)+.018*Math.sin(18*y+9*x);
    x=curve(x)*(1+grit);z=curve(z)*(1+grit);y=curve(y)*(1+grit)+.04*Math.sin(seed+x*3)*Math.cos(z*2);
    const skirt=1.08-.32*y;
    x*=skirt;z*=skirt;
    y+=.075*Math.sin(x*3.4+seed)*Math.max(0,1-z*z);
    a.setXYZ(i,x,y,z);uv.setXY(i,uv.getX(i)*3,uv.getY(i)*1.4);
  }
  geo.computeVertexNormals();return geo;
}

export class Mountain {
  constructor(scene,art,trail) {
    this.scene=scene;this.art=art;this.maps=[];this.materials=[];this.geometries=[];
    const dusk=trail.grade===6;
    scene.fog=new T.FogExp2(dusk?'#b6a9bb':'#c7d9e9',.018);
    scene.add(new T.HemisphereLight(dusk?'#c8d1f1':'#e8f3ff','#8194af',1.50));
    const sun=new T.DirectionalLight(dusk?'#ffd2a0':'#fff3da',1.75);
    sun.position.set(-8,dusk?5:10,4);scene.add(sun);
    sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
    Object.assign(sun.shadow.camera,{left:-11,right:11,top:10,bottom:-10,near:.5,far:36});sun.shadow.normalBias=.024;sun.shadow.bias=-.0004;
    this.sun=sun;
    const groundMap=this.ownMap(texture(art.powder,21,17));
    const powder=this.ownMap(texture(art.powder));
    this.snow=this.material(new T.MeshStandardMaterial({map:powder,bumpMap:powder,bumpScale:.049,roughness:.88,color:dusk?'#ebdaea':'#ffffff'}));
    const ground=this.material(new T.MeshStandardMaterial({map:groundMap,bumpMap:groundMap,bumpScale:.037,roughness:.91,transparent:true,vertexColors:true}));
    const terrainGeo=this.geometry(new T.PlaneGeometry(72,64,100,84));
    terrainGeo.rotateX(-Math.PI/2);terrainGeo.translate(0,-.09,-1);
    const pos=terrainGeo.attributes.position,col=[];
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),z=pos.getZ(i);
      const outer=Math.min(1,Math.max(0,(Math.abs(x)-5)/6)+Math.max(0,(-z-5)/10));
      const ridge=Math.sin(x*.36+z*.19)*Math.cos(z*.43+.4)+.5*Math.sin(z*.8+x*.17);
      pos.setY(i,-.09+ridge*(.035+outer*.29)+outer*.14);
      const shade=.92+.044*ridge;
      col.push(shade*(dusk?.99:.97),shade*(dusk?.88:.99),Math.min(1,shade*1.035),1-T.MathUtils.smoothstep(-z,9,27));
    }
    terrainGeo.setAttribute('color',new T.Float32BufferAttribute(col,4));terrainGeo.computeVertexNormals();
    this.ground=addMesh(scene,terrainGeo,ground);this.ground.receiveShadow=true;
    this.plane=this.geometry(new T.PlaneGeometry(1,1));this.orb=this.geometry(new T.IcosahedronGeometry(1,2));
    this.berms=[0,1,2].map(i=>this.geometry(bermGeometry(i*1.7)));
    this.shade=this.material(new T.MeshBasicMaterial({map:this.ownMap(shadowInk()),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
    const layouts=[
      [[2.13,1.03,.97],[2.48,1.13,1.27],[1.83,1.04,.88]],
      [[1.83,1.04,1.05],[2.27,1.17,.98],[2.48,1.09,1.16]],
      [[2.37,1.16,1.15],[1.86,1.06,.94],[2.16,1.18,1.21]]
    ];
    this.bankSizes=layouts[trail.grade-4];
    this.forts=this.bankSizes.map(([w,h,d],i)=>this.bank(scene,i,w,h,d));
    this.front=new T.Group();scene.add(this.front);
    for(let i=0;i<4;i++){const heap=this.bank(this.front,i%3,3.65,.82+(i%2)*.11,1.45);heap.position.set((i-1.5)*2.60,0,.14*Math.sin(i));}
    this.flags=[];
    const poleMat=this.material(new T.MeshStandardMaterial({color:'#d6dde0',metalness:.45,roughness:.46}));
    const pole=this.geometry(new T.CylinderGeometry(.031,.042,2.8,10));
    const panels=['#eb702f','#194e6c'].map((color,index)=>{
      const map=this.ownMap(inkTexture((c,n)=>{
        c.fillStyle=color;c.fillRect(0,0,n,n);c.fillStyle='#fffcf0';
        for(let k=0;k<3;k++){c.beginPath();c.moveTo(9+k*18,76);c.lineTo(21+k*18,76);c.lineTo(40+k*18,32);c.lineTo(28+k*18,32);c.fill();}
        c.fillRect(0,n-12,n,2);c.fillRect(0,7,n,2);
      }));map.colorSpace=T.SRGBColorSpace;
      return this.material(new T.MeshStandardMaterial({map,side:T.DoubleSide,roughness:.94}));
    });
    for(const side of [-1,1]){
      for(let row=0;row<2;row++){
        const x=side*(4.95+row*.72),z=-1.6-row*5;
        addMesh(scene,pole,poleMat,x,1.32,z).castShadow=true;
        const flagGeo=this.geometry(new T.PlaneGeometry(1.00,.57,12,3));
        flagGeo.translate(.5,0,0);
        const flagMat=panels[row];
        const flag=addMesh(scene,flagGeo,flagMat,x,2.28,z);
        this.flags.push(flag);
      }
    }
    for(let i=0;i<15;i++){
      const far=this.bank(scene,i%3,1.7+(i%4)*.75,.46+i%3*.18,1.25);
      far.position.set((i%2?1:-1)*(6.1+(i%5)*1.3),-.18,-(i%7)*2.85+1.4);
    }
    this.footprints();
    const powderDot=this.ownMap(inkTexture((c,n)=>{
      const g=c.createRadialGradient(n/2,n/2,0,n/2,n/2,n/2);g.addColorStop(0,'white');g.addColorStop(.35,'rgba(255,255,255,.8)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(0,0,n,n);
    },32));
    const pts=new Float32Array(180*3);
    for(let i=0;i<pts.length;i+=3){pts[i]=Math.random()*24-12;pts[i+1]=Math.random()*9;pts[i+2]=Math.random()*22-14;}
    const snowGeo=this.geometry(new T.BufferGeometry());snowGeo.setAttribute('position',new T.BufferAttribute(pts,3));
    this.flurry=new T.Points(snowGeo,this.material(new T.PointsMaterial({map:powderDot,color:'#ffffff',size:.047,opacity:.64,transparent:true,depthWrite:false})));
    scene.add(this.flurry);
    this.playerGeo=this.geometry(new T.PlaneGeometry(2.2,2.2,4,6));
    this.playerGeo.translate(0,1.10,0);
    this.playerMaps=[0,1,2].map(i=>[0,1,2,3].map(pose=>{
      const map=this.ownMap(texture(pose<2?art.players:art.motion));map.repeat.set(1/3,1/2);map.offset.set(i/3,(1-pose%2)/2);return map;
    }));
  }
  material(m){this.materials.push(m);return m;}
  geometry(g){this.geometries.push(g);return g;}
  ownMap(m){this.maps.push(m);return m;}
  bank(parent,index,width,height,depth){
    const g=new T.Group();parent.add(g);
    const m=addMesh(g,this.berms[index],this.snow,0,height*.43-.025,0);
    m.scale.set(width/2,height*.57,depth/2);m.castShadow=true;m.receiveShadow=true;
    this.shadow(g,width*1.40,depth*1.95,.13,.11);return g;
  }
  shadow(parent,w,h,x=0,z=0){
    const mesh=addMesh(parent,this.plane,this.shade,x,-.036,z);mesh.rotation.x=-Math.PI/2;mesh.scale.set(w,h,1);return mesh;
  }
  footprints(){
    const tex=this.ownMap(inkTexture((c,n)=>{
      const g=c.createRadialGradient(62,68,11,65,65,59);g.addColorStop(0,'rgba(60,89,117,.58)');g.addColorStop(.7,'rgba(91,118,142,.32)');g.addColorStop(1,'rgba(101,132,154,0)');
      c.fillStyle=g;c.fillRect(0,0,n,n);c.strokeStyle='rgba(229,241,249,.72)';c.lineWidth=6;
      for(let y=36;y<100;y+=13){c.beginPath();c.moveTo(42,y);c.lineTo(64,y+5);c.lineTo(86,y);c.stroke();}
    }));
    const mat=this.material(new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}));
    const tread=new T.InstancedMesh(this.plane,mat,44),dummy=new T.Object3D();
    for(let i=0;i<44;i++){
      const j=i%22,side=i<22?-1:1;
      dummy.position.set(side*(1.49+Math.sin(j*.24)*.77)+(j%2?.115:-.115),-.023,8.7-j*.49);
      dummy.rotation.set(-Math.PI/2,0,side*.26+(j%2?.09:-.09));dummy.scale.set(.22,.385,1);dummy.updateMatrix();tread.setMatrixAt(i,dummy.matrix);
    }
    this.scene.add(tread);this.tread=tread;
  }
  athlete(i){
    const mat=this.material(new T.MeshBasicMaterial({map:this.playerMaps[i][0],alphaTest:.22,color:'#fffdf9',side:T.DoubleSide}));
    const mesh=addMesh(this.scene,this.playerGeo,mat);
    const shadow=this.shadow(this.scene,1.55,.75);
    return {mesh,shadow,index:i,baseX:0,z:i===1?-1.85:0,cover:0,hit:0,windup:false};
  }
  pose(a){
    a.mesh.material.map=this.playerMaps[a.index][a.frame];
    a.shadow.position.x=a.mesh.position.x+.12;a.shadow.position.z=a.z+.12;
  }
  update(time,dt,wind,reduce){
    if(reduce){this.flurry.visible=false;return;}
    const a=this.flurry.geometry.attributes.position;
    for(let i=0;i<a.count;i++){
      const y=a.getY(i)-dt*(.45+(i%7)*.092);
      let x=a.getX(i)+dt*(.16+wind*.62);if(x>12)x=-12;if(x< -12)x=12;
      a.setXYZ(i,x,y<0?9:y,a.getZ(i));
    }
    a.needsUpdate=true;
    for(let i=0;i<this.flags.length;i++){
      const p=this.flags[i].geometry.attributes.position;
      for(let j=0;j<p.count;j++){const x=p.getX(j);p.setZ(j,x*(.13*Math.sin(time*4.4-x*5+i)+wind*.18));}
      p.needsUpdate=true;
    }
  }
  dispose(){this.tread.dispose();this.sun.shadow.dispose();for(const x of [...this.geometries,...this.materials,...this.maps])x.dispose();}
}
