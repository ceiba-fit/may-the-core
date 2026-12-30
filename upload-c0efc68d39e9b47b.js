// Stick figures and the workout plan. Angles: 0 = down, 90 = right (the way the figure faces), 180 = up.
const L = {torso:52, ua:28, fa:26, th:40, sh:38, foot:12};
const R = Math.PI/180;
const add = (p,a,len) => [p[0]+Math.sin(a*R)*len, p[1]+Math.cos(a*R)*len];
function ik(a, b, l1, l2, bend){ // joint between a and b
  let dx=b[0]-a[0], dy=b[1]-a[1], d=Math.hypot(dx,dy);
  d=Math.max(Math.abs(l1-l2)+.01, Math.min(l1+l2-.01, d));
  const base=Math.atan2(dy,dx), k=Math.acos((l1*l1+d*d-l2*l2)/(2*l1*d));
  const c1=[a[0]+l1*Math.cos(base+k), a[1]+l1*Math.sin(base+k)];
  const c2=[a[0]+l1*Math.cos(base-k), a[1]+l1*Math.sin(base-k)];
  if(bend==='up') return c1[1]<c2[1]?c1:c2;
  if(bend==='left') return c1[0]<c2[0]?c1:c2;
  return c1[1]>c2[1]?c1:c2;
}
const stand = {t:180, a1:[4,8], l1:[0,0,90]};
function solve(p, front, anchor){
  const t=p.t??180, hip=[0,0], neck=add(hip,t,L.torso), head=add(neck,p.h??t,15);
  const out={hip,neck,head};
  const side=[1,-1];
  [1,2].forEach(n=>{
    const s=front?side[n-1]:1;
    const sh = front ? [neck[0]+s*12, neck[1]+5] : add(neck,t+180,4);
    const hp = front ? [hip[0]+s*7, hip[1]] : hip.slice();
    const leg = p['l'+n] ?? p.l1 ?? stand.l1, arm = p['a'+n] ?? p.a1 ?? stand.a1;
    let knee, ankle, toe;
    if(leg.to){ ankle=leg.to; knee=null; } else {
      knee=add(hp, s*leg[0], L.th); ankle=add(knee, s*leg[1], L.sh);
    }
    const fa = leg.to ? (leg.foot??-90) : (leg[2] ?? (front?60:90));
    out['s'+n]=sh; out['h'+n]=hp; out['k'+n]=knee; out['f'+n]=ankle;
    out['fa'+n]=s*fa; out['arm'+n]=arm; out['s_'+n]=s; out['leg'+n]=leg;
  });
  // where does the body sit
  let shift;
  if(p.hip){ shift=[p.hip[0], p.hip[1]]; }
  const move = d => ['hip','neck','head','s1','s2','h1','h2','k1','k2','f1','f2'].forEach(k=>{ if(out[k]) out[k]=[out[k][0]+d[0], out[k][1]+d[1]]; });
  if(shift){
    // targets given for the feet are already in ground coordinates
    ['hip','neck','head','s1','s2','h1','h2'].forEach(k=>out[k]=[out[k][0]+shift[0], out[k][1]+shift[1]]);
    [1,2].forEach(n=>{ if(!out['leg'+n].to){ out['k'+n]=[out['k'+n][0]+shift[0], out['k'+n][1]+shift[1]]; out['f'+n]=[out['f'+n][0]+shift[0], out['f'+n][1]+shift[1]]; } });
    [1,2].forEach(n=>{ if(out['leg'+n].to) out['k'+n]=ik(out['h'+n], out['f'+n], L.th, L.sh, 'up'); });
  } else {
    const toeOf = n => add(out['f'+n], out['fa'+n], L.foot);
    const an = anchor || 'f1';
    const pt = an==='toe1' ? toeOf(1) : an==='f2' ? out.f2 : out.f1;
    const want = an==='toe1' ? [12,0] : an==='f2' ? [front?-9:0, 0] : [front?9:0, 0];
    move([want[0]-pt[0], want[1]-pt[1]]);
  }
  [1,2].forEach(n=>{
    const s=out['s_'+n], sh=out['s'+n], arm=out['arm'+n];
    let el, hand;
    if(arm.to){ hand=arm.to; el=ik(sh, hand, L.ua, L.fa, arm.bend||'down'); }
    else { el=add(sh, s*arm[0], L.ua); hand=add(el, s*arm[1], L.fa); }
    out['e'+n]=el; out['w'+n]=hand;
    out['t'+n]=add(out['f'+n], out['fa'+n], L.foot);
  });
  return out;
}
const lerp=(a,b,u)=>a+(b-a)*u;
function mix(a,b,u){
  if(a && b && typeof a==='object' && typeof b==='object' && Array.isArray(a)!==Array.isArray(b)) return u<.5?a:b;
  if(Array.isArray(a)) return a.map((v,i)=>mix(v,(b&&b[i]!==undefined)?b[i]:v,u));
  if(a && typeof a==='object'){ const o={}; new Set([...Object.keys(a),...Object.keys(b||{})]).forEach(k=>o[k]=mix(a[k]??b[k], b&&b[k]!==undefined?b[k]:a[k], u)); return o; }
  if(typeof a==='number') return lerp(a,b??a,u);
  return a;
}
const full = p => { const q={t:180,...p}; q.a1=q.a1??stand.a1; q.a2=q.a2??q.a1; q.l1=q.l1??stand.l1; q.l2=q.l2??q.l1; q.h=q.h??q.t; return q; };

