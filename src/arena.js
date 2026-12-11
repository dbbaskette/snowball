import * as T from '../vendor/three.module.min.js';

const v = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
const palettes = [
  { fur:'#de733e', face:'#fff1ca', coat:'#286251', scarf:'#f1bc43', hat:'#63864b' },
  { fur:'#f4eee2', face:'#fff9e7', coat:'#637da0', scarf:'#ce6240', hat:'#ce6240' },
  { fur:'#a77752', face:'#e5c89d', coat:'#7a586b', scarf:'#79b6b4', hat:'#48747a' }
];
const files = ['pinecone-pass','glacier-lake','summit-ridge'];
const names = ['Fern the fox','Pip the hare','Bramble the bear'];
export class Arena {
  constructor(container, markers, trail, events) {
    this.container=container; this.markers=markers; this.trail=trail; this.events=events;
    this.scene=new T.Scene(); this.scene.fog=new T.Fog('#cbdedb',18,54);
    this.camera=new T.PerspectiveCamera(40,1,.1,90);
    this.materials=new Map();
    this.geos={ orb:new T.SphereGeometry(1,12,9), pine:new T.ConeGeometry(1,1,8), point:new T.ConeGeometry(1,1,4), box:new T.BoxGeometry(1,1,1), ring:new T.CylinderGeometry(1,1,1,16), flake:new T.IcosahedronGeometry(1,0) };
    this.canvas=document.createElement('canvas'); this.canvas.setAttribute('aria-label','Snowy arena. Tap a critter or use its numbered marker to throw.');
    container.append(this.canvas);
    container.style.background='url("assets/'+files[trail.grade-4]+'.webp") center 42% / cover';
    try {
      this.renderer=new T.WebGLRenderer({canvas:this.canvas,antialias:true,alpha:true,powerPreference:'low-power'});
      this.renderer.setClearColor(0,0);
      this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));
    } catch {
      this.canvas.remove(); this.canvas=document.createElement('canvas'); container.append(this.canvas);
      this.ctx=this.canvas.getContext('2d');
    }
    this.scene.add(new T.HemisphereLight('#f4faff','#b9d5e5',1.62));
    const sun=new T.DirectionalLight('#fff4e2',1.62); sun.position.set(-7,11,7); this.scene.add(sun);
    this.static=new T.Group(); this.scene.add(this.static);
    this.buildTerrain();
    this.actors=palettes.map((p,i)=>this.critter(p,i));
    this.forts=this.actors.map(()=>{const fort=new T.Group();this.scene.add(fort);this.part(fort,'orb','#aec9d5',.18,.027,.02,1.23,.034,.54);this.wall(fort,0,0,0,3);this.batch(fort);return fort;});
    this.badges=names.map((name,i)=>{
      const b=document.createElement('button'); b.className='marker'; b.innerHTML='<span>'+(i+1)+'</span>'; b.setAttribute('aria-label','Throw at '+name);
      b.addEventListener('click',()=>events.aim(i)); markers.append(b);return b;
    });
    this.hand=new T.Group();this.camera.add(this.hand);this.scene.add(this.camera);
    this.part(this.hand,'orb','#ae5932',.10,-.07,.02,.235,.26,.16,.4);
    this.part(this.hand,'orb','#df874c',-.095,.015,.105,.084,.151,.09,.31);
    this.part(this.hand,'ring','#476d5b',.205,-.25,.015,.171,.15,.147,.5);
    this.part(this.hand,'ring','#efbd60',.190,-.223,.015,.176,.031,.150,.5);
    this.part(this.hand,'orb','#275547',.30,-.42,-.005,.165,.26,.14,.52);
    this.heldBall=this.part(this.hand,'orb','#f9fcfc',-.042,.155,0,.234,.23,.222);
    this.ball=this.part(this.scene,'orb','#fff9e8',0,0,0,.15,.15,.15);
    this.returnBall=this.part(this.scene,'orb','#fff9e8',0,0,0,.19,.19,.19);
    this.ball.visible=this.returnBall.visible=false;
    this.specks=Array.from({length:16},(_,i)=>{
      const mesh=this.part(this.scene,'flake',i%2?'#ffffff':'#b9dbe1',0,0,0,.08,.08,.08);
      mesh.visible=false;return {mesh,vel:v()};
    });
    this.time=0;this.duckTime=0;this.cooldown=0;this.attackTimer=5;this.warning=0;this.burstTime=0;
    this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(container);
    this.resize();
    this.pointer=e=>{
      if (e.button!==0 || !events.canShoot()) return;
      const rect=this.canvas.getBoundingClientRect(), x=e.clientX-rect.left,y=e.clientY-rect.top;
      let nearest=null,best=1;
      this.actors.forEach((a,i)=>{
        const head=this.screen(this.center(i)), foot=this.screen(this.center(i).add(v(0,-1,0)));
        const size=Math.max(23,Math.abs(foot.y-head.y)*.72);
        const d=((x-head.x)/(size*1.12))**2+((y-head.y)/(size*1.48))**2;
        if(d<=best){best=d;nearest=i;}
      });
      events.aim(nearest,{x,y});
    };
    this.canvas.addEventListener('pointerdown',this.pointer);
    this.prev=performance.now();
    const frame=now=>{
      const dt=Math.min(.055,(now-this.prev)/1000);this.prev=now;
      if(!this.paused && events.active()){this.update(dt);this.render();}
      this.frame=requestAnimationFrame(frame);
    };
    this.frame=requestAnimationFrame(frame);
  }
  material(color){
    if(!this.materials.has(color))this.materials.set(color,new T.MeshLambertMaterial({color,flatShading:true}));
    return this.materials.get(color);
  }
  part(parent,shape,color,x,y,z,sx,sy,sz,rz=0){
    const m=new T.Mesh(this.geos[shape],this.material(color));
    m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.rotation.z=rz;parent.add(m);return m;
  }
  // Static terrain and each rigid character use instanced meshes to keep draw calls low on phones.
  batch(group){
    const batches=new Map();
    for(const mesh of [...group.children]){
      if(!mesh.isMesh)continue;
      mesh.updateMatrix();
      const key=mesh.geometry.id+':'+mesh.material.id;
      if(!batches.has(key))batches.set(key,{geo:mesh.geometry,mat:mesh.material,matrices:[]});
      batches.get(key).matrices.push(mesh.matrix.clone());group.remove(mesh);
    }
    for(const {geo,mat,matrices} of batches.values()){
      const inst=new T.InstancedMesh(geo,mat,matrices.length);
      matrices.forEach((matrix,i)=>inst.setMatrixAt(i,matrix));group.add(inst);
    }
  }
  wall(parent,x,y,z,count){
    for(let row=0;row<2;row++)for(let j=0;j<count;j++){
      const offset=(j-(count-1)/2)*.62 + (row?.12:0);
      this.part(parent,'box',row?'#e5f1e9':'#c2d9dd',x+offset,y+.19+row*.36,z,.606,.35,.49,(j%2-.5)*.018);
      if(row)this.part(parent,'box','#f2f7f3',x+offset,y+.725,z,.619,.079,.513,(j%2-.5)*.022);
    }
  }
  tree(x,z,h){
    const p=this.static;
    this.part(p,'orb','#aec9d3',x+h*.11,-.012,z+.11,h*.41,.035,h*.27);
    this.part(p,'ring','#6b5846',x,h*.19,z,h*.065,h*.4,h*.065);
    for(let i=0;i<3;i++){
      const w=h*(.27-i*.047),height=h*(.55-i*.074),base=h*(.37+i*.215);
      this.part(p,'pine',this.trail.pine,x,base,z,w,height,w);
      this.part(p,'pine','#e6eee2',x,base+height*.11,z,w*.82,height*.8,w*.82);
    }
  }
  buildTerrain(){
    const p=this.static,t=this.trail;
    this.part(p,'orb','#ddecf0',0,-.43,-5,49,.45,39);
    if(t.grade===5)this.part(p,'orb','#84bdcb',-1,.018,-8,10,.04,4.5);
    for(let i=0;i<28;i++){
      const n=Math.sin(i*27.72)*.5+.5;
      const x=(i%2?1:-1)*(6+(i%7)*1.9);
      this.tree(x,-2-(i%9)*1.9,2.2+n*4.1);
    }
    for(let i=0;i<12;i++)this.tree((i-5.5)*2.3,-17-(i%3)*.8,2.8+(i%4)*.8);
    // A cabin, trail flags and a foreground fort anchor the play area in the landscape.
    this.part(p,'box','#9d6950',-5.4,.75,-6,2.25,1.5,1.75);
    const roof=this.part(p,'point','#fff2d9',-5.4,1.91,-6,1.98,1.2,1.56);roof.rotation.y=Math.PI/4;
    this.part(p,'box','#ffce61',-5,.86,-5.11,.48,.5,.04);
    this.part(p,'box','#6f5344',-5.88,.56,-5.1,.48,1,.04);
    for(const x of [-4.8,4.8]){
      this.part(p,'ring','#84694d',x,1.52,-1,.04,3.02,.04);
      this.part(p,'box',t.accent,x+.37,2.72,-1,.72,.41,.045,-.06);
    }
    for(let i=0;i<14;i++)this.part(p,'orb',i%2?'#d5e7e4':'#eff3e8',(i%2?1:-1)*(3.9+(i%4)*1.25),.09,-(i%5)*2.7,1.15,.26,.76);
    for(let i=0;i<18;i++){
      const z=5.35-i*.41,x=-1.35+Math.sin(i*.29)*.39+(i%2?.12:-.12);
      const track=this.part(p,'orb','#bbd2da',x,.021,z,.09,.01,.17);track.rotation.y=.23*Math.sin(i);
    }
    this.wall(p,0,-.1,5.9,17);
    this.batch(p);
  }
  critter(c,i){
    const g=new T.Group();this.scene.add(g);
    const add=(shape,col,x,y,z,sx,sy,sz,rot=0)=>this.part(g,shape,col,x,y,z,sx,sy,sz,rot);
    add('orb',c.coat,0,.77,0,.48,.59,.36);
    for(const side of [-1,1]){
      add('orb',c.coat,side*.43,.86,.02,.18,.31,.2,side*.5);
      add('orb',c.fur,side*.52,.76,.14,.17,.17,.17);
    }
    add('orb','#fffcef',.53,.89,.22,.17,.17,.17);
    add('orb',c.fur,0,1.51,0,.54,.49,.44);
    for(const s of [-1,1]){
      if(i===0){
        add('point',c.fur,s*.34,1.99,-.015,.23,.55,.2,-s*.18);
        add('point','#593f39',s*.354,2.03,.092,.123,.32,.08,-s*.18);
      }else if(i===1){
        add('orb',c.fur,s*.22,2.13,0,.13,.43,.13,-s*.12);
        add('orb','#dca9a5',s*.224,2.14,.091,.071,.30,.06,-s*.12);
      }else{
        add('orb',c.fur,s*.39,1.88,-.02,.2,.205,.14);
        add('orb','#795747',s*.39,1.89,.075,.112,.12,.06);
      }
      add('orb',c.face,s*.19,1.38,.30,.253,.158,.16,-s*.16);
      add('orb','#2c3130',s*.205,1.57,.39,.051,.065,.045);
      add('orb','#fffdf0',s*.205-.012,1.594,.429,.014,.015,.012);
    }
    add('orb','#443934',0,1.45,.483,.075,.052,.045);
    add('ring',c.scarf,0,1.105,.014,.402,.16,.32);
    add('box',c.scarf,.285,.914,.30,.154,.36,.085,.21);
    if(i!==1){
      add('orb',c.hat,0,1.885,-.015,.379,.218,.332,.09);
      add('ring',c.hat,0,1.836,-.012,.421,.10,.357,.08);
      add('flake',c.scarf,-.043,2.12,-.026,.119,.12,.115);
    }
    this.batch(g);return {group:g,baseX:0,hit:0};
  }
  resize(){
    const w=this.container.clientWidth,h=this.container.clientHeight;if(!w||!h)return;
    this.width=w;this.height=h;
    this.camera.aspect=w/h;this.camera.fov=w/h<.8?51:39;this.camera.updateProjectionMatrix();
    const distance=Math.max(8,3.55/(Math.tan(this.camera.fov*Math.PI/360)*this.camera.aspect));
    const halfH=Math.tan(this.camera.fov*Math.PI/360)*1.8,halfW=halfH*this.camera.aspect;
    this.hand.scale.setScalar(Math.min(halfH,halfW)*.79);this.hand.position.set(halfW*.54,-halfH*.73,-1.8);
    this.handRest=this.hand.position.y;
    this.distance=distance;this.camera.position.set(0,2.54,distance);this.camera.lookAt(0,1.27,0);this.camera.updateMatrixWorld();
    const spread=Math.min(4.25,Math.tan(this.camera.fov*Math.PI/360)*distance*this.camera.aspect*.62);
    this.actors.forEach((a,i)=>{
      a.baseX=(i-1)*spread;a.group.position.set(a.baseX,0,i===1?-1.25:.15);
      this.forts[i].position.set(a.baseX,0,a.group.position.z+.62);
    });
    if(this.renderer)this.renderer.setSize(w,h,false);
    else{this.canvas.width=w;this.canvas.height=h;}
    this.render();
  }
  center(i){return this.actors[i].group.position.clone().add(v(0,1.53,.19));}
  screen(point){
    const p=point.clone().project(this.camera);
    return {x:(p.x+1)*this.width/2,y:(1-p.y)*this.height/2};
  }
  shoot(i,point){
    let end;
    if(i!==null)end=this.center(i);
    else{
      const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(point.x/this.width*2-1,1-point.y/this.height*2),this.camera);
      end=v();ray.ray.intersectPlane(new T.Plane(v(0,0,1),0),end);
    }
    const start=this.camera.position.clone().add(v(.32,-.61,-.9));
    this.shot={start,end,elapsed:0,duration:.40,target:i};this.ball.visible=true;this.ball.position.copy(start);
    this.render();
  }
  duck(){
    if(this.cooldown>0)return false;
    this.duckTime=1.85;this.cooldown=2.45;return true;
  }
  resetAttack(){
    this.attackTimer=4.5-(this.trail.grade-4)*.4;this.warning=0;this.inbound=null;this.returnBall.visible=false;
    this.duckTime=this.cooldown=0;
  }
  burst(at){
    this.burstTime=.42;
    this.specks.forEach((p,i)=>{
      p.mesh.visible=true;p.mesh.position.copy(at);
      p.vel.set(Math.cos(i*2.4)*(1+i%3),1.4+(i%4),Math.sin(i*2.4)*1.6);
    });
  }
  advanceBall(obj,mesh,dt,arc){
    obj.elapsed+=dt;const t=Math.min(1,obj.elapsed/obj.duration);
    mesh.position.lerpVectors(obj.start,obj.end,t);mesh.position.y+=4*t*(1-t)*arc;
    return t===1;
  }
  update(dt){
    this.time+=dt;this.cooldown=Math.max(0,this.cooldown-dt);this.duckTime=Math.max(0,this.duckTime-dt);
    const duck=this.duckTime>0;
    this.camera.position.y=T.MathUtils.damp(this.camera.position.y,duck?1.04:2.54,12,dt);
    this.camera.lookAt(0,duck?.9:1.27,0);this.camera.updateMatrixWorld();
    this.actors.forEach((a,i)=>{
      a.hit=Math.max(0,a.hit-dt);
      if(!this.reduced){a.group.position.x=a.baseX+Math.sin(this.time*(.92+i*.15)+i)*.35;a.group.rotation.y=.13*Math.sin(this.time+i);}
      a.group.position.y=(this.reduced?0:.035*Math.sin(this.time*2.5+i))-.4*Math.sin(a.hit/.5*Math.PI);
      a.group.rotation.z=a.hit*.31;
    });
    this.events.duckState(duck,this.cooldown);
    if(this.burstTime>0){
      this.burstTime-=dt;
      for(const p of this.specks){p.mesh.position.addScaledVector(p.vel,dt);p.vel.y-=8*dt;p.mesh.visible=this.burstTime>0;}
    }
    if(this.shot && this.advanceBall(this.shot,this.ball,dt,.58)){
      const target=this.shot.target;
      const hit=target!==null&&this.ball.position.distanceTo(this.center(target))<.86;
      if(hit)this.actors[target].hit=.5;
      this.burst(this.ball.position);this.shot=null;this.ball.visible=false;
      this.events.landed(hit);
      if(!this.events.active())return;
    }
    if(this.inbound){
      if(this.advanceBall(this.inbound,this.returnBall,dt,.65)){
        this.inbound=null;this.returnBall.visible=false;
        this.events.incoming(duck);this.attackTimer=4.7-(this.trail.grade-4)*.5;
      }
    }else if(this.warning>0){
      this.warning-=dt;
      if(this.warning<=0){
        this.inbound={start:this.center(this.attacker),end:v(0,2.37,this.distance-.25),duration:.72,elapsed:0};
        this.returnBall.visible=true;this.returnBall.position.copy(this.inbound.start);
      }
    }else{
      this.attackTimer-=dt;
      if(this.attackTimer<=0){this.attacker=Math.floor(Math.random()*3);this.warning=.88;this.events.warn(names[this.attacker]);}
    }
    this.events.tick(dt);
  }
  render(){
    this.hand.visible=this.events.active();this.heldBall.visible=this.events.hasAmmo();
    const recoil=this.shot?Math.sin(this.shot.elapsed/this.shot.duration*Math.PI):0;
    this.hand.rotation.z=this.reduced?0:.5*recoil;
    this.hand.position.y=this.handRest+(this.reduced?0:recoil*.10);
    this.scene.updateMatrixWorld();this.camera.updateMatrixWorld();
    if(this.renderer)this.renderer.render(this.scene,this.camera);else this.drawFallback();
    this.badges.forEach((b,i)=>{
      const pos=this.screen(this.center(i).add(v(0,i===1?1.15:.87,0)));
      b.style.transform='translate('+Math.round(pos.x-22)+'px,'+Math.round(pos.y-22)+'px)';
    });
  }
  drawFallback(){
    const c=this.ctx,w=this.width,h=this.height;c.clearRect(0,0,w,h);
    c.fillStyle='#dbe9e5';c.beginPath();c.ellipse(w*.5,h*1.15,w*1.25,h*.62,0,0,Math.PI*2);c.fill();
    const oval=(x,y,rx,ry,color)=>{c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();};
    this.actors.forEach((a,i)=>{
      const p=this.screen(this.center(i)),b=this.screen(this.center(i).add(v(0,-1,0))),s=Math.abs(b.y-p.y);
      c.save();c.translate(p.x,p.y);c.scale(s,s);const col=palettes[i];
      oval(0,.72,.5,.6,col.coat);
      for(const side of [-1,1]){
        if(i===0){c.fillStyle=col.fur;c.beginPath();c.moveTo(side*.53,-.2);c.lineTo(side*.4,-.84);c.lineTo(side*.1,-.35);c.fill();}
        else oval(side*.31,-.48,i===1?.12:.19,i===1?.54:.20,col.fur);
      }
      oval(0,0,.54,.47,col.fur);oval(0,.14,.37,.21,col.face);
      for(const side of [-1,1])oval(side*.19,-.04,.05,.066,'#26392d');
      oval(0,.09,.08,.055,'#41362e');c.fillStyle=col.scarf;c.fillRect(-.37,.41,.74,.14);
      c.fillStyle='#b8d2d9';c.fillRect(-1.03,.87,2.06,.54);
      for(let j=0;j<3;j++){c.fillStyle='#f4f6e9';c.fillRect(-1.04+.7*j,.72,.67,.26);}
      c.restore();
    });
    for(const ball of [this.ball,this.returnBall,...this.specks.map(x=>x.mesh)])if(ball.visible){
      const p=this.screen(ball.position),r=this.screen(ball.position.clone().add(v(ball.scale.x,0,0)));
      oval(p.x,p.y,Math.max(2,r.x-p.x),Math.max(2,r.x-p.x),'#fffbee');
    }
  }
  dispose(){
    cancelAnimationFrame(this.frame);this.resizeObserver.disconnect();this.canvas.removeEventListener('pointerdown',this.pointer);
    this.scene.traverse(obj=>{if(obj.isInstancedMesh)obj.dispose();});
    for(const geo of Object.values(this.geos))geo.dispose();
    for(const mat of this.materials.values())mat.dispose();
    if(this.renderer){this.renderer.dispose();this.renderer.forceContextLoss();}
    this.container.replaceChildren();this.markers.replaceChildren();
  }
}
