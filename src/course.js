// Arcade distances are local to a course. Wind is sampled once for each release.
export const throws = {
  quick: { duration: .43, lift: .28, drift: .12 },
  lob: { duration: .83, lift: 3.35, drift: .41 }
};

export function ballPosition(shot, progress, output) {
  const t = Math.max(0, Math.min(1, progress));
  const style = throws[shot.style];
  output.x = shot.start.x + (shot.end.x-shot.start.x)*t + shot.wind*style.drift*t*t;
  output.y = shot.start.y + (shot.end.y-shot.start.y)*t + 4*style.lift*t*(1-t);
  output.z = shot.start.z + (shot.end.z-shot.start.z)*t;
  return output;
}

export const returnFlight = .67;
export const windupTime = grade => 1.26-(grade-4)*.10;
// A player who responds on the first visible warning stays covered through arrival.
export const duckHold = grade => windupTime(grade) + returnFlight + .22;

export function crosswind(time, grade) {
  return (.28 + .25*(grade-4)) * (Math.sin(time*.27+.8) + .42*Math.sin(time*.57-1));
}

function smooth(a,b,x) {
  const t = Math.max(0, Math.min(1,(x-a)/(b-a)));
  return t*t*(3-2*t);
}

export function opponentPose(i, time, grade) {
  const cycle = 6.4 + i*.81;
  const pace = 1 + (grade-4)*.11;
  const phase = (time*pace + i*2.38) % cycle;
  const cover = smooth(.68,1.05,phase) * (1-smooth(2.28,2.72,phase));
  const run = 1-cover;
  const travel = Math.sin((time*pace+i*2.1)*(i===1?.69:1.05));
  const stride=Math.cos((time*pace+i*2.1)*(i===1?.69:1.05))*run;
  return { cover, offset: travel * run * (i===1?.61:1.0), stride, step: Math.sin(time*pace*8+i)*run };
}

// Sweep the whole step so lower frame rates cannot skip the thin cover or a player.
export function crossing(previous, next, z) {
  if (previous.z < z || next.z > z || previous.z === next.z) return null;
  const t=(previous.z-z)/(previous.z-next.z);
  return { x:previous.x+(next.x-previous.x)*t, y:previous.y+(next.y-previous.y)*t };
}

export function firstContact(previous,next,opponents,forts) {
  let nearest=null;
  for(const fort of forts) {
    const p=crossing(previous,next,fort.z);
    if(p && Math.abs(p.x-fort.x)<fort.width/2+.055 && p.y<fort.height+.04 && (!nearest||fort.z>nearest.z))
      nearest={kind:'cover',z:fort.z,point:p};
  }
  for(const a of opponents) {
    const p=crossing(previous,next,a.z);
    if(!p || (nearest && nearest.z>=a.z))continue;
    const distance=((p.x-a.x)/a.radius)**2 + ((p.y-a.y)/a.halfHeight)**2;
    if(distance<=1)nearest={kind:'tag',target:a.index,z:a.z,point:p};
  }
  return nearest;
}