function frameOf(ex, u){
  const p = mix(full(ex.A), full(ex.B), u);
  return solve(p, ex.front, ex.anchor);
}
function bounds(ex){
  if(ex._b) return ex._b;
  let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
  [0,.5,1].forEach(u=>{ const s=frameOf(ex,u);
    ['head','neck','hip','e1','e2','w1','w2','k1','k2','f1','f2','t1','t2'].forEach(k=>{const [x,y]=s[k]; const r=k==='head'?11:5; x0=Math.min(x0,x-r); x1=Math.max(x1,x+r); y0=Math.min(y0,y-r); y1=Math.max(y1,y+r);});
  });
  (ex.props||[]).forEach(pr=>{ if(pr.wall!==undefined){x0=Math.min(x0,pr.wall-6); x1=Math.max(x1,pr.wall+6);} if(pr.seat){x0=Math.min(x0,pr.seat[0]-4); x1=Math.max(x1,pr.seat[1]+4);} });
  return ex._b={x0,x1,y0,y1};
}
const COL={ink:'var(--fig)', far:'var(--fig-far)', prop:'var(--prop)', floor:'var(--line)', accent:'var(--accent)'};
// drawing as a list of primitives, used for both the page (SVG) and the documents (PDF)
function prims(ex, u){
  const s=frameOf(ex,u), b=bounds(ex);
  const W=Math.max(190, b.x1-b.x0+16), H=Math.max(182, b.y1-b.y0+20);
  const cx=(b.x0+b.x1)/2, bottom=Math.max(b.y1, 5)+8;
  const vx=cx-W/2, vy=bottom-H, out=[];
  const f=n=>Math.round(n*10)/10;
  const line=(pts,c,w)=>out.push({k:'l',p:pts.map(p=>[f(p[0]),f(p[1])]),c,w});
  line([[vx+4,6],[vx+W-4,6]],'floor',2);
  (ex.props||[]).forEach(pr=>{
    if(pr.wall!==undefined) line([[pr.wall,5],[pr.wall,pr.top??-165]],'prop',6);
    if(pr.seat){ const [a,c,y]=pr.seat; line([[a,y],[c,y]],'prop',6); line([[a+4,y],[a+4,4]],'prop',4); line([[c-4,y],[c-4,4]],'prop',4); }
  });
  const arm=n=>line([s['s'+n],s['e'+n],s['w'+n]], n===2?'far':'ink', 7.5);
  const leg=n=>line([s['h'+n],s['k'+n],s['f'+n],s['t'+n]], n===2?'far':'ink', 9.5);
  if(ex.front){ leg(2); leg(1); line([s.h2,s.h1],'ink',10); line([s.hip,s.neck],'ink',13); line([s.s2,s.s1],'ink',9); arm(2); arm(1); }
  else { leg(2); arm(2); line([s.hip,s.neck],'ink',13); leg(1); arm(1); }
  out.push({k:'c',x:f(s.head[0]),y:f(s.head[1]),r:11,c:'ink'});
  if(ex.spin){ (ex.spin==='hands'?['w1','w2']:['f1']).forEach(n=>{const [x,y]=s[n]; out.push({k:'c',x:f(x+(n==='f1'?5:0)),y:f(y),r:14,c:'accent',ring:1});}); }
  return {vb:[f(vx),f(vy),f(W),f(H)], items:out};
}
function figure(ex, u, col=COL){
  const d=prims(ex,u);
  let o=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${d.vb.join(' ')}" role="img" aria-label="${ex.name}, position ${u<.5?1:2}">`;
  d.items.forEach(i=>{
    if(i.k==='l') o+=`<polyline points="${i.p.map(p=>p.join(',')).join(' ')}" fill="none" stroke="${col[i.c]}" stroke-width="${i.w}" stroke-linecap="round" stroke-linejoin="round"/>`;
    else if(i.ring) o+=`<circle cx="${i.x}" cy="${i.y}" r="${i.r}" fill="none" stroke="${col[i.c]}" stroke-width="2.5" stroke-dasharray="6 5"/>`;
    else o+=`<circle cx="${i.x}" cy="${i.y}" r="${i.r}" fill="${col[i.c]}"/>`;
  });
  return o+'</svg>';
}

// ---------- exercises ----------
const E={};
const ex=(id,name,how,easy,o)=>{E[id]={id,name,how,easy,...o};};
const seated={t:180,a1:[15,70],l1:[90,0,90]};
const chair=[{seat:[-58,-14,-32]}]; // feet at x=0, seat behind them
const rail=[{wall:54,top:-118}];
const lie={t:90,hip:[48,-7],a1:[-90,-90],l1:{to:[2,-3]}};
const flat={t:90,hip:[0,-7],a1:[-90,-90],l1:[-90,-90,180]};

