import * as T from '../vendor/three.module.min.js';
import { Mountain } from './mountain.js';
import { throws, ballPosition, crosswind, opponentPose, firstContact, returnFlight, windupTime, duckHold } from './course.js';

const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const names=['Riley','Alex','Kai'];
const number=(n)=>String(n+1);
export class Arena {
  constructor(container,markers,trail,events,art) {
    Object.assign(this,{container,markers,trail,events,art});
    this.scene=new T.Scene();this.camera=new T.PerspectiveCamera(41,1,.09,95);
    this.canvas=document.createElement('canvas');
    container.style.setProperty('--panorama','url("'+art.panorama.src+'")');
    container.append(this.canvas);
    try{
      this.renderer=new T.WebGLRenderer({canvas:this.canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
      this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));this.renderer.setClearColor(0,0);
      this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFSoftShadowMap;this.renderer.shadowMap.autoUpdate=false;
    }catch{
      this.canvas.remove();this.canvas=document.createElement('canvas');container.append(this.canvas);
      this.ctx=this.canvas.getContext('2d');
    }
    this.canvas.setAttribute('aria-label','Snowball court. Tap a player to throw or use keys 1 through 3.');
    this.world=new Mountain(this.scene,art,trail);
    this.actors=names.map((_,i)=>this.world.athlete(i));
    const depths=[[.12,-1.64,-.58],[-.66,-2.19,.15],[-1.30,.05,-1.98]][trail.grade-4];
    this.forts=this.actors.map((a,i)=>{
      a.z=depths[i];const [width,height,depth]=this.world.bankSizes[i];
      return {x:0,z:a.z+1.04,width:width*.96,height,depth};
    });
    this.badges=names.map((name,i)=>{
      const b=document.createElement('button');b.className='marker';b.innerHTML='<span><b>'+number(i)+'</b>'+name+'</span><small></small>';
      b.addEventListener('click',()=>events.aim(i));markers.append(b);return b;
    });
    this.glove=document.createElement('img');this.glove.className='glove';this.glove.src=art.glove.src;this.glove.alt='';container.append(this.glove);
    this.impact=document.createElement('div');this.impact.className='impact';this.impact.hidden=true;container.append(this.impact);
    this.trailDust=Array.from({length:4},(_,i)=>this.ballMesh(.045-i*.008));
    this.ball=this.ballMesh(.125);this.returnBall=this.ballMesh(.139);
    this.specks=Array.from({length:22},(_,i)=>({mesh:this.ballMesh(.026+(i%5)*.013),velocity:vec()}));
    this.rear=vec();this.time=0;this.duckTime=0;this.cooldown=0;this.lane=0;this.style='quick';
    this.attackTimer=2.65;this.warning=0;this.attacker=-1;this.attackCount=0;this.burstTime=0;this.recovery=0;this.wind=0;
    this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(container);
    this.pointer=e=>{
      if(e.button!==0||!events.canShoot())return;
      const r=this.canvas.getBoundingClientRect();
      events.aim(null,{x:e.clientX-r.left,y:e.clientY-r.top,touch:e.pointerType==='touch'});
    };
    this.canvas.addEventListener('pointerdown',this.pointer);
    this.resize();this.prev=performance.now();
    const frame=now=>{
      const dt=Math.min(.075,(now-this.prev)/1000);this.prev=now;
      if(!this.paused&&events.active()){this.update(dt);this.render();}
      this.frame=requestAnimationFrame(frame);
    };
    this.frame=requestAnimationFrame(frame);
  }
  ballMesh(radius){
    const m=new T.Mesh(this.world.orb,this.world.snow);
    m.scale.setScalar(radius);m.visible=false;this.scene.add(m);return m;
  }
  resize(){
    const w=this.container.clientWidth,h=this.container.clientHeight;if(!w||!h)return;
    this.width=w;this.height=h;
    this.camera.aspect=w/h;this.camera.fov=w/h<.85?46:38;this.camera.updateProjectionMatrix();
    const tan=Math.tan(this.camera.fov*Math.PI/360);
    this.distance=Math.max(7.35,3.44/(tan*this.camera.aspect));
    const spread=Math.min(4.1,tan*this.distance*this.camera.aspect*.61);
    this.actors.forEach((a,i)=>{
      a.baseX=(i-1)*spread;this.forts[i].x=a.baseX;
      this.world.forts[i].position.set(a.baseX,0,this.forts[i].z-.27);
    });
    this.world.front.position.set(0,-.09,this.distance-3.1);
    this.camera.position.set(this.lane*1.14,2.23,this.distance);
    this.updateCamera(1);this.updatePlayers(0);
    if(this.renderer){this.renderer.setSize(w,h,false);this.renderer.shadowMap.needsUpdate=true;}
    else{this.canvas.width=w;this.canvas.height=h;}
    this.render();
  }
  updateCamera(dt){
    const p=this.camera.position;
    p.x=T.MathUtils.damp(p.x,this.lane*1.14,8,dt);
    p.y=T.MathUtils.damp(p.y,this.duckTime>0?.96:2.23,13,dt);
    this.camera.lookAt(p.x*.48,this.duckTime>0?.95:1.14,-.2);this.camera.updateMatrixWorld();
    this.container.style.setProperty('--parallax',(-p.x*6).toFixed(1)+'px');
  }
  center(i){
    const a=this.actors[i],p=a.mesh.position;
    return vec(p.x,p.y+1.32*a.mesh.scale.y,a.z);
  }
  screen(world){
    const p=world.clone().project(this.camera);return {x:(p.x+1)*this.width/2,y:(1-p.y)*this.height/2};
  }
  updatePlayers(dt){
    for(const a of this.actors){
      a.hit=Math.max(0,a.hit-dt);
      const pose=opponentPose(a.index,this.time,this.trail.grade);
      a.windup=a.index===this.attacker && this.warning>0;
      const releasing=a.index===this.attacker && this.recovery>0;
      const desired=(a.windup||releasing)?0:Math.max(pose.cover,Math.min(1,a.hit*2.5));
      a.cover=dt?T.MathUtils.damp(a.cover,desired,12,dt):desired;
      const x=a.baseX+pose.offset*(a.windup?.17:1);
      const p=a.mesh.position;
      p.x=dt?T.MathUtils.damp(p.x,x,10,dt):x;
      p.y=-.035-a.cover*.46+(this.reduced?0:.028*Math.abs(pose.step));
      p.z=a.z;a.mesh.scale.y=1-a.cover*.27;
      a.frame=releasing?3:a.windup?1:a.cover<.38 && Math.abs(pose.stride)>.48?2:0;
      a.mesh.scale.x=a.frame===2&&pose.stride<0?-1:1;
      a.mesh.rotation.z=this.reduced?0:pose.step*.018+Math.min(.5,a.hit)*.095;
      a.mesh.rotation.y=Math.atan2(this.camera.position.x-p.x,this.camera.position.z-a.z)*.74;
      this.world.pose(a);
    }
  }
  shoot(target,point){
    let end;
    if(target!==null)end=this.center(target);
    else{
      // Use the closest opponent's depth, while preserving the actual point of aim.
      let depthTarget=0,nearest=Infinity;
      this.actors.forEach((a,i)=>{
        const s=this.screen(this.center(i)),d=Math.hypot(s.x-point.x,(s.y-point.y)*.6);
        if(d<nearest){nearest=d;depthTarget=i;}
      });
      const ray=new T.Raycaster();
      ray.setFromCamera(new T.Vector2(point.x/this.width*2-1,1-point.y/this.height*2),this.camera);
      end=vec();ray.ray.intersectPlane(new T.Plane(vec(0,0,1),-this.actors[depthTarget].z),end);
      if(point.touch&&nearest<19)end.lerp(this.center(depthTarget),.32);
    }
    end.z-=.09;
    const start=this.camera.localToWorld(vec(.30,-.26,-.68));
    this.shot={start,end,style:this.style,wind:this.wind,elapsed:0};
    this.ball.visible=true;this.ball.position.copy(start);this.render();
  }
  switchStyle(){this.style=this.style==='quick'?'lob':'quick';this.events.fieldState(this);}
  step(direction){
    const next=T.MathUtils.clamp(this.lane+direction,-1,1);
    if(next===this.lane)return false;
    this.lane=next;this.events.fieldState(this);return true;
  }
  duck(){if(this.cooldown>0)return false;this.duckTime=duckHold(this.trail.grade);this.cooldown=this.duckTime+.64;return true;}
  resupply(){
    // Keep attack progress across questions. Give a returning player time to read the warning.
    if(this.inbound)this.inbound.elapsed=0;
    if(this.warning>0)this.warning=Math.max(.85,this.warning);
    this.events.fieldState(this);this.render();
  }
  spray(at){
    this.burstTime=.47;
    this.specks.forEach((s,i)=>{
      s.mesh.visible=true;s.mesh.position.copy(at);
      s.velocity.set(Math.cos(i*2.44)*(1+i%3),1.6+i%4,Math.sin(i*2.44)*1.8);
    });
  }
  hitboxes(){
    return this.actors.map((a,i)=>{
      const p=this.center(i);
      return {index:i,x:p.x,y:p.y-.18*a.mesh.scale.y,z:a.z,radius:.56,halfHeight:.90*a.mesh.scale.y};
    });
  }
  updateShot(dt){
    const shot=this.shot;
    shot.elapsed+=dt;const t=Math.min(1,shot.elapsed/throws[shot.style].duration);
    this.trailDust.forEach((m,i)=>{
      const age=t-(i+1)*.035;m.visible=age>0;
      if(m.visible)ballPosition(shot,age,m.position);
    });
    this.rear.copy(this.ball.position);
    ballPosition(shot,t,this.ball.position);
    const hit=firstContact(this.rear,this.ball.position,this.hitboxes(),this.forts);
    if(!hit&&t<1)return;
    let result=hit?.kind||'miss';
    if(hit){
      this.ball.position.set(hit.point.x,hit.point.y,hit.z);
      if(hit.kind==='tag'){
        this.actors[hit.target].hit=1.12;
        if(this.attacker===hit.target&&this.warning>0){
          result='counter';this.warning=0;this.attacker=-1;this.attackTimer=1.75;
        }
      }
    }
    this.spray(this.ball.position);this.shot=null;this.ball.visible=false;
    this.trailDust.forEach(m=>m.visible=false);
    this.impactAt=this.ball.position.clone();this.impactTime=1.05;
    this.impact.textContent={tag:'+1  TAG',counter:'+2  COUNTER',cover:'BLOCKED',miss:'WIDE'}[result];
    this.impact.dataset.hit=String(result==='tag'||result==='counter');
    if(result==='tag' && this.attackTimer>1.7)this.attackTimer-=.38;
    this.events.landed(result);
  }
  updateAttack(dt){
    if(this.inbound){
      const b=this.inbound;b.elapsed+=dt;
      const t=Math.min(1,b.elapsed/returnFlight);
      this.returnBall.position.lerpVectors(b.start,b.end,t);this.returnBall.position.y+=2.2*t*(1-t);
      if(t===1){
        const safe=this.duckTime>0||Math.abs(this.camera.position.x-b.end.x)>.58;
        this.inbound=null;this.returnBall.visible=false;this.events.incoming(safe);
        this.attackTimer=2.4-(this.trail.grade-4)*.30+Math.random()*.55;
      }
    }else if(this.warning>0){
      this.warning=Math.max(0,this.warning-dt);
      if(this.warning===0){
        this.recovery=.47;
        this.inbound={start:this.center(this.attacker).add(vec(-.31,.52,0)),end:vec(this.lockX,2.0,this.distance-.12),elapsed:0};
        this.returnBall.position.copy(this.inbound.start);this.returnBall.visible=true;
      }
    }else{
      this.attackTimer-=dt;
      if(this.attackTimer<=0){
        this.attacker=(this.attackCount+Math.floor(this.attackCount/3))%3;this.attackCount++;
        this.warning=windupTime(this.trail.grade);this.lockX=this.camera.position.x;
        this.events.warn(names[this.attacker]);
      }
    }
  }
  update(dt){
    this.time+=dt;this.impactTime=Math.max(0,(this.impactTime||0)-dt);this.wind=crosswind(this.time,this.trail.grade);
    this.duckTime=Math.max(0,this.duckTime-dt);this.cooldown=Math.max(0,this.cooldown-dt);this.recovery=Math.max(0,this.recovery-dt);
    this.updateCamera(dt);this.updatePlayers(dt);this.world.update(this.time,dt,this.wind,this.reduced);
    this.events.duckState(this.duckTime>0,this.cooldown);
    if(this.burstTime>0){
      this.burstTime-=dt;
      for(const s of this.specks){s.mesh.position.addScaledVector(s.velocity,dt);s.velocity.y-=9*dt;s.mesh.visible=this.burstTime>0;}
    }
    if(this.shot)this.updateShot(dt);
    if(!this.events.active())return;
    this.updateAttack(dt);this.events.tick(dt);this.events.fieldState(this);
  }
  render(){
    this.scene.updateMatrixWorld();this.camera.updateMatrixWorld();
    if(this.renderer)this.renderer.render(this.scene,this.camera);
    else this.drawFallback();
    this.impact.hidden=!this.impactTime||!this.events.active();
    if(!this.impact.hidden){
      const p=this.screen(this.impactAt);
      this.impact.style.left=p.x+'px';this.impact.style.top=(p.y-12-(1-this.impactTime)*16)+'px';this.impact.style.opacity=Math.min(1,this.impactTime*4);
    }
    this.glove.hidden=!this.events.active()||!this.events.hasAmmo()||!!this.shot;
    this.glove.style.transform='translateY('+(this.duckTime>0?24:0)+'%) rotate('+ (this.style==='lob'?-9:0)+'deg)';
    this.badges.forEach((b,i)=>{
      const a=this.actors[i],top=a.mesh.position.clone().add(vec(0,2.14*a.mesh.scale.y+.095,0));
      const p=this.screen(top);b.style.left=p.x+'px';b.style.top=p.y+'px';
      const state=this.attacker===i&&this.warning>0?'throwing':a.cover>.64?'cover':'open';
      if(b.dataset.state!==state){
        b.dataset.state=state;b.querySelector('small').textContent=state==='throwing'?'Windup':state==='cover'?'In cover':'';
        b.setAttribute('aria-label','Throw at '+names[i]+', '+state);
      }
    });
  }
  drawFallback(){
    const c=this.ctx,w=this.width,h=this.height;c.clearRect(0,0,w,h);
    // Project the same players, cover and projectiles when the device has no WebGL.
    const horizon=this.screen(vec(0,0,-20)).y;
    c.save();c.beginPath();c.rect(0,horizon,w,h-horizon);c.clip();
    c.fillStyle='#e5edf4';c.fillRect(0,horizon,w,h);
    c.globalAlpha=.57;const pattern=c.createPattern(this.art.powder,'repeat');
    pattern.setTransform(new DOMMatrix().scale(.38));c.fillStyle=pattern;c.fillRect(0,horizon,w,h);c.restore();
    const berm=(x,y,z,width,height)=>{
      const top=this.screen(vec(x,y+height,z)),bottom=this.screen(vec(x,y-.06,z)),side=this.screen(vec(x+width/2,y,z));
      const rx=Math.abs(side.x-bottom.x),ry=Math.max(2,bottom.y-top.y);
      const g=c.createLinearGradient(0,top.y,0,bottom.y);g.addColorStop(0,'#f3f7fb');g.addColorStop(.55,'#d6e2ee');g.addColorStop(1,'#a9bccf');c.fillStyle=g;
      c.beginPath();c.moveTo(bottom.x-rx,bottom.y);c.bezierCurveTo(bottom.x-rx,top.y+ry*.12,bottom.x-rx*.42,top.y,bottom.x,top.y);
      c.bezierCurveTo(bottom.x+rx*.88,top.y-ry*.09,bottom.x+rx,top.y+ry*.64,bottom.x+rx,bottom.y);c.closePath();c.fill();
    };
    for(const i of [1,0,2]){
      const a=this.actors[i],foot=this.screen(a.mesh.position),top=this.screen(a.mesh.position.clone().add(vec(0,2.2*a.mesh.scale.y,0)));
      const ah=foot.y-top.y,aw=ah/a.mesh.scale.y,cell=this.art.players.width/3;
      c.save();c.translate(foot.x,top.y);c.scale(a.mesh.scale.x,1);
      c.drawImage(a.frame<2?this.art.players:this.art.motion,i*cell,(a.frame%2)*cell,cell,cell,-aw/2,0,aw,ah);c.restore();
      const f=this.forts[i];berm(f.x,0,f.z,f.width,f.height);
    }
    berm(0,-.09,this.distance-3.1,10.5,.87);
    for(const m of [this.ball,this.returnBall,...this.specks.map(s=>s.mesh)])if(m.visible){
      const p=this.screen(m.position),edge=this.screen(m.position.clone().add(vec(m.scale.x,0,0)));
      const r=Math.max(1.4,Math.abs(edge.x-p.x));c.fillStyle='#fbfdff';c.strokeStyle='#a9bccd';c.beginPath();c.arc(p.x,p.y,r,0,Math.PI*2);c.fill();c.stroke();
    }
  }
  dispose(){
    cancelAnimationFrame(this.frame);this.resizeObserver.disconnect();this.canvas.removeEventListener('pointerdown',this.pointer);
    this.world.dispose();if(this.renderer){this.renderer.dispose();this.renderer.forceContextLoss();}
    this.container.replaceChildren();this.markers.replaceChildren();
  }
}