ex('seatMarch','Seated march','Sit tall near the front of a chair or bed. Lift one knee a little, put it down, then the other.','Lift only the heel.',{props:chair,anchor:'f2',A:seated,B:{...seated,a1:[-20,60],a2:[40,80],l1:[112,8,95],l2:[90,0,90]}});
ex('ankle','Ankle circles','Sit tall and straighten one leg a little. Draw slow circles with your foot, both ways. Swap feet halfway.','Keep your heel on the floor and roll the foot gently.',{props:chair,anchor:'f2',spin:'foot',A:{...seated,l1:[80,45,140],l2:[90,0,90]},B:{...seated,l1:[80,45,50],l2:[90,0,90]}});
ex('toeSeat','Seated toe lifts','Sit tall, feet flat. Lift your toes and keep your heels down, then lower. Then lift your heels.','Smaller lifts.',{props:chair,anchor:'f2',A:seated,B:{...seated,l1:[90,0,145]}});
ex('armCircle','Arm circles','Arms out to the sides. Make small circles forward, then backward.','Sit down, or keep your arms lower.',{front:true,spin:'hands',A:{a1:[82,82],l1:[6,6]},B:{a1:[100,100],l1:[6,6]}});
ex('hugOpen','Open and hug','Open your arms wide, then wrap them around yourself. Swap which arm is on top.','Keep your elbows low.',{front:true,A:{a1:[92,92],l1:[6,6]},B:{a1:[30,-95],a2:[42,-95],l1:[6,6]}});
ex('slowMarch','Slow march','Walk on the spot and swing your arms. Put each foot down softly.','Hold the wall, or march sitting down.',{anchor:'f2',A:{a1:[4,10],l1:[0,0,90]},B:{a1:[-28,5],a2:[38,75],l1:[55,0,75],l2:[0,0,90]}});
ex('heelDig','Heel taps in front','Tap one heel on the floor in front of you, bring it back, then the other.','Hold the wall, or do it sitting down.',{anchor:'f2',A:{a1:[4,10]},B:{a1:[45,110],l1:[22,22,145],l2:[8,-10,90]}});
ex('sway','Side-to-side sway','Feet a bit wider than your hips. Move your weight slowly from one foot to the other.','Make the sway smaller and hold a chair.',{front:true,A:{a1:[45,-45],l1:[12,12]},B:{a1:[45,-45],l1:[0,0],l2:[23,23]}});

ex('sitStand','Sit to stand','Sit near the front of the bed or a chair. Lean forward, push through your heels and stand. Sit back slowly.','Sit on a higher surface and push with your hands.',{props:chair,A:{t:168,a1:[55,85],l1:[92,-6,90]},B:{t:180,a1:[70,95],l1:[0,0,90]}});
ex('miniSquat','Supported mini squat','Hold a desk or wall. Push your hips back and bend your knees a little, then stand. Heels stay down.','Bend even less. Stop before any knee pain.',{props:rail,A:{t:178,a1:{to:[48,-106]}},B:{t:160,a1:{to:[48,-106]},l1:[36,-18,90]}});
ex('kneeExt','Seated knee straighten','Sit tall. Straighten one knee slowly, squeeze the thigh, lower. Alternate legs.','Lift the foot only halfway.',{props:chair,anchor:'f2',A:seated,B:{...seated,l1:[90,82,165],l2:[90,0,90]}});
ex('hamCurl','Standing heel curl','Hold the wall. Bend one knee to bring the heel toward your bottom, lower, then the other.','Lift the heel only a little.',{props:rail,anchor:'f2',A:{a1:{to:[48,-106]}},B:{a1:{to:[48,-106]},l1:[0,-85,0],l2:[0,0,90]}});
ex('sideLeg','Side leg lift','Hold a wall or chair back. Lift one straight leg out to the side, lower slowly. Swap sides halfway.','Just slide the toe out along the floor.',{front:true,anchor:'f2',props:[{wall:-58,top:-118}],A:{a1:[20,20],a2:{to:[-54,-100]},l1:[3,3]},B:{a1:[20,20],a2:{to:[-54,-100]},l1:[30,30],l2:[3,3]}});
ex('kickBack','Standing leg kickback','Hold the wall. Squeeze your bottom and move one straight leg back. Swap sides halfway.','Just tap your toe behind you.',{props:rail,anchor:'f2',A:{a1:{to:[48,-106]}},B:{t:165,a1:{to:[48,-106]},l1:[-38,-42,35],l2:[0,0,90]}});
ex('calfRaise','Calf raises','Hold the wall. Rise onto the balls of both feet, then lower slowly. Keep your ankles straight, not rolling out.','Rise only a little and keep more weight on your hands.',{props:rail,anchor:'toe1',A:{a1:{to:[48,-106]},l1:[0,0,90]},B:{a1:{to:[48,-112]},l1:[0,0,42]}});
ex('toeRaise','Toe lifts at the wall','Lean your back on the wall, heels a step forward. Lift your toes toward your shins, then lower.','Do it sitting down.',{props:[{wall:-36}],A:{a1:[6,6],l1:[20,20,90]},B:{a1:[6,6],l1:[20,20,135]}});
ex('wallSit','Shallow wall slide','Back on the wall, feet forward. Slide down only a little, hold a moment, slide up.','Slide even less. Skip it if your knees complain.',{props:[{wall:-42}],A:{a1:[6,6],l1:[26,26,90]},B:{a1:[6,6],l1:[55,2,90]}});
ex('stepBack','Toe tap behind','Hold the wall. Reach one foot back and tap the toe, front knee soft. Return, then the other.','Make the step very small.',{props:rail,A:{a1:{to:[48,-106]}},B:{t:176,a1:{to:[48,-106]},l1:[12,-8,90],l2:[-30,-36,35]}});
ex('balance','Supported balance','Hold the wall. Lift one foot just off the floor and stand still. Swap halfway.','Keep that toe touching the floor.',{hold:true,props:rail,anchor:'f2',A:{a1:{to:[48,-106]}},B:{a1:{to:[48,-106]},l1:[22,-42,60],l2:[0,0,90]}});
ex('hinge','Hip hinge','Hands on hips, knees soft. Push your bottom back and tip your chest forward with a flat back. Stand up.','Tip only a little way.',{A:{a1:[-38,42]},B:{t:128,a1:[-45,35],l1:[12,-8,90]}});

ex('wallPush','Wall push-up','Hands on the wall at chest height. Bend your elbows to bring your chest closer, then push away.','Stand closer to the wall.',{props:[{wall:84}],A:{t:165,a1:{to:[80,-116]},l1:[-15,-15,90]},B:{t:152,a1:{to:[80,-116]},l1:[-28,-28,90]}});
ex('closePush','Narrow wall push-up','Hands close together on the wall, a bit lower. Keep your elbows near your ribs as you bend and push.','Stand closer to the wall.',{props:[{wall:84}],A:{t:165,a1:{to:[80,-102]},l1:[-15,-15,90]},B:{t:153,a1:{to:[80,-102]},l1:[-27,-27,90]}});
ex('wallPlank','Wall plank','Forearms on the wall, step your feet back. Keep a straight line, tighten your stomach and breathe.','Stand closer to the wall.',{hold:true,props:[{wall:78}],A:{t:178,a1:[60,178],l1:[-2,-2,90]},B:{t:158,a1:[63,180],l1:[-22,-22,90]}});
ex('taps','Wall shoulder taps','Hands on the wall. Lift one hand to touch the opposite shoulder, put it back, then the other. Hips stay still.','Stand closer to the wall.',{props:[{wall:84}],A:{t:165,a1:{to:[80,-116]},l1:[-15,-15,90]},B:{t:165,a1:[35,205],a2:{to:[80,-116]},l1:[-15,-15,90]}});
ex('press','Overhead reach','Sit or stand tall. Start with hands by your shoulders, reach up, then lower.','Reach only as high as is comfortable.',{props:chair,anchor:'f2',A:{...seated,a1:[25,165]},B:{...seated,a1:[165,178]}});
ex('chest','Palm press','Press your palms together hard in front of your chest, push them forward, then pull back. Keep breathing.','Press more gently.',{A:{a1:[10,125]},B:{a1:[72,100]}});
ex('sideRaise','Side arm raise','Arms by your sides. Raise them straight out to shoulder height, lower slowly.','Bend your elbows.',{front:true,A:{a1:[12,12],l1:[6,6]},B:{a1:[92,92],l1:[6,6]}});

ex('wPull','Arm pull-down','Reach up in a Y. Pull your elbows down toward your ribs and squeeze your shoulder blades.','Do it sitting, with a smaller reach.',{front:true,A:{a1:[152,158],l1:[6,6]},B:{a1:[52,168],l1:[6,6]}});
ex('angel','Wall angels','Back to the wall, elbows out and bent. Slide your arms up as far as is comfortable, then down.','Stand a little away from the wall.',{front:true,A:{a1:[88,178],l1:[6,6]},B:{a1:[148,172],l1:[6,6]}});
ex('row','Bent-over row','Knees soft, chest tipped forward, back flat. Pull your elbows back and squeeze between your shoulders.','Sit and lean forward a little.',{A:{t:132,a1:[8,8],l1:[14,-10,90]},B:{t:132,a1:[-78,12],l1:[14,-10,90]}});
ex('elbowPush','Wall elbow push-off','Lean your upper back away from a wall, elbows bent behind you. Push your elbows into the wall to move your body off it.','Keep your heels closer to the wall.',{props:[{wall:-54}],A:{t:195,a1:[-40,78],l1:[15,15,90]},B:{t:182,a1:[-40,78],l1:[3,3,90]}});
ex('wallBird','Arm and leg reach','Left hand on the wall. Reach your right arm up as your left leg goes back. Swap halfway.','Move only the leg or only the arm.',{props:rail,anchor:'f2',A:{a1:{to:[48,-106]}},B:{t:166,a1:{to:[48,-106]},a2:[150,155],l1:[-34,-36,35],l2:[0,0,90]}});
ex('backLift','Back lift on your front','Lie face down on the bed or floor, arms by your sides. Lift your chest a few centimetres, lower.','Lift only your head and shoulders a tiny bit.',{lying:true,A:{t:90,hip:[0,-7],a1:[-90,-90],l1:[-90,-90,-90]},B:{t:110,hip:[0,-7],a1:[-88,-88],l1:[-90,-90,-90]}});

ex('kneeLift','Standing knee crunch','Arms up. Lift one knee as you pull your elbows down toward it. Alternate.','Hold the wall with one hand, or sit down.',{anchor:'f2',A:{a1:[158,172]},B:{t:172,a1:[55,120],l1:[82,0,80],l2:[0,0,90]}});
ex('seatKnee','Seated knee lifts','Sit near the edge, hands on the seat, lean back a little. Lift your knees with a tight stomach, lower.','Lift one knee at a time.',{props:chair,anchor:'f2',A:{t:196,hip:[-38,-38],a1:[-8,0],l1:[90,0,90]},B:{t:200,hip:[-38,-38],a1:[-8,0],l1:[122,25,90]}});
ex('sideBend','Standing side bend','Feet apart. Slide one hand down your leg and reach the other arm over. Come up and change sides.','Keep both hands on your hips.',{front:true,A:{a1:[10,10],l1:[8,8]},B:{t:161,a1:[6,2],a2:[188,222],l1:[8,8]}});
ex('lyingMarch','Lying march','On your back, knees bent. Keep your stomach tight, lift one foot so the knee is over the hip, lower. Alternate.','Lift the foot just off the bed.',{lying:true,A:lie,B:{...lie,l1:[190,-90,-90],l2:{to:[2,-3]}}});
ex('deadBug','Opposite arm and heel','On your back, arms up, knees over hips. Reach one arm back while the opposite heel goes down. Alternate.','Move only the legs.',{lying:true,A:{t:90,hip:[0,-7],a1:[180,180],l1:[180,-90,180]},B:{t:90,hip:[0,-7],a1:[98,96],a2:[180,180],l1:[-128,-92,180],l2:[180,-90,180]}});
ex('bridge','Glute bridge','On your back, knees bent, feet flat. Squeeze your bottom and lift your hips, then lower slowly.','Lift only a little.',{lying:true,A:lie,B:{...lie,t:62,hip:[53,-31],a1:[-70,-90]}});
ex('heelSlide','Heel slides','On your back with legs straight. Slide one heel toward your bottom, then back out. Alternate.','Slide only part of the way.',{lying:true,A:flat,B:{t:90,hip:[0,-7],a1:[-90,-90],l1:{to:[-46,-4]},l2:[-90,-90,180]}});
ex('legRaise','Straight leg raise','On your back, one knee bent. Tighten the other thigh and lift that straight leg to knee height. Swap halfway.','Just tighten the thigh and lift the heel a little.',{lying:true,A:{t:90,hip:[0,-7],a1:[-90,-90],l1:[-90,-90,180],l2:{to:[-46,-3]}},B:{t:90,hip:[0,-7],a1:[-90,-90],l1:[-128,-128,180],l2:{to:[-46,-3]}}});
ex('sideLie','Side-lying leg lift','Lie on your side, lower arm under your head. Lift the top leg straight, lower. Swap sides halfway.','Lift only a few centimetres.',{lying:true,A:{t:90,hip:[0,-7],a1:[20,95],a2:[90,90],l1:[-90,-90,0],l2:[-90,-90,0]},B:{t:90,hip:[0,-7],a1:[20,95],a2:[90,90],l1:[-118,-118,-28],l2:[-90,-90,0]}});

ex('calfStretch','Calf stretch','Hands on the wall, one foot back with the heel down. Lean in until the calf stretches. Swap halfway.','Bring the back foot closer.',{hold:true,props:[{wall:62}],A:{a1:{to:[58,-112]}},B:{t:165,a1:{to:[58,-112]},l1:[26,-6,90],l2:[-20,-24,90]}});
ex('hamStretch','Seated hamstring stretch','Sit near the edge, one leg straight, heel down. Lean forward with a flat back. Swap halfway.','Lean less.',{hold:true,props:chair,anchor:'f2',A:seated,B:{t:148,a1:[30,50],l1:[62,62,160],l2:[90,0,90]}});
ex('chestOpen','Chest opener','Hands behind your lower back. Roll your shoulders back and lift your chest.','Hands on your hips, elbows back.',{hold:true,A:{a1:[4,8]},B:{t:184,a1:[-58,-6]}});
ex('cross','Shoulder stretch','Bring one arm across your chest and hold it with the other. Swap halfway.','Hold it lower.',{hold:true,front:true,A:{a1:[10,10],l1:[6,6]},B:{a1:[-72,-88],a2:[8,200],l1:[6,6]}});
ex('triceps','Back of arm stretch','Reach one hand down your back, gently guide the elbow with the other. Swap halfway.','Skip the helping hand.',{hold:true,front:true,A:{a1:[10,10],l1:[6,6]},B:{a1:[162,-28],a2:[142,-105],l1:[6,6]}});
ex('sideStretch','Side stretch','Reach one arm up and over to the side and hold. Swap halfway.','Do it sitting down.',{hold:true,front:true,A:E.sideBend.A,B:E.sideBend.B});
ex('kneeHug','Lying thigh hug','On your back. Hold behind one thigh and draw it gently toward you, only as far as your knee likes. Swap halfway.','Leave the other foot on the bed and pull less.',{hold:true,lying:true,A:lie,B:{...lie,a1:{to:[53,-29],bend:'down'},l1:[168,-72,-90],l2:{to:[2,-3]}}});
ex('breathe','Slow breathing','Breathe in as your arms float up, breathe out as they come down.','Sit down.',{front:true,A:{a1:[10,10],l1:[6,6]},B:{a1:[128,148],l1:[6,6]}});

const fists={a1:[25,150],a2:[12,158]};
const desk=[{seat:[80,128,-60]}];
ex('punches','Standing punches','Stand with one foot slightly ahead, fists up. Punch forward with one arm, then the other. Do not lock your elbow.','Punch slower, or sit down.',{A:{...fists,l1:[16,0,90],l2:[-16,-20,90]},B:{a1:[92,92],a2:[12,158],l1:[16,0,90],l2:[-16,-20,90]}});
ex('seatPunch','Seated punches','Sit tall near the front of the seat. Punch forward with one arm, then the other.','Punch slower.',{props:chair,anchor:'f2',A:{...seated,...fists},B:{...seated,a1:[92,92],a2:[12,158]}});
ex('stepReach','Side step and reach','Take a small step to the side and push both arms out. Step back in and go the other way.','Tap the toe out without moving your weight.',{front:true,anchor:'f2',A:{a1:[10,150],l1:[4,4]},B:{a1:[96,96],l1:[24,24],l2:[4,4]}});
ex('uppercut','Uppercut punches','Elbows by your ribs. Punch upward toward chin height with one arm, then the other.','Smaller, slower punches.',{A:{a1:[-12,92],a2:[2,112],l1:[14,0,90],l2:[-14,-16,90]},B:{a1:[62,165],a2:[2,112],l1:[14,0,90],l2:[-14,-16,90]}});
ex('chop','Standing wood chop','Hands together above one shoulder. Pull them down across your body to the opposite hip, stomach tight. Swap halfway.','Move from shoulder height to waist only.',{front:true,A:{a1:[138,152],a2:[-132,-112],l1:[10,10]},B:{a1:[-44,-36],a2:[48,42],l1:[10,10]}});
ex('curlUp','Small curl-up','On your back, knees bent. Lift your head and shoulders a little, hands sliding toward your knees, then lower.','Just lift your head.',{lying:true,A:{...lie,a1:[-80,-90]},B:{...lie,t:114,a1:[-76,-84]}});
ex('sidePlank','Wall side plank','Stand side-on, forearm on the wall, feet out a little. Keep a straight line and hold. Swap halfway.','Stand closer to the wall.',{hold:true,front:true,props:[{wall:89}],A:{t:164,a1:[100,180],a2:[40,-50],l1:[-16,-16],l2:[16,16]},B:{t:160,a1:[100,180],a2:[40,-50],l1:[-20,-20],l2:[20,20]}});
ex('deskPlank','Desk plank','Hands on the edge of a sturdy desk, feet back. Hold a straight line and keep breathing.','Use the wall instead.',{hold:true,props:desk,A:{t:145,a1:{to:[90,-64]},l1:[-35,-35,90]},B:{t:135,a1:{to:[90,-64]},l1:[-45,-45,90]}});
ex('deskPush','Desk push-up','Hands on the edge of a sturdy desk that will not slide. Bend your elbows to lower your chest, then push up.','Go back to the wall push-up.',{props:desk,A:{t:142,a1:{to:[90,-64]},l1:[-38,-38,90]},B:{t:128,a1:{to:[90,-64]},l1:[-52,-52,90]}});
ex('doubleKnee','Double knee lift','On your back, knees bent. Tighten your stomach and bring both knees over your hips, then lower one foot at a time.','Lift one leg at a time.',{lying:true,A:lie,B:{...lie,l1:[190,-90,-90]}});
ex('longBug','Long dead bug','On your back, arms up, knees over hips. Reach one arm back as the opposite leg straightens low. Alternate.','Keep the knee bent.',{lying:true,A:E.deadBug.A,B:{t:90,hip:[0,-7],a1:[98,96],a2:[180,180],l1:[-103,-103,180],l2:[180,-90,180]}});
ex('bridgeHold','Bridge hold','Lift your hips into a bridge and stay there, squeezing your bottom. Keep breathing.','Lower, rest, and lift again.',{hold:true,lying:true,A:lie,B:E.bridge.B});
ex('oneBridge','One-leg bridge','Bridge with one foot down and the other leg straight. Lift and lower slowly. Swap halfway.','Use both feet.',{lying:true,A:{...lie,l2:[-112,-112,180]},B:{...lie,t:62,hip:[53,-31],a1:[-70,-90],l2:[-108,-108,180]}});
ex('slowSit','Sit to stand, no hands','Arms across your chest. Stand up from the seat, then take three slow seconds to sit back down.','Use a higher seat or your hands.',{props:chair,A:{t:168,a1:[22,135],l1:[92,-6,90]},B:{t:180,a1:[22,135],l1:[0,0,90]}});
ex('squatHold','Mini squat hold','Hold a desk or wall. Sit your hips back only a little and hold still, heels down.','Stand higher. Stop before knee pain.',{hold:true,props:rail,A:E.miniSquat.A,B:E.miniSquat.B});
ex('superFwd','Back lift, arms forward','Lie face down with arms stretched ahead. Lift your chest and arms a few centimetres, then lower.','Keep your arms by your sides.',{lying:true,A:{t:90,hip:[0,-7],a1:[90,90],l1:[-90,-90,-90]},B:{t:108,hip:[0,-7],a1:[104,104],l1:[-90,-90,-90]}});

// ---------- the plan for 2027 ----------
const DAYNAMES=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const START=Date.UTC(2027,0,1), DAY=864e5;
const PHASES=[ // first week index, name, level, work seconds
 {from:0, name:'Start',      level:1, work:15, note:'Go slowly. Finishing gently is the goal.'},
 {from:6, name:'Build',      level:2, work:20, note:'A little more work, a little less rest.'},
 {from:17,name:'Strengthen', level:3, work:22, note:'Some stronger moves join in.'},
 {from:30,name:'Stronger',   level:3, work:25, note:'Longer work periods.'},
 {from:43,name:'Keep going', level:3, work:25, note:'Hold what you have built.'}];
const LV={sideLie:2,stepBack:2,wallSit:2,bridgeHold:2,squatHold:2,slowSit:3,oneBridge:3,closePush:2,taps:2,deskPush:3,wallBird:2,superFwd:3,deadBug:2,curlUp:2,sidePlank:2,deskPlank:3,doubleKnee:3,longBug:3,stepReach:2,uppercut:2};
const POOL={
 L:P('sitStand miniSquat hamCurl sideLeg kickBack calfRaise hinge bridge legRaise heelSlide sideLie stepBack wallSit bridgeHold squatHold slowSit oneBridge'),
 A:P('kneeExt calfRaise toeRaise legRaise heelSlide hamCurl miniSquat balance stepBack squatHold wallSit'),
 H:P('bridge hinge kickBack sideLeg bridgeHold oneBridge'),
 U:P('wallPush press chest sideRaise closePush taps deskPush'),
 B:P('wPull angel row elbowPush backLift wallBird superFwd'),
 C:P('seatKnee sideBend lyingMarch wallPlank kneeLift chop deadBug curlUp sidePlank deskPlank doubleKnee longBug'),
 K:P('slowMarch punches heelDig sway seatPunch hugOpen stepReach uppercut')};
function P(s){return s.split(' ');}
const FOCUS={ // by weekday, 0 = Sunday
 1:['Legs and hips','LLLCCK'], 2:['Chest, shoulders and arms','UUUCCK'], 3:['Stomach and core','CCCKKH'],
 4:['Knees and ankles','AAAACK'], 5:['Back and posture','BBBCCK'], 6:['Full body','LUBCCK'], 0:['Easy day','LUBCKK']};
const FAMILY=[P('bridge bridgeHold oneBridge'),P('miniSquat squatHold wallSit'),P('sitStand slowSit'),P('deadBug longBug'),P('punches seatPunch'),P('backLift superFwd'),P('wallPlank deskPlank')];
const WARMPOOL=P('seatMarch ankle toeSeat armCircle hugOpen sway heelDig slowMarch sideBend');
const SEATED=new Set(P('seatMarch ankle toeSeat seatPunch kneeExt press sitStand slowSit seatKnee hamStretch'));
const posture=i=>E[i].lying?2:SEATED.has(i)?1:0;
const order=ids=>ids.map((id,n)=>[posture(id),n,id]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(x=>x[2]);
function rng(seed){ return ()=>{ seed=(seed+0x6D2B79F5)|0; let t=Math.imul(seed^seed>>>15,1|seed); t=(t+Math.imul(t^t>>>7,61|t))^t; return ((t^t>>>14)>>>0)/4294967296; }; }
function program(){
  const r=rng(2027), days=[], used=new Set(), last={};
  const pick=a=>a[Math.floor(r()*a.length)];
  const same=(a,b)=>a.filter(x=>b.includes(x)).length;
  for(let n=0;n<365;n++){
    const d=new Date(START+n*DAY), wd=d.getUTCDay(), week=Math.floor(n/7);
    let pi=0; PHASES.forEach((p,i)=>{ if(week>=p.from) pi=i; });
    const ph=PHASES[pi], easy=wd===0;
    const level=easy?1:ph.level, work=easy?Math.max(15,(PHASES[Math.max(0,pi-1)].work)):ph.work;
    const [focus,recipe]=FOCUS[wd];
    let best=null, bestScore=1e9;
    for(let tries=0, good=0; tries<3000 && good<40; tries++){
      const c=[];
      for(const slot of recipe){
        const opts=POOL[slot].filter(i=>(LV[i]||1)<=level && !c.includes(i) && !FAMILY.some(f=>f.includes(i)&&c.some(x=>f.includes(x))));
        if(!opts.length) break; c.push(pick(opts));
      }
      if(c.length!==6) continue;
      if(c.filter(i=>E[i].lying).length>3) continue;
      const key=[...c].sort().join();
      if(used.has(key)) continue;
      if(days[n-1] && same(c,days[n-1].circuit)>2) continue;
      if(days[n-7] && same(c,days[n-7].circuit)>3) continue;
      good++;
      // prefer moves not seen lately, and newer (stronger) ones once allowed
      const score=c.reduce((t,i)=>t+Math.max(0,15-(n-(last[i]??-99)))-((LV[i]||1)>1?3:0),0);
      if(score<bestScore){bestScore=score; best=c;}
    }
    if(!best) throw new Error('no circuit for day '+n);
    used.add([...best].sort().join()); best.forEach(i=>last[i]=n);
    const circuit=order(best);
    const warmSet=[...WARMPOOL]; while(warmSet.length>6) warmSet.splice(Math.floor(r()*warmSet.length),1);
    const lying=circuit.some(i=>E[i].lying);
    const upper=n%2?'cross':'triceps', extra=pick(['sideStretch',upper==='cross'?'triceps':'cross']);
    const cool=lying?['kneeHug','hamStretch','calfStretch','chestOpen',upper,'breathe']:['hamStretch','calfStretch','chestOpen',upper,extra,'breathe'];
    days.push({date:d.toISOString().slice(0,10), weekday:DAYNAMES[wd], week:week+1, phase:ph.name, focus, work, rest:30-work, warm:order(warmSet).sort((a,b)=>posture(b)-posture(a)), circuit, cool});
  }
  return days;
}

// ---------- harder versions, joint sensitivity and substitutes ----------
const HARD={seatMarch:'Lift the knees higher and swing your arms.',ankle:'Lift the foot off the floor while you circle.',toeSeat:'Do it standing, holding the wall.',armCircle:'Make bigger circles.',hugOpen:'Do it standing with a slow march.',slowMarch:'Lift your knees higher.',heelDig:'Add arm curls.',sway:'Lift the free foot a little off the floor.',
sitStand:'Use no hands.',miniSquat:'Hold the low point for 2 seconds.',kneeExt:'Hold straight for 3 seconds.',hamCurl:'Lower in 3 slow seconds.',sideLeg:'Hold at the top for 2 seconds.',kickBack:'Hold at the back for 2 seconds.',calfRaise:'Pause 2 seconds at the top.',toeRaise:'Hold the toes up for 3 seconds.',wallSit:'Hold the low point longer, not deeper.',stepBack:'Use only one fingertip on the wall.',balance:'Let go of the wall for a few seconds.',hinge:'Arms crossed, 3 seconds down.',
wallPush:'Step your feet further back.',closePush:'Lower in 3 slow seconds.',wallPlank:'Step your feet further back.',taps:'Step your feet further back.',press:'Take 3 seconds to lower.',chest:'Press harder and go slower.',sideRaise:'Hold at shoulder height for 2 seconds.',
wPull:'Hold the squeeze for 2 seconds.',angel:'Keep your wrists on the wall.',row:'Hold the squeeze for 2 seconds.',elbowPush:'Move your heels further from the wall.',wallBird:'Hold the reach for 3 seconds.',backLift:'Hold at the top for 3 seconds.',
kneeLift:'Go slower and squeeze at the bottom.',seatKnee:'Lift both knees without touching the floor between reps.',sideBend:'Both arms overhead.',lyingMarch:'Reach your arms to the ceiling.',deadBug:'Straighten the lowering leg more.',bridge:'Hold at the top for 3 seconds.',heelSlide:'Hover the heel just off the bed.',legRaise:'Hold at the top for 3 seconds.',sideLie:'Hold at the top for 3 seconds.',
calfStretch:'Hold longer.',hamStretch:'Lean a little further.',chestOpen:'Clasp your hands behind you.',cross:'Hold longer.',triceps:'Reach a little lower.',sideStretch:'Reach a little further.',kneeHug:'Hold longer.',breathe:'Slow each breath more.',
punches:'Punch faster with tight stomach.',seatPunch:'Punch faster.',stepReach:'Take a wider step.',uppercut:'Punch faster.',chop:'Go slower with tighter stomach.',curlUp:'Hold at the top for 2 seconds.',sidePlank:'Step your feet further out.',deskPlank:'Lift one hand for a second at a time.',deskPush:'Lower in 3 slow seconds.',doubleKnee:'Lift and lower both feet together.',longBug:'Keep the low leg just off the bed.',bridgeHold:'March your feet slowly while you hold.',oneBridge:'Hold at the top for 2 seconds.',slowSit:'Use a slightly lower seat only if your knees are happy.',squatHold:'Hold a little longer, not deeper.',superFwd:'Hold at the top for 3 seconds.'};
const KNEE=P('sitStand slowSit miniSquat squatHold wallSit stepBack kneeLift kneeExt hamCurl heelSlide kneeHug');
const ANKLE=P('calfRaise toeRaise balance sway stepReach stepBack kickBack sideLeg hamCurl slowMarch heelDig kneeLift ankle toeSeat calfStretch');
const COOL=P('kneeHug hamStretch calfStretch chestOpen cross triceps sideStretch breathe');
function meta(id){
  const level=LV[id]||1;
  const cats=Object.keys(POOL).filter(k=>POOL[k].includes(id));
  let cand=[];
  cats.forEach(k=>cand.push(...POOL[k]));
  if(WARMPOOL.includes(id)) cand.push(...WARMPOOL);
  if(COOL.includes(id)) cand.push(...COOL);
  cand.push('seatPunch','chest','wallPush','wPull','seatMarch','press','breathe');
  const cost=c=>(KNEE.includes(c)?4:0)+(ANKLE.includes(c)?4:0)+(posture(c)===posture(id)?0:1)+((LV[c]||1)-1);
  cand=[...new Set(cand)].filter(c=>c!==id);
  cand.sort((a,b)=>cost(a)-cost(b));
  return {level, knee:KNEE.includes(id), ankle:ANKLE.includes(id), subs:cand};
}
const PACE=[10,12,15,20,22,25,28];
function adjust(day, adj, X){
  if(!adj || (adj.from && day.date<adj.from)) return day;
  const avoid=new Set(adj.avoid||[]), cap=adj.maxLevel||9, taken=new Set();
  const bad=i=>avoid.has(i)||X[i].level>cap;
  const fix=list=>{ const seen=new Set(list.filter(i=>!bad(i))); return list.map(i=>{ if(!bad(i)) return i; const s=X[i].subs.find(c=>!bad(c)&&!seen.has(c)); if(!s) return null; seen.add(s); return s; }).filter(Boolean); };
  let k=PACE.indexOf(day.work); k=Math.max(0,Math.min(PACE.length-1,k+(adj.paceStep||0)));
  return {...day, warm:fix(day.warm), circuit:fix(day.circuit), cool:fix(day.cool), work:PACE[k], rest:30-PACE[k]};
}
if(typeof module!=='undefined') module.exports={E,figure,prims,program,PHASES,HARD,meta,adjust,POOL,posture};

