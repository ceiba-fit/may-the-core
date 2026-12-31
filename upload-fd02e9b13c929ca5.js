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
 {from:7, name:'Build',      level:2, work:20, note:'A little more work, a little less rest.'},
 {from:18,name:'Strengthen', level:3, work:22, note:'Some stronger moves join in.'},
 {from:31,name:'Stronger',   level:3, work:25, note:'Longer work periods.'},
 {from:44,name:'Keep going', level:3, work:25, note:'Hold what you have built.'}];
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
/* 1 to 10 January 2027 were handed out as documents, so they stay as they were when moves are added */
const FROZEN=[[["toeSeat","slowMarch","armSwing","sway","windmill","heelDig"],["hingeRow1","chop","sideKnee","catCow","backLift","tableHold"],["lieHam","sideStretch","soleus","headHands","upperHug","breathe"]],[["hipRound","hipDraw","twist","rockToes","backArch","legSwing"],["lowKick","triPress","sideBend","sideWalk","seatExt","seatKnee"],["quadStand","chairHeel","calfStretch","wallChest","cross","bellyBreath"]],[["ankle","headTurns","armCircle","halfFold","shoulderRoll","wristRoll"],["wallPush","wallPressBack","highArmMarch","stepJack","seatSprint","bridge"],["deskStretch","soleus","chestOpen","neckSide","hamStretch","lieBreath"]],[["seatMarch","armScissor","hugOpen","sideSwing","windmill","slowMarch"],["calfRaise","staggerHinge","miniSquat","seatPunch","toeTap","elbowDrive"],["hipFlex","standHam","soleus","headHands","triceps","breathe"]],[["heelDig","sway","hipRound","armSwing","sideBend","headTurns"],["scapPush","frontRaise","reachPull","sideKnee","lyingMarch","bugArms"],["kneeRock","lieHam","calfStretch","chestOpen","forearm","bellyBreath"]],[["toeSeat","seatMarch","twist","halfFold","shoulderRoll","rockToes"],["hooks","toeJog","kickBack","seatKnee","leanHold","bridgeArms"],["kneeHug","chairHeel","soleus","wallChest","upperHug","breathe"]],[["catCow","armCircle","backArch","sideSwing","windmill","armScissor"],["toeRaise","miniSquat","balance","kneeHold","wallPlank","seatJack"],["hamStretch","sideStretch","calfStretch","chestOpen","cross","bellyBreath"]],[["ankle","slowMarch","headTurns","armSwing","hugOpen","sideBend"],["hingeFly","wPull","twist","heelSeat","seatCrunch","floorW"],["standHam","soleus","headHands","neckSide","seatFour","lieBreath"]],[["seatMarch","legSwing","hipDraw","wristRoll","hipRound","sway"],["sideRaise","elbowPush","chop","toeTouch","punches","proneCurl"],["sphinx","chairHeel","calfStretch","wallChest","triceps","breathe"]],[["rockToes","armCircle","heelDig","armSwing","halfFold","hugOpen"],["curlResist","twist","stepSquat","overClap","seatExt","clam"],["lieHam","innerThigh","calfStretch","chestOpen","forearm","bellyBreath"]]];
/* 140 weeks of days: enough for a two-year plan that starts at the advanced week */
const TEMPLATE=140*7-4;
function program(){
  const r=rng(2027), days=[], used=new Set(), last={};
  const pick=a=>a[Math.floor(r()*a.length)];
  const same=(a,b)=>a.filter(x=>b.includes(x)).length;
  for(let n=0;n<TEMPLATE;n++){
    const d=new Date(START+n*DAY), wd=d.getUTCDay(), week=Math.floor((n+4)/7); // weeks run Monday to Sunday; 1 January is a Friday
    let pi=0; PHASES.forEach((p,i)=>{ if(week>=p.from) pi=i; });
    const ph=PHASES[pi], easy=wd===0;
    const level=easy?1:ph.level, work=easy?Math.max(15,(PHASES[Math.max(0,pi-1)].work)):ph.work;
    const [focus,recipe]=FOCUS[wd];
    if(n<FROZEN.length){
      const [warm,circuit,cool]=FROZEN[n];
      used.add([...circuit].sort().join()); [...warm,...circuit,...cool].forEach(i=>last[i]=n);
      days.push({date:d.toISOString().slice(0,10), weekday:DAYNAMES[wd], week:week+1, phase:ph.name, focus, work, rest:30-work, warm, circuit, cool});
      continue;
    }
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
      if(days[n-1] && same(c,days[n-1].circuit)>1) continue;
      if(days[n-7] && same(c,days[n-7].circuit)>2) continue;
      good++;
      // prefer moves not seen lately, and newer (stronger) ones once allowed
      const score=c.reduce((t,i)=>t+Math.max(0,30-(n-(last[i]??-99)))-((LV[i]||1)>1?3:0)-(last[i]===undefined?12:0),0);
      if(score<bestScore){bestScore=score; best=c;}
    }
    if(!best) throw new Error('no circuit for day '+n);
    used.add([...best].sort().join()); best.forEach(i=>last[i]=n);
    const circuit=order(best);
    // warm-up: six moves, those not used lately first; lying, then seated, then standing
    const warmSet=WARMPOOL.map(i=>[(last[i]??-99)+r()*6,i]).sort((a,b)=>a[0]-b[0]).slice(0,6).map(x=>x[1]); warmSet.forEach(i=>last[i]=n);
    // cool-down: hip or back, back of the thigh, calf, chest, shoulders or arms, breathing
    const lying=circuit.some(i=>E[i].lying);
    const from=slot=>{const all=COOLSLOT[slot].filter(i=>lying||!E[i].lying); const i=all.map(i=>[(last[i]??-99)+r()*3,i]).sort((a,b)=>a[0]-b[0])[0][1]; last[i]=n; return i;};
    const breath=from('breath');
    const stretches=[from(n%2?'hip':'back'),from('leg'),from('calf'),from('chest'),from('upper')];
    const down=!E[breath].lying;
    const cool=stretches.map((i,k)=>[posture(i),k,i]).sort((a,b)=>(down?b[0]-a[0]:a[0]-b[0])||a[1]-b[1]).map(x=>x[2]).concat(breath);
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
// n() registers an exercise added after the first set; see more-*.js
const COOLSLOT={hip:['kneeHug'],leg:['hamStretch'],calf:['calfStretch'],chest:['chestOpen'],upper:['cross','triceps'],back:['sideStretch'],breath:['breathe']};
const SORE_IDS={k:[],a:[],h:[],b:[],s:[],w:[]};
function n(id,tags,level,sore,o,en,es){
  if(E[id]) throw new Error('duplicate exercise '+id);
  E[id]={id,name:en[0],how:en[1],easy:en[3],sore,...o,steps:en[2].split('|'),es:{name:es[0],how:es[1],steps:es[2].split('|'),easy:es[3],hard:es[4]}};
  HARD[id]=en[4]; if(level>1) LV[id]=level;
  if(o.props===chair && !o.lying) SEATED.add(id);
  [...sore].forEach(k=>SORE_IDS[k].push(id));
  if(tags.startsWith('s-')) COOLSLOT[tags.slice(2)].push(id);
  else [...tags].forEach(t=>{ if(t==='W') WARMPOOL.push(id); else POOL[t].push(id); });
}
// pairs that are too alike to share a day
FAMILY.push(...[
 'wallPush closePush highPush offsetPush pushHold oneArmPush wallTriceps scapPush','deskPush deskTriceps','deskPlank deskTaps deskLift deskClimb','wallPlank deskPlank plankKnee plankArm',
 'miniSquat squatHold wallSit sumoSquat sumoHold wallSitRise stepSquat sideSquat','sitStand slowSit staggerSit singleSit boxSquat','bridge bridgeHold oneBridge bridgeWalk bridgeMarch chairBridge longBridge bridgeArms',
 'deadBug longBug bugArms toeTap tableHold','backLift superFwd proneHold swimmer crossReach proneSweep proneW chestPeel','punches seatPunch hooks fastHands upPunch','slowMarch highMarch heelSeat highArmMarch tiptoeMarch toeJog reachPull',
 'hinge morning staggerHinge reachHinge','row hingeRow1 hingeY hingeFly hingeKick hingeHold','seatKnee seatBike seatV seatCrunch','sideLie legCircle innerLift clam sideCurl','calfRaise oneCalf squatRise',
 'chairDip seatLift','yRaise frontRaise tPulse upPulse overClap'].map(P));

// More exercises (30 Dec 2026). Included in lib.js at the //@MORE line by build.js.
// n(id, tags, level, sore joints (k knees, a ankles, h hips, b lower back, s shoulders, w wrists), figure,
//   [name, cue, 'step|step', easier, harder], [the same in Spanish])
const hold_={to:[48,-106]}, wallHand={to:[80,-116]}, deskHand={to:[90,-64]};
const prone={t:90,hip:[0,-7],a1:[-90,-90],l1:[-90,-90,-90]};
const sl={t:90,hip:[0,-7],a1:[20,95],a2:[90,90],l1:[-90,-90,0],l2:[-90,-90,0]};
const tabletop={t:90,hip:[0,-7],a1:[-90,-90],l1:[190,-90,-90]};
const br={...lie,t:62,hip:[53,-31],a1:[-70,-90]};
const wallP=[{wall:84}];

// ----- legs, hips, knees and ankles -----
n('boxSquat','L',1,'k',{props:chair,A:{a1:[75,95],l1:[0,0,90]},B:{t:160,a1:[80,95],l1:[78,-14,90]}},
['Chair-tap squat','Touch the seat lightly and stand again.','Stand just in front of a chair or the bed, feet hip-wide.|Reach your arms forward and push your hips back.|Lower until your bottom lightly touches the seat.|Push through your heels to stand tall.','Sit fully, then stand.','Take 3 seconds to lower.'],
['Sentadilla tocando la silla','Toca apenas el asiento y vuelve a subir.','Párate justo delante de una silla o de la cama, pies al ancho de las caderas.|Estira los brazos al frente y lleva las caderas atrás.|Baja hasta rozar el asiento con el glúteo.|Empuja con los talones para quedar de pie.','Siéntate del todo y luego levántate.','Tarda 3 segundos en bajar.']);
n('sumoSquat','L',1,'k',{front:true,A:{a1:[25,-60],l1:[18,18]},B:{a1:[25,-60],l1:[42,0]}},
['Wide-stance mini squat','Feet wide, knees out, bend only a little.','Stand with feet wider than your hips, toes turned slightly out.|Hold your hands together at your chest.|Bend your knees out over your toes, only a little way.|Press your feet into the floor and stand.','Hold a chair back with one hand.','Hold the low point for 2 seconds.'],
['Mini sentadilla abierta','Pies abiertos, rodillas hacia afuera, dobla poco.','Párate con los pies más separados que las caderas, puntas un poco hacia afuera.|Junta las manos frente al pecho.|Dobla las rodillas hacia la línea de los pies, solo un poco.|Empuja el piso y ponte de pie.','Apóyate con una mano en una silla.','Sostén 2 segundos abajo.']);
n('splitDip','L',2,'k',{A:{a1:[-20,40],l1:[20,0,90],l2:[-20,-24,55]},B:{a1:[-20,40],l1:[36,-10,90],l2:[-12,-52,25]}},
['Split-stance dip','Short stance, small bend, chest up.','Stand with one foot a short step ahead of the other.|Hands on your hips, chest tall.|Bend both knees a little, straight down, front heel on the floor.|Push back up. Swap the front foot halfway.','Hold the wall and bend less.','Hold the low point for 2 seconds.'],
['Flexión en paso corto','Paso corto, poca flexión, pecho arriba.','Párate con un pie un paso corto delante del otro.|Manos en las caderas y pecho erguido.|Dobla un poco las dos rodillas, hacia abajo, con el talón de adelante apoyado.|Sube. Cambia de pie a la mitad.','Apóyate en la pared y baja menos.','Sostén 2 segundos abajo.']);
n('stepSquat','LK',1,'k',{front:true,A:{a1:[30,-45],l1:[5,5]},B:{a1:[30,-45],l1:[40,2],l2:[24,-6]}},
['Step out and squat','Step to the side, small squat, step back.','Stand with feet together, hands at your chest.|Step one foot out to the side.|Bend both knees a little and push your hips back.|Stand and bring the foot back. Go the other way.','Step without bending.','Hold each squat for 2 seconds.'],
['Paso al lado con sentadilla','Paso al lado, sentadilla corta y regresa.','Párate con los pies juntos y las manos en el pecho.|Da un paso al lado con un pie.|Dobla un poco las rodillas y lleva las caderas atrás.|Sube y junta el pie. Ve hacia el otro lado.','Da el paso sin doblar las rodillas.','Sostén cada sentadilla 2 segundos.']);
n('curtsy','L',2,'kh',{front:true,A:{a1:[20,-60],l1:[6,6]},B:{a1:[20,-60],l1:[24,2],l2:[-16,-24]}},
['Shallow curtsy step','Step one foot back and across, small bend.','Stand tall with your hands at your chest.|Step one foot back and slightly across behind the other.|Bend both knees only a little, hips facing forward.|Return to standing and swap sides.','Just tap the toe behind, no bend.','Take 3 seconds on each rep.'],
['Paso cruzado atrás','Cruza un pie por detrás, flexión corta.','Párate erguido con las manos en el pecho.|Lleva un pie atrás y un poco cruzado detrás del otro.|Dobla apenas las dos rodillas, caderas al frente.|Regresa y cambia de lado.','Solo toca atrás con la punta, sin doblar.','Tarda 3 segundos en cada repetición.']);
n('sumoHold','L',2,'k',{hold:true,front:true,A:{a1:[55,-50],l1:[18,18]},B:{a1:[92,92],l1:[45,0]}},
['Wide squat hold','Hold a shallow wide squat and breathe.','Stand with feet wide, toes turned slightly out.|Push your hips back and bend your knees a little.|Reach your arms forward and hold still.|Keep breathing, then stand up slowly.','Stand higher and hold a chair.','Lift your heels for a few seconds.'],
['Sentadilla abierta sostenida','Quédate en una sentadilla abierta y corta, respirando.','Párate con los pies abiertos, puntas un poco hacia afuera.|Lleva las caderas atrás y dobla un poco las rodillas.|Estira los brazos al frente y quédate quieto.|Sigue respirando y luego sube despacio.','Queda más arriba y apóyate en una silla.','Levanta los talones unos segundos.']);
n('squatRise','LA',2,'ka',{anchor:'toe1',A:{t:162,a1:[70,90],l1:[48,-22,90]},B:{a1:[165,175],l1:[0,0,42]}},
['Squat to tiptoe reach','Small squat, then rise and reach up.','Stand with feet hip-wide.|Push your hips back into a small squat, arms forward.|Stand up, rise onto the balls of your feet and reach overhead.|Lower your heels slowly and repeat.','Skip the tiptoe rise.','Pause 2 seconds on your toes.'],
['Sentadilla y puntas','Sentadilla corta, sube en puntas y estira los brazos.','Párate con los pies al ancho de las caderas.|Lleva las caderas atrás en una sentadilla corta, brazos al frente.|Sube, ponte en punta de pies y estira los brazos al techo.|Baja los talones despacio y repite.','Sin subir en puntas.','Pausa de 2 segundos en puntas.']);
n('staggerSit','L',2,'k',{props:chair,A:{t:165,a1:[55,85],l1:[92,-6,90],l2:[70,30,100]},B:{a1:[70,95],l1:[0,0,90],l2:[20,0,90]}},
['Staggered sit to stand','One foot ahead, the back leg does more.','Sit near the front of a chair, one foot a little ahead of the other.|Lean your chest forward.|Stand, pushing mostly through the back foot.|Sit back slowly. Swap feet halfway.','Use your hands on the seat.','Take 3 seconds to sit.'],
['Pararse con pies escalonados','Un pie adelante; la pierna de atrás trabaja más.','Siéntate cerca del borde, con un pie un poco delante del otro.|Inclina el pecho hacia adelante.|Ponte de pie empujando sobre todo con el pie de atrás.|Vuelve a sentarte despacio. Cambia de pie a la mitad.','Ayúdate con las manos en el asiento.','Tarda 3 segundos en sentarte.']);
n('singleSit','L',3,'kh',{props:chair,A:{t:162,a1:[80,90],l1:[92,-6,90],l2:[85,72,140]},B:{a1:[85,90],l1:[0,0,90],l2:[42,36,110]}},
['One-leg chair stand','Stand up on one leg from a high seat.','Sit near the front of a firm chair, arms forward.|Lift one foot just off the floor.|Lean forward and stand up on the other leg.|Sit down slowly. Swap legs halfway.','Keep the free heel touching the floor.','Do not let your bottom rest between reps.'],
['Pararse en una pierna','Levántate con una sola pierna desde un asiento alto.','Siéntate cerca del borde de una silla firme, brazos al frente.|Levanta un pie apenas del piso.|Inclínate y ponte de pie con la otra pierna.|Siéntate despacio. Cambia de pierna a la mitad.','Deja el talón libre tocando el piso.','No descanses el glúteo entre repeticiones.']);
n('wallSitRise','LA',3,'ka',{anchor:'toe1',props:[{wall:-42}],A:{a1:[6,6],l1:[52,2,90]},B:{a1:[6,6],l1:[52,2,45]}},
['Wall sit heel lifts','Stay in a short wall sit and lift your heels.','Lean your back on a wall, feet forward.|Slide down a little way and stay there.|Lift both heels, then lower them.|Keep breathing, then slide up to finish.','Stand higher on the wall.','Hold the heels up for 3 seconds.'],
['Talones arriba en la pared','Quédate en media sentadilla y sube los talones.','Apoya la espalda en la pared con los pies adelante.|Baja un poco y quédate ahí.|Levanta los dos talones y bájalos.|Sigue respirando y sube para terminar.','Queda más arriba en la pared.','Sostén los talones arriba 3 segundos.']);
n('morning','LH',2,'b',{A:{a1:[172,178]},B:{t:126,a1:[118,124],l1:[10,-8,90]}},
['Arms-up good morning','Arms overhead, tip from the hips with a flat back.','Stand tall with your arms reaching up.|Soften your knees.|Push your bottom back and tip your chest forward, back flat.|Squeeze your bottom to stand up again.','Keep hands on your hips.','Take 3 seconds going down.'],
['Buenos días con brazos arriba','Brazos arriba, inclínate desde la cadera con la espalda recta.','Párate erguido con los brazos hacia el techo.|Suelta un poco las rodillas.|Lleva el glúteo atrás e inclina el pecho, espalda recta.|Aprieta el glúteo para volver a subir.','Deja las manos en las caderas.','Tarda 3 segundos en bajar.']);
n('staggerHinge','LH',1,'b',{A:{a1:[-38,42],l1:[12,0,90],l2:[-14,-16,65]},B:{t:126,a1:[-45,35],l1:[18,-8,90],l2:[-22,-32,55]}},
['Staggered hip hinge','Weight on the front leg, bottom back.','Put one foot a short step behind, toes down.|Hands on your hips, knees soft.|Push your bottom back and tip forward over the front leg.|Stand tall again. Swap legs halfway.','Tip only a little.','Hold the low point for 2 seconds.'],
['Bisagra con pie atrás','El peso en la pierna de adelante, glúteo atrás.','Pon un pie un paso corto atrás, apoyado en la punta.|Manos en las caderas y rodillas sueltas.|Lleva el glúteo atrás e inclínate sobre la pierna de adelante.|Vuelve a subir. Cambia de pierna a la mitad.','Inclínate solo un poco.','Sostén 2 segundos abajo.']);
n('reachHinge','LH',3,'ab',{props:[{wall:64,top:-118}],A:{a1:{to:[58,-102]},a2:[5,5]},B:{t:132,a1:{to:[58,-102]},a2:[15,15],l1:[6,-6,90],l2:[-70,-74,0]}},
['One-leg reach hinge','Tip forward on one leg as the other goes back.','Hold the wall or a chair back with one hand.|Stand on one leg with that knee soft.|Tip forward as the other leg reaches straight back.|Come up slowly. Swap legs halfway.','Keep the back toe on the floor.','Use only a fingertip for support.'],
['Inclinación a una pierna','Inclínate en una pierna mientras la otra va atrás.','Agárrate de la pared o una silla con una mano.|Párate en una pierna con la rodilla suelta.|Inclínate mientras la otra pierna se estira atrás.|Sube despacio. Cambia de pierna a la mitad.','Deja la punta de atrás en el piso.','Apóyate solo con un dedo.']);
n('sideSquat','L',2,'kh',{front:true,A:{a1:[45,-45],l1:[26,26]},B:{a1:[45,-45],l1:[52,4],l2:[30,30]}},
['Shallow side squat','Shift to one side and bend that knee a little.','Stand with feet wide apart, toes forward.|Hold your hands together at your chest.|Move your hips to one side, bending that knee a little.|Return to the middle and go the other way.','Bring your feet closer.','Pause 2 seconds on each side.'],
['Sentadilla lateral corta','Pasa a un lado y dobla poco esa rodilla.','Párate con los pies muy separados, puntas al frente.|Junta las manos frente al pecho.|Lleva la cadera a un lado doblando un poco esa rodilla.|Vuelve al centro y ve al otro lado.','Junta un poco los pies.','Pausa de 2 segundos en cada lado.']);
n('kneeHold','LA',1,'a',{hold:true,anchor:'f2',props:rail,A:{a1:hold_},B:{a1:hold_,l1:[88,0,90],l2:[0,0,90]}},
['Standing knee hold','Stand on one leg with the other knee up.','Hold the wall with one hand.|Stand tall and tighten your stomach.|Lift one knee toward hip height and hold it.|Lower it. Swap legs halfway.','Lift the foot only a little.','Let go of the wall for a few seconds.'],
['Rodilla arriba sostenida','Sostente en una pierna con la otra rodilla arriba.','Agárrate de la pared con una mano.|Párate erguido y aprieta el abdomen.|Sube una rodilla hasta cerca de la cadera y sostén.|Bájala. Cambia de pierna a la mitad.','Levanta el pie solo un poco.','Suelta la pared unos segundos.']);
n('lowKick','LK',1,'',{anchor:'f2',props:rail,A:{a1:hold_,l1:[60,-10,90],l2:[0,0,90]},B:{a1:hold_,l1:[52,50,130],l2:[0,0,90]}},
['Low front kick','Lift the knee, straighten gently, bring it back.','Hold the wall with one hand.|Lift one knee a little.|Straighten the leg in a slow, low kick.|Bend it and put the foot down. Alternate legs.','Just lift the knee.','Hold the leg straight for 2 seconds.'],
['Patada baja al frente','Sube la rodilla, estira suave y regresa.','Agárrate de la pared con una mano.|Levanta un poco una rodilla.|Estira la pierna en una patada lenta y baja.|Dóblala y apoya el pie. Alterna las piernas.','Solo sube la rodilla.','Sostén la pierna estirada 2 segundos.']);
n('sideKick','L',2,'ha',{front:true,anchor:'f2',props:[{wall:-58,top:-118}],A:{a1:[20,20],a2:{to:[-54,-100]},l1:[46,-18],l2:[3,3]},B:{a1:[20,20],a2:{to:[-54,-100]},l1:[40,40],l2:[3,3]}},
['Slow side kick','Knee up to the side, then stretch the leg out.','Hold a wall or chair back.|Lift one knee out to the side.|Stretch that leg out sideways, low and slow.|Bend it and lower. Swap sides halfway.','Skip the straightening.','Hold the leg out for 2 seconds.'],
['Patada lateral lenta','Rodilla al lado y luego estira la pierna.','Agárrate de la pared o del respaldo de una silla.|Levanta una rodilla hacia el lado.|Estira esa pierna hacia afuera, baja y despacio.|Dóblala y apoya. Cambia de lado a la mitad.','Sin estirar la pierna.','Sostén la pierna afuera 2 segundos.']);
n('bridgeWalk','HL',2,'b',{lying:true,A:br,B:{...br,l1:{to:[-18,-3]},l2:{to:[2,-3]}}},
['Bridge heel walk','Hold the bridge and walk your heels out and back.','Lie on your back, knees bent, feet flat.|Lift your hips into a bridge.|Take small heel steps away from you, then back.|Keep your hips up, then lower slowly.','Keep the hips down and just walk the heels.','Take more steps before coming back.'],
['Puente caminando','Sostén el puente y camina los talones.','Acuéstate boca arriba, rodillas dobladas y pies apoyados.|Sube las caderas en puente.|Da pasitos con los talones alejándolos y regresa.|Mantén la cadera arriba y luego baja despacio.','Deja la cadera abajo y solo camina los talones.','Da más pasos antes de volver.']);
n('bridgeMarch','HLC',2,'bh',{lying:true,A:br,B:{...br,l1:[188,-100,-90],l2:{to:[2,-3]}}},
['Bridge march','Lift your hips and march without letting them drop.','Lie on your back, knees bent, feet flat.|Lift your hips into a bridge.|Lift one foot a little, put it down, then the other.|Keep your hips level, then lower.','Lift only the heel.','Bring each knee above your hip.'],
['Puente marchando','Sube la cadera y marcha sin dejarla caer.','Acuéstate boca arriba, rodillas dobladas y pies apoyados.|Sube las caderas en puente.|Levanta un pie, apóyalo y luego el otro.|Mantén la cadera pareja y después baja.','Levanta solo el talón.','Lleva cada rodilla sobre la cadera.']);
n('chairBridge','HL',2,'b',{lying:true,props:[{seat:[-50,-8,-30]}],A:{t:90,hip:[40,-7],a1:[-90,-90],l1:{to:[-22,-33]}},B:{t:60,hip:[42,-32],a1:[-72,-90],l1:{to:[-22,-33]}}},
['Heels-up bridge','Heels on the bed or a chair, lift your hips.','Lie on your back with your heels on the bed edge or a firm chair.|Arms by your sides, knees bent.|Press your heels down and lift your hips.|Lower slowly and repeat.','Lift only a little.','Hold at the top for 3 seconds.'],
['Puente con talones arriba','Talones en la cama o silla y sube la cadera.','Acuéstate con los talones en el borde de la cama o una silla firme.|Brazos a los lados y rodillas dobladas.|Empuja con los talones y sube las caderas.|Baja despacio y repite.','Sube solo un poco.','Sostén 3 segundos arriba.']);
n('longBridge','HL',3,'bh',{lying:true,A:{t:90,hip:[34,-7],a1:[-90,-90],l1:{to:[-40,-3]}},B:{t:66,hip:[40,-25],a1:[-75,-90],l1:{to:[-40,-3]}}},
['Long-leg bridge','Feet farther out so the back of the thigh works.','Lie on your back with your heels well away from your bottom.|Toes up, knees only slightly bent.|Dig your heels in and lift your hips.|Lower slowly and repeat.','Bring your heels closer.','Take 3 seconds to lower.'],
['Puente con piernas largas','Pies más lejos para trabajar la parte de atrás del muslo.','Acuéstate boca arriba con los talones lejos del glúteo.|Puntas arriba y rodillas apenas dobladas.|Clava los talones y sube las caderas.|Baja despacio y repite.','Acerca los talones.','Tarda 3 segundos en bajar.']);
n('clam','HL',1,'',{lying:true,A:{...sl,l1:[-102,-72,-60]},B:{...sl,l1:[-132,-58,-60]}},
['Side-lying clam','On your side, open the top knee like a shell.','Lie on your side, knees bent and stacked, head on your lower arm.|Keep your feet together.|Lift the top knee without rolling back.|Lower slowly. Swap sides halfway.','Open only a little.','Hold open for 3 seconds.'],
['Almeja de lado','De lado, abre la rodilla de arriba como una concha.','Acuéstate de lado, rodillas dobladas y juntas, cabeza sobre el brazo de abajo.|Mantén los pies juntos.|Levanta la rodilla de arriba sin irte hacia atrás.|Baja despacio. Cambia de lado a la mitad.','Abre solo un poco.','Sostén abierto 3 segundos.']);
n('legCircle','HL',2,'h',{lying:true,spin:'foot',A:{...sl,l1:[-106,-106,-16]},B:{...sl,l1:[-116,-116,-26]}},
['Side-lying leg circles','Draw small circles with your top leg.','Lie on your side, head on your lower arm.|Bend the bottom knee a little for balance.|Lift the top leg and draw small circles, both ways.|Lower it. Swap sides halfway.','Smaller circles, or rest between them.','Make slower, wider circles.'],
['Círculos de pierna de lado','Dibuja círculos pequeños con la pierna de arriba.','Acuéstate de lado, cabeza sobre el brazo de abajo.|Dobla un poco la rodilla de abajo para equilibrarte.|Levanta la pierna de arriba y haz círculos en los dos sentidos.|Bájala. Cambia de lado a la mitad.','Círculos más chicos o con pausas.','Círculos más lentos y amplios.']);
n('innerLift','L',2,'h',{lying:true,A:{...sl,l1:[-48,-108,-90],l2:[-90,-90,0]},B:{...sl,l1:[-48,-108,-90],l2:[-104,-104,-14]}},
['Inner-thigh lift','On your side, lift the bottom leg.','Lie on your side with the bottom leg straight.|Cross the top leg in front and rest that foot on the floor.|Lift the straight bottom leg a few centimetres.|Lower slowly. Swap sides halfway.','Lift just off the floor.','Hold at the top for 3 seconds.'],
['Elevación interna de pierna','De lado, sube la pierna de abajo.','Acuéstate de lado con la pierna de abajo estirada.|Cruza la pierna de arriba por delante y apoya ese pie.|Levanta la pierna de abajo unos centímetros.|Baja despacio. Cambia de lado a la mitad.','Apenas despégala del piso.','Sostén 3 segundos arriba.']);
n('proneKick','HLB',1,'b',{lying:true,A:prone,B:{...prone,l1:[-106,-106,-106],l2:[-90,-90,-90]}},
['Leg lift on your front','Face down, lift one straight leg a little.','Lie face down with your head resting on your hands.|Tighten your stomach and bottom.|Lift one straight leg a few centimetres.|Lower it and lift the other.','Just squeeze your bottom.','Hold each lift for 3 seconds.'],
['Pierna arriba boca abajo','Boca abajo, levanta poco una pierna estirada.','Acuéstate boca abajo con la cabeza sobre las manos.|Aprieta el abdomen y el glúteo.|Levanta una pierna estirada unos centímetros.|Bájala y sube la otra.','Solo aprieta el glúteo.','Sostén cada subida 3 segundos.']);
n('proneCurl','L',1,'k',{lying:true,A:prone,B:{...prone,l1:[-90,165,165],l2:[-90,-90,-90]}},
['Heel curl on your front','Face down, bend one knee toward your bottom.','Lie face down, legs straight, head on your hands.|Keep your hips resting on the bed or floor.|Bend one knee to bring the heel toward your bottom.|Lower slowly and swap legs.','Bend only halfway.','Curl both legs together.'],
['Talón al glúteo boca abajo','Boca abajo, dobla una rodilla hacia el glúteo.','Acuéstate boca abajo, piernas estiradas, cabeza sobre las manos.|Mantén las caderas apoyadas.|Dobla una rodilla llevando el talón al glúteo.|Baja despacio y cambia de pierna.','Dobla solo hasta la mitad.','Dobla las dos piernas a la vez.']);
n('seatLegLift','LAC',2,'b',{props:chair,anchor:'f2',A:{...seated,l1:[90,82,165],l2:[90,0,90]},B:{...seated,l1:[114,108,190],l2:[90,0,90]}},
['Seated straight-leg lift','Keep one leg straight and lift it a little.','Sit tall near the front of a chair, hands on the seat.|Stretch one leg out, heel on the floor.|Tighten the thigh and lift the straight leg.|Lower slowly. Swap legs halfway.','Lift the heel just off the floor.','Hold at the top for 3 seconds.'],
['Pierna estirada sentado','Mantén una pierna estirada y levántala un poco.','Siéntate erguido cerca del borde, manos en el asiento.|Estira una pierna con el talón en el piso.|Aprieta el muslo y levanta la pierna estirada.|Baja despacio. Cambia de pierna a la mitad.','Apenas despega el talón.','Sostén 3 segundos arriba.']);
n('deskKick','HL',1,'b',{anchor:'f2',props:desk,A:{t:135,a1:deskHand,l1:[-28,-28,90]},B:{t:135,a1:deskHand,l1:[-62,-160,-90],l2:[-28,-28,90]}},
['Desk kickback','Lean on the desk and press one heel up behind.','Put your hands on a sturdy desk and step back.|Bend one knee to a right angle behind you.|Squeeze your bottom and press that heel toward the ceiling.|Lower and repeat. Swap legs halfway.','Keep the movement very small.','Hold at the top for 2 seconds.'],
['Patada atrás en el escritorio','Apóyate en el escritorio y sube un talón atrás.','Apoya las manos en un escritorio firme y da un paso atrás.|Dobla una rodilla en ángulo recto detrás de ti.|Aprieta el glúteo y empuja ese talón hacia el techo.|Baja y repite. Cambia de pierna a la mitad.','Haz un movimiento muy corto.','Sostén 2 segundos arriba.']);
n('hipDraw','HW',1,'',{anchor:'f2',props:rail,spin:'foot',A:{a1:hold_,l1:[55,-20,90],l2:[0,0,90]},B:{a1:hold_,l1:[88,10,100],l2:[0,0,90]}},
['Standing hip circles, one leg','Lift a knee and draw circles with it.','Hold the wall with one hand.|Lift one knee to a comfortable height.|Draw slow circles with the knee, both ways.|Put the foot down. Swap legs halfway.','Smaller circles with a lower knee.','Bigger, slower circles.'],
['Círculos de cadera, una pierna','Levanta una rodilla y dibuja círculos.','Agárrate de la pared con una mano.|Sube una rodilla a una altura cómoda.|Dibuja círculos lentos con la rodilla en los dos sentidos.|Apoya el pie. Cambia de pierna a la mitad.','Círculos más chicos con la rodilla baja.','Círculos más grandes y lentos.']);
n('tiptoeMarch','AL',2,'a',{anchor:'toe1',props:rail,A:{a1:hold_,l1:[0,0,42],l2:[0,0,42]},B:{a1:hold_,l1:[0,0,42],l2:[34,-30,70]}},
['Tiptoe march','Stay high on your toes and march slowly.','Hold the wall with both hands.|Rise onto the balls of your feet.|Lift one foot a little, then the other, staying high.|Lower your heels to finish.','Stay flat-footed and march.','Use only fingertips on the wall.'],
['Marcha en puntas','Quédate en puntas y marcha despacio.','Agárrate de la pared con las dos manos.|Sube en la punta de los pies.|Levanta un pie y luego el otro sin bajar.|Baja los talones para terminar.','Marcha con los pies apoyados.','Apóyate solo con los dedos.']);
n('oneCalf','AL',2,'a',{anchor:'toe1',props:rail,A:{a1:hold_,l1:[0,0,90],l2:[12,-68,-20]},B:{a1:hold_,l1:[0,0,42],l2:[12,-68,-20]}},
['One-leg calf raise','Rise on one foot, holding the wall.','Hold the wall and lift one foot behind you.|Rise slowly onto the ball of the other foot.|Pause at the top without rolling your ankle.|Lower slowly. Swap legs halfway.','Use both feet.','Take 3 seconds to lower.'],
['Talón arriba a una pierna','Sube en un pie, apoyado en la pared.','Agárrate de la pared y levanta un pie hacia atrás.|Sube despacio en la punta del otro pie.|Pausa arriba sin doblar el tobillo hacia afuera.|Baja despacio. Cambia de pierna a la mitad.','Usa los dos pies.','Tarda 3 segundos en bajar.']);
n('tandem','A',1,'a',{hold:true,props:rail,A:{a1:hold_,l1:[10,4,90],l2:[10,4,90]},B:{a1:hold_,l1:[14,6,90],l2:[-14,-16,90]}},
['Heel-to-toe stand','Feet in one line, stand still.','Stand next to the wall and hold it.|Place one heel just in front of the other toes.|Stand tall, looking straight ahead.|Hold, then swap which foot is in front.','Leave a little space between the feet.','Let go of the wall.'],
['Parado en línea','Un pie delante del otro, sin moverte.','Párate junto a la pared y agárrate.|Pon un talón justo delante de la punta del otro pie.|Párate erguido mirando al frente.|Sostén y luego cambia el pie de adelante.','Deja un espacio entre los pies.','Suelta la pared.']);
n('rockToes','AW',1,'a',{props:rail,A:{a1:hold_,l1:[0,0,45]},B:{a1:hold_,l1:[-5,-5,135]}},
['Toe-to-heel rocks','Rock up to your toes, then back to your heels.','Hold the wall with feet hip-wide.|Rise onto the balls of your feet.|Roll down and lift your toes, weight on your heels.|Keep rocking slowly and smoothly.','Make each rock small.','Use only one fingertip for balance.'],
['Balanceo punta y talón','Sube a las puntas y luego a los talones.','Agárrate de la pared con los pies al ancho de las caderas.|Sube en la punta de los pies.|Baja y levanta las puntas, peso en los talones.|Sigue balanceando despacio y parejo.','Balanceos cortos.','Apóyate con un solo dedo.']);

// ----- chest, shoulders and arms -----
n('highPush','U',1,'sw',{props:wallP,A:{t:165,a1:{to:[80,-140]},l1:[-15,-15,90]},B:{t:153,a1:{to:[80,-140]},l1:[-27,-27,90]}},
['High wall push-up','Hands above shoulder height on the wall.','Face a wall and put your hands a bit above shoulder height.|Step back until your body leans in a straight line.|Bend your elbows to bring your chest toward the wall.|Push back until your arms are straight.','Stand closer to the wall.','Step your feet further back.'],
['Flexiones altas en la pared','Manos en la pared, por encima de los hombros.','Frente a la pared, apoya las manos un poco más arriba de los hombros.|Da un paso atrás hasta quedar inclinado en línea recta.|Dobla los codos para acercar el pecho a la pared.|Empuja hasta estirar los brazos.','Párate más cerca de la pared.','Aleja más los pies.']);
n('offsetPush','U',2,'sw',{props:wallP,A:{t:165,a1:{to:[80,-132]},a2:{to:[80,-102]},l1:[-15,-15,90]},B:{t:153,a1:{to:[80,-132]},a2:{to:[80,-102]},l1:[-27,-27,90]}},
['Offset wall push-up','One hand high, one low.','Put one hand on the wall above shoulder height and one below.|Step back into a straight line.|Bend both elbows and bring your chest in.|Push away. Swap hands halfway.','Stand closer to the wall.','Take 3 seconds to lower.'],
['Flexiones con manos desiguales','Una mano arriba y otra abajo.','Apoya una mano en la pared por encima del hombro y otra por debajo.|Da un paso atrás hasta quedar en línea recta.|Dobla los dos codos y acerca el pecho.|Empuja para volver. Cambia las manos a la mitad.','Párate más cerca de la pared.','Tarda 3 segundos en bajar.']);
n('pushHold','UC',2,'sw',{hold:true,props:wallP,A:{t:165,a1:{to:[80,-116]},l1:[-15,-15,90]},B:{t:156,a1:{to:[80,-116]},l1:[-24,-24,90]}},
['Halfway push-up hold','Lower halfway to the wall and hold.','Put your hands on the wall at chest height and step back.|Bend your elbows until you are halfway in.|Hold, body straight and stomach tight.|Keep breathing, then push back.','Hold with arms less bent.','Step your feet further back.'],
['Flexión sostenida a la mitad','Baja hasta la mitad hacia la pared y sostén.','Apoya las manos a la altura del pecho y da un paso atrás.|Dobla los codos hasta quedar a mitad de camino.|Sostén con el cuerpo recto y el abdomen firme.|Sigue respirando y empuja para volver.','Sostén con los codos menos doblados.','Aleja más los pies.']);
n('oneArmPush','U',3,'sw',{props:wallP,A:{t:165,a1:{to:[80,-112]},a2:[-35,35],l1:[-15,-15,90]},B:{t:155,a1:{to:[80,-112]},a2:[-35,35],l1:[-25,-25,90]}},
['One-arm wall push-up','Push with one arm, the other behind you.','Put one hand on the wall in front of your shoulder, feet wide.|Rest the other hand on your lower back.|Bend the elbow a short way, body straight.|Push back. Swap arms halfway.','Stand very close to the wall.','Lower further in 3 slow seconds.'],
['Flexión a un brazo en la pared','Empuja con un brazo, el otro atrás.','Apoya una mano en la pared frente a tu hombro, pies separados.|Pon la otra mano en la espalda baja.|Dobla un poco el codo con el cuerpo recto.|Empuja para volver. Cambia de brazo a la mitad.','Párate muy cerca de la pared.','Baja más, en 3 segundos.']);
n('wallTriceps','U',2,'sw',{props:[{wall:78}],A:{t:160,a1:[68,178],l1:[-20,-20,90]},B:{t:163,a1:{to:[74,-128]},l1:[-17,-17,90]}},
['Wall triceps push','Forearms down, then straighten your elbows.','Rest your forearms on the wall, hands up, and step back.|Keep your body in a straight line.|Press your palms and straighten your elbows.|Lower slowly back to your forearms.','Stand closer to the wall.','Step your feet further back.'],
['Tríceps en la pared','De antebrazos a brazos estirados.','Apoya los antebrazos en la pared y da un paso atrás.|Mantén el cuerpo en línea recta.|Empuja con las palmas y estira los codos.|Baja despacio hasta los antebrazos.','Párate más cerca de la pared.','Aleja más los pies.']);
n('scapPush','UB',1,'w',{props:wallP,A:{t:164,a1:{to:[80,-116]},l1:[-16,-16,90]},B:{t:158,a1:{to:[80,-116]},l1:[-22,-22,90]}},
['Shoulder-blade wall push','Arms stay straight, only the shoulder blades move.','Put your hands on the wall with straight arms.|Let your chest sink a little as your shoulder blades come together.|Push the wall away to spread them apart.|Keep your elbows straight the whole time.','Stand closer to the wall.','Hold each position for 2 seconds.'],
['Escápulas en la pared','Brazos rectos; solo se mueven los omóplatos.','Apoya las manos en la pared con los brazos estirados.|Deja que el pecho avance un poco y junta los omóplatos.|Empuja la pared para separarlos.|No dobles los codos en ningún momento.','Párate más cerca de la pared.','Sostén cada posición 2 segundos.']);
n('deskTaps','UC',3,'sw',{props:desk,A:{t:145,a1:deskHand,l1:[-35,-35,90]},B:{t:145,a1:[40,205],a2:deskHand,l1:[-35,-35,90]}},
['Desk shoulder taps','Plank on the desk and tap each shoulder.','Put your hands on a sturdy desk and step back into a straight line.|Set your feet wide.|Lift one hand to touch the other shoulder, then put it back.|Alternate, keeping your hips still.','Use the wall instead.','Bring your feet closer together.'],
['Toques de hombro en escritorio','Plancha en el escritorio tocando cada hombro.','Apoya las manos en un escritorio firme y da pasos atrás en línea recta.|Separa los pies.|Toca el hombro contrario con una mano y regrésala.|Alterna sin mover las caderas.','Usa la pared.','Junta más los pies.']);
n('chairDip','U',3,'sw',{props:[{seat:[-72,-34,-34]}],anchor:'f1',A:{t:181,a1:{to:[-38,-37]},l1:[88,0,90]},B:{t:180,a1:{to:[-38,-37]},l1:[104,-18,90]}},
['Chair dip, feet close','Lower a little from the front of a firm chair.','Sit on the edge of a firm chair against a wall, hands beside your hips.|Walk your feet forward and lift your bottom off the seat.|Bend your elbows a little to lower.|Push back up. Keep your shoulders down.','Keep feet closer and bend less.','Step your feet further forward.'],
['Fondos en la silla','Baja un poco desde el borde de una silla firme.','Siéntate al borde de una silla firme contra la pared, manos junto a las caderas.|Adelanta los pies y despega el glúteo del asiento.|Dobla un poco los codos para bajar.|Sube empujando, con los hombros abajo.','Pies más cerca y baja menos.','Aleja más los pies.']);
n('seatLift','UC',3,'sw',{hold:true,props:chair,anchor:'f2',A:{t:180,a1:[0,4],l1:[90,0,90]},B:{t:180,a1:[-4,0],l1:[104,4,90]}},
['Seated push-up hold','Press on the seat to take your weight off.','Sit tall with hands on the seat beside your hips.|Press down and straighten your elbows.|Lift your bottom just off the seat if you can.|Hold, breathing, then lower gently.','Keep your feet down and just press.','Lift your feet off the floor for a moment.'],
['Empuje sentado sostenido','Empuja el asiento para levantar tu peso.','Siéntate erguido con las manos en el asiento junto a las caderas.|Empuja hacia abajo y estira los codos.|Si puedes, despega apenas el glúteo.|Sostén respirando y baja suave.','Deja los pies apoyados y solo empuja.','Despega los pies un momento.']);
n('frontRaise','U',1,'s',{A:{a1:[6,8]},B:{a1:[92,92]}},
['Front arm raise','Raise straight arms in front to shoulder height.','Stand tall with arms by your sides.|Tighten your stomach.|Raise both arms forward to shoulder height.|Lower them slowly.','Raise one arm at a time.','Hold at the top for 2 seconds.'],
['Elevación frontal de brazos','Sube los brazos al frente hasta los hombros.','Párate erguido con los brazos a los lados.|Aprieta el abdomen.|Sube los dos brazos al frente hasta la altura de los hombros.|Bájalos despacio.','Sube un brazo a la vez.','Sostén 2 segundos arriba.']);
n('yRaise','UB',1,'s',{front:true,A:{a1:[14,14],l1:[6,6]},B:{a1:[142,142],l1:[6,6]}},
['Y raise','Lift straight arms up into a Y.','Stand with feet hip-wide, arms by your sides, thumbs forward.|Keep your shoulders away from your ears.|Raise your arms up and out into a Y shape.|Lower slowly with control.','Raise only to shoulder height.','Take 3 seconds up and 3 down.'],
['Elevación en Y','Sube los brazos estirados en forma de Y.','Párate con los pies al ancho de las caderas, brazos abajo, pulgares al frente.|Mantén los hombros lejos de las orejas.|Sube los brazos hacia arriba y afuera en forma de Y.|Baja despacio y con control.','Sube solo hasta los hombros.','Tarda 3 segundos al subir y al bajar.']);
n('armScissor','UW',1,'',{front:true,A:{a1:[90,92],l1:[6,6]},B:{a1:[62,-105],a2:[105,-72],l1:[6,6]}},
['Arm crosses','Open wide, then cross your arms in front.','Stand tall with arms out to the sides.|Bring them forward and cross them in front of your chest.|Open wide again, squeezing your back.|Swap which arm is on top each time.','Keep your arms lower.','Move faster with small strong crosses.'],
['Cruces de brazos','Abre y cruza los brazos al frente.','Párate erguido con los brazos abiertos a los lados.|Llévalos al frente y crúzalos frente al pecho.|Vuelve a abrirlos, apretando la espalda.|Alterna el brazo que queda encima.','Mantén los brazos más abajo.','Cruces cortos, rápidos y firmes.']);
n('curlResist','U',1,'',{A:{a1:[6,30],a2:[10,40]},B:{a1:[6,145],a2:[35,95]}},
['Self-resisted curl','One hand pushes down while the other curls up.','Bend one arm a little, palm up.|Put your other hand on top of that wrist.|Curl up slowly while the top hand resists.|Lower slowly, still pushing. Swap arms halfway.','Resist gently.','Push harder and take 4 seconds up.'],
['Curl con tu propia resistencia','Una mano empuja abajo y la otra sube.','Dobla un poco un brazo, palma arriba.|Pon la otra mano sobre esa muñeca.|Sube despacio mientras la mano de arriba frena.|Baja despacio sin dejar de empujar. Cambia de brazo a la mitad.','Frena con suavidad.','Empuja más fuerte y tarda 4 segundos.']);
n('triPress','U',1,'',{A:{a1:[12,135],a2:[20,120]},B:{a1:[4,14],a2:[35,60]}},
['Self-resisted triceps press','One hand resists as the other presses down.','Bend one elbow by your side, hand at chest height.|Hold that wrist from below with the other hand.|Press down until the arm is straight, against the resistance.|Come back up slowly. Swap arms halfway.','Resist gently.','Press slower against more resistance.'],
['Tríceps con tu propia resistencia','Una mano frena y la otra empuja hacia abajo.','Dobla un codo junto al cuerpo, mano a la altura del pecho.|Sujeta esa muñeca desde abajo con la otra mano.|Empuja hacia abajo hasta estirar, contra la resistencia.|Sube despacio. Cambia de brazo a la mitad.','Frena con suavidad.','Más lento y con más resistencia.']);
n('overClap','UK',1,'s',{front:true,A:{a1:[92,92],l1:[6,6]},B:{a1:[158,198],l1:[6,6]}},
['Overhead claps','Arms out, then clap above your head.','Stand tall with arms out at shoulder height.|Sweep them up with straight elbows.|Clap lightly overhead.|Bring them back to shoulder height.','Clap in front of your chest.','Speed up without shrugging.'],
['Palmadas arriba','Brazos abiertos y palmada sobre la cabeza.','Párate erguido con los brazos abiertos a la altura de los hombros.|Súbelos con los codos casi rectos.|Da una palmada suave arriba.|Regresa a la altura de los hombros.','Da la palmada frente al pecho.','Más rápido sin encoger los hombros.']);
n('upPulse','U',2,'s',{front:true,A:{a1:[160,182],l1:[6,6]},B:{a1:[140,168],l1:[6,6]}},
['Overhead pulses','Small presses with your arms up.','Stand tall and reach both arms up.|Keep your ribs down and stomach tight.|Lower your elbows a few centimetres.|Press back up in small, steady pulses.','Do it sitting, or rest halfway.','Hold the top for 2 seconds every few pulses.'],
['Pulsos arriba','Empujes cortos con los brazos arriba.','Párate erguido con los dos brazos arriba.|Mantén las costillas abajo y el abdomen firme.|Baja los codos unos centímetros.|Vuelve a subir en pulsos cortos y parejos.','Hazlo sentado o descansa a la mitad.','Sostén 2 segundos arriba cada tanto.']);
n('tPulse','U',2,'s',{front:true,A:{a1:[86,86],l1:[6,6]},B:{a1:[106,106],l1:[6,6]}},
['T-arm pulses','Arms out to the sides with tiny lifts.','Stand tall with arms straight out to the sides.|Turn your palms down.|Lift and lower your arms a few centimetres.|Keep shoulders relaxed and keep pulsing.','Bend your elbows or rest halfway.','Make the pulses slower with fists tight.'],
['Pulsos en T','Brazos abiertos con subidas cortas.','Párate erguido con los brazos estirados a los lados.|Gira las palmas hacia abajo.|Sube y baja los brazos unos centímetros.|Hombros relajados y sigue el pulso.','Dobla los codos o descansa a la mitad.','Pulsos más lentos con los puños apretados.']);
n('upPunch','UK',1,'s',{front:true,A:{a1:[55,172],l1:[8,8]},B:{a1:[170,178],a2:[55,172],l1:[8,8]}},
['Overhead punches','Punch up, one arm at a time.','Stand with feet hip-wide, fists by your shoulders.|Punch one fist toward the ceiling.|Bring it back as the other goes up.|Keep your stomach tight and ribs down.','Punch slower, or sit down.','Punch faster with control.'],
['Golpes al techo','Golpea hacia arriba alternando brazos.','Párate con los pies al ancho de las caderas, puños junto a los hombros.|Golpea con un puño hacia el techo.|Regrésalo mientras sube el otro.|Abdomen firme y costillas abajo.','Más lento o sentado.','Más rápido y controlado.']);
n('elbowSqueeze','U',1,'s',{front:true,A:{a1:[88,178],l1:[6,6]},B:{a1:[38,192],l1:[6,6]}},
['Elbow squeeze','Bring your forearms together in front of your face.','Stand tall with upper arms out, elbows bent, forearms up.|Press your forearms together in front of you.|Squeeze your chest for a moment.|Open back out wide.','Keep your elbows lower.','Hold the squeeze for 3 seconds.'],
['Juntar codos','Une los antebrazos frente a la cara.','Párate erguido con los codos doblados a los lados y antebrazos arriba.|Junta los antebrazos frente a ti.|Aprieta el pecho un momento.|Vuelve a abrir.','Mantén los codos más abajo.','Sostén la presión 3 segundos.']);
n('wallPressBack','UB',1,'',{hold:true,props:[{wall:-28}],A:{a1:[-8,-4]},B:{a1:[-32,-26]}},
['Back-to-wall palm press','Press your palms back into the wall.','Stand with your back close to a wall, arms by your sides.|Turn your palms to the wall.|Press your hands firmly back into it.|Hold, breathing, then relax and repeat.','Press more gently.','Step a little further from the wall.'],
['Palmas contra la pared atrás','Empuja la pared hacia atrás con las palmas.','Párate con la espalda cerca de la pared, brazos a los lados.|Gira las palmas hacia la pared.|Empuja con firmeza hacia atrás.|Sostén respirando, relaja y repite.','Empuja más suave.','Aléjate un poco de la pared.']);
n('deskTriceps','U',3,'sw',{props:desk,A:{t:140,a1:deskHand,l1:[-40,-40,90]},B:{t:126,a1:{to:[90,-64],bend:'down'},l1:[-54,-54,90]}},
['Desk triceps push-up','Narrow hands on the desk, elbows close.','Put your hands close together on a sturdy desk that will not slide.|Step back into a straight line.|Lower by bending your elbows straight back.|Press up without flaring your elbows.','Use the wall instead.','Take 3 seconds to lower.'],
['Tríceps en el escritorio','Manos juntas y codos pegados.','Apoya las manos juntas en un escritorio firme que no se deslice.|Da pasos atrás en línea recta.|Baja doblando los codos hacia atrás.|Sube sin abrir los codos.','Usa la pared.','Tarda 3 segundos en bajar.']);

// ----- back and posture -----
n('proneW','B',2,'b',{lying:true,A:{t:90,hip:[0,-7],a1:[80,92],l1:[-90,-90,-90]},B:{t:106,hip:[0,-7],a1:[-70,95],l1:[-90,-90,-90]}},
['Lying W pull','Face down, pull your elbows back into a W.','Lie face down with your arms stretched ahead.|Lift your chest a little, looking at the floor.|Pull your elbows back toward your ribs and squeeze.|Reach forward again and lower.','Keep your chest down and move only the arms.','Hold the squeeze for 3 seconds.'],
['Jalón en W boca abajo','Boca abajo, lleva los codos atrás en W.','Acuéstate boca abajo con los brazos estirados al frente.|Levanta un poco el pecho mirando al piso.|Lleva los codos atrás hacia las costillas y aprieta.|Estira al frente otra vez y baja.','Deja el pecho abajo y mueve solo los brazos.','Sostén 3 segundos.']);
n('swimmer','BC',2,'bs',{lying:true,A:{t:104,hip:[0,-7],a1:[96,96],a2:[-90,-90],l1:[-90,-90,-90]},B:{t:104,hip:[0,-7],a1:[-90,-90],a2:[96,96],l1:[-90,-90,-90]}},
['Prone swimmers','Swap one arm forward and one back.','Lie face down, one arm ahead and one by your side.|Lift your chest a little.|Sweep the arms so they swap places.|Keep the movement smooth and your neck long.','Keep your forehead down.','Lift your legs a little too.'],
['Nadador boca abajo','Cambia un brazo adelante y otro atrás.','Acuéstate boca abajo, un brazo adelante y otro al lado.|Levanta un poco el pecho.|Cambia los brazos de lugar.|Movimiento suave y cuello largo.','Deja la frente apoyada.','Levanta también un poco las piernas.']);
n('crossReach','BH',2,'b',{lying:true,A:{t:90,hip:[0,-7],a1:[90,90],l1:[-90,-90,-90]},B:{t:102,hip:[0,-7],a1:[108,108],a2:[90,90],l1:[-90,-90,-90],l2:[-106,-106,-106]}},
['Opposite arm and leg lift','Face down, lift one arm and the other leg.','Lie face down with arms stretched ahead.|Tighten your bottom.|Lift one arm and the opposite leg a little.|Lower, then lift the other pair.','Lift just the arm or just the leg.','Hold each lift for 3 seconds.'],
['Brazo y pierna cruzados','Boca abajo, sube un brazo y la pierna contraria.','Acuéstate boca abajo con los brazos al frente.|Aprieta el glúteo.|Levanta un poco un brazo y la pierna contraria.|Baja y sube el otro par.','Sube solo el brazo o la pierna.','Sostén cada subida 3 segundos.']);
n('proneHold','B',2,'bs',{lying:true,hold:true,A:{t:90,hip:[0,-7],a1:[92,92],l1:[-90,-90,-90]},B:{t:106,hip:[0,-7],a1:[112,112],l1:[-100,-100,-100]}},
['Superhero hold','Lift chest, arms and legs, and hold.','Lie face down with arms stretched ahead.|Tighten your stomach and bottom.|Lift your arms, chest and legs just off the floor.|Hold while breathing, then lower.','Keep your legs down.','Lift and hold a little longer between rests.'],
['Superhéroe sostenido','Sube pecho, brazos y piernas y sostén.','Acuéstate boca abajo con los brazos al frente.|Aprieta abdomen y glúteo.|Despega un poco brazos, pecho y piernas.|Sostén respirando y baja.','Deja las piernas apoyadas.','Sostén un poco más entre descansos.']);
n('proneSweep','B',3,'bs',{lying:true,A:{t:104,hip:[0,-7],a1:[92,92],l1:[-90,-90,-90]},B:{t:104,hip:[0,-7],a1:[-92,-92],l1:[-90,-90,-90]}},
['Prone arm sweeps','Sweep your arms from front to back.','Lie face down with arms ahead.|Lift your chest and arms a few centimetres.|Sweep your arms wide and back to your hips.|Sweep forward again without touching down.','Rest your forehead and arms between sweeps.','Take 4 seconds each way.'],
['Barridos de brazos boca abajo','Barre los brazos de adelante hacia atrás.','Acuéstate boca abajo con los brazos al frente.|Levanta pecho y brazos unos centímetros.|Lleva los brazos por los lados hasta las caderas.|Regresa al frente sin tocar el piso.','Apoya frente y brazos entre barridos.','Tarda 4 segundos en cada sentido.']);
n('chestPeel','B',1,'b',{lying:true,A:{t:90,hip:[0,-7],a1:[30,128],l1:[-90,-90,-90]},B:{t:106,hip:[0,-7],a1:[30,128],l1:[-90,-90,-90]}},
['Small chest lift','Face down, peel your chest up a little.','Lie face down with your hands under your forehead.|Keep your feet on the floor.|Lift your head, hands and chest a little together.|Lower slowly.','Lift only your forehead.','Hold at the top for 3 seconds.'],
['Elevación corta de pecho','Boca abajo, despega un poco el pecho.','Acuéstate boca abajo con las manos bajo la frente.|Mantén los pies apoyados.|Levanta juntos un poco cabeza, manos y pecho.|Baja despacio.','Despega solo la frente.','Sostén 3 segundos arriba.']);
n('hingeRow1','B',1,'b',{A:{t:132,a1:[8,8],a2:[-78,12],l1:[14,-10,90]},B:{t:132,a1:[-78,12],a2:[8,8],l1:[14,-10,90]}},
['Alternating bent-over row','Hinge forward and row one arm at a time.','Soften your knees and tip your chest forward, back flat.|Let both arms hang.|Pull one elbow back past your ribs.|Lower it as the other one pulls.','Lean less.','Hold each pull for 2 seconds.'],
['Remo alternado inclinado','Inclinado, rema con un brazo a la vez.','Suelta las rodillas e inclina el pecho con la espalda recta.|Deja colgar los brazos.|Lleva un codo atrás, más allá de las costillas.|Bájalo mientras sube el otro.','Inclínate menos.','Sostén cada tirón 2 segundos.']);
n('hingeY','BU',2,'bs',{A:{t:128,a1:[6,6],l1:[14,-10,90]},B:{t:128,a1:[112,112],l1:[14,-10,90]}},
['Hinged Y raise','Lean forward and raise your arms ahead.','Tip your chest forward with a flat back and soft knees.|Let your arms hang, thumbs up.|Raise them forward until they line up with your body.|Lower slowly.','Bend your elbows or stand taller.','Hold at the top for 2 seconds.'],
['Y inclinada','Inclinado, sube los brazos al frente.','Inclina el pecho con la espalda recta y rodillas sueltas.|Deja colgar los brazos, pulgares arriba.|Súbelos al frente hasta la línea del cuerpo.|Baja despacio.','Dobla los codos o inclínate menos.','Sostén 2 segundos arriba.']);
n('hingeFly','B',1,'b',{A:{t:128,a1:[6,6],l1:[14,-10,90]},B:{t:128,a1:[-84,-84],l1:[14,-10,90]}},
['Hinged reverse sweep','Lean forward and sweep your arms back.','Tip your chest forward, back flat, knees soft.|Let your arms hang below your shoulders.|Sweep straight arms back toward your hips.|Squeeze your shoulder blades, then return.','Bend your elbows.','Take 3 seconds to return.'],
['Barrido atrás inclinado','Inclinado, lleva los brazos atrás.','Inclina el pecho con la espalda recta y rodillas sueltas.|Deja colgar los brazos bajo los hombros.|Llévalos estirados hacia atrás, hacia las caderas.|Aprieta los omóplatos y regresa.','Dobla los codos.','Tarda 3 segundos en volver.']);
n('hingeKick','BU',1,'b',{A:{t:132,a1:[-70,25],l1:[14,-10,90]},B:{t:132,a1:[-70,-70],l1:[14,-10,90]}},
['Hinged elbow straightens','Elbows high by your ribs, straighten back.','Tip your chest forward with a flat back.|Lift your elbows beside your ribs, hands hanging.|Straighten your arms back without moving the elbows.|Bend them again slowly.','Do one arm at a time.','Hold straight for 2 seconds.'],
['Extensión de codos inclinado','Codos altos junto al cuerpo, estira hacia atrás.','Inclina el pecho con la espalda recta.|Sube los codos junto a las costillas, manos colgando.|Estira los brazos atrás sin mover los codos.|Vuelve a doblar despacio.','Un brazo a la vez.','Sostén estirado 2 segundos.']);
n('hingeHold','BH',2,'b',{hold:true,A:{t:140,a1:[-30,40],l1:[14,-10,90]},B:{t:125,a1:[-95,-20],l1:[16,-12,90]}},
['Hinge and squeeze hold','Hold a forward lean with elbows back.','Stand with soft knees and push your bottom back.|Tip forward until you feel your back and legs working.|Pull your elbows back and squeeze.|Hold with a flat back, breathing.','Lean only a little.','Reach your arms out ahead while you hold.'],
['Bisagra sostenida','Quédate inclinado con los codos atrás.','Párate con las rodillas sueltas y lleva el glúteo atrás.|Inclínate hasta sentir la espalda y las piernas.|Lleva los codos atrás y aprieta.|Sostén con la espalda recta, respirando.','Inclínate poco.','Estira los brazos al frente mientras sostienes.']);
n('wallW','B',1,'',{props:[{wall:-32}],A:{a1:[25,115]},B:{a1:[-22,148]}},
['Wall W squeeze','Draw your elbows back to the wall.','Stand with your back a step from the wall, elbows bent.|Keep your forearms up in front of you.|Draw your elbows back until they touch the wall.|Squeeze, then relax.','Stand closer so the move is smaller.','Hold the squeeze for 3 seconds.'],
['Apretón en W en la pared','Lleva los codos atrás hacia la pared.','Párate a un paso corto de la pared con los codos doblados.|Antebrazos arriba frente a ti.|Lleva los codos atrás hasta tocar la pared.|Aprieta y relaja.','Párate más cerca para moverte menos.','Sostén 3 segundos.']);
n('wallTall','B',1,'',{hold:true,props:[{wall:-28}],A:{a1:[6,6]},B:{a1:[-18,-8],h:182}},
['Wall posture hold','Stand tall against the wall and breathe.','Put your heels a little out from the wall.|Rest your bottom, upper back and head against it.|Turn your palms forward and draw your shoulders back.|Hold tall while breathing slowly.','Step the heels further out.','Raise your arms overhead against the wall.'],
['Postura contra la pared','Párate alto contra la pared y respira.','Pon los talones un poco separados de la pared.|Apoya glúteo, espalda alta y cabeza.|Gira las palmas al frente y lleva los hombros atrás.|Sostén erguido respirando despacio.','Separa más los talones.','Sube los brazos pegados a la pared.']);
n('seatRow','B',1,'',{props:chair,anchor:'f2',A:{...seated,a1:[88,92]},B:{...seated,a1:[-55,88]}},
['Seated squeeze row','Sit tall and pull your elbows back.','Sit tall near the front of a chair, arms reaching forward.|Make gentle fists.|Pull your elbows back past your ribs.|Squeeze your shoulder blades, then reach forward.','Pull more gently.','Hold the squeeze for 3 seconds.'],
['Remo sentado','Sentado y erguido, lleva los codos atrás.','Siéntate erguido cerca del borde, brazos al frente.|Cierra los puños con suavidad.|Lleva los codos atrás, más allá de las costillas.|Aprieta los omóplatos y vuelve al frente.','Tira más suave.','Sostén 3 segundos.']);
n('seatExt','B',1,'b',{props:chair,anchor:'f2',A:{t:138,a1:[40,150],l1:[90,0,90]},B:{t:180,a1:[10,150],l1:[90,0,90]}},
['Seated back raise','Fold forward a little, then sit tall.','Sit near the front of a chair, arms crossed on your chest.|Lean forward with a flat back.|Come up slowly until you are sitting tall.|Gently draw your shoulders back.','Lean forward less.','Reach your arms ahead as you lean.'],
['Extensión de espalda sentado','Inclínate un poco y vuelve a erguirte.','Siéntate cerca del borde con los brazos cruzados en el pecho.|Inclínate con la espalda recta.|Sube despacio hasta quedar erguido.|Lleva suave los hombros atrás.','Inclínate menos.','Estira los brazos al frente al inclinarte.']);
n('seatY','BU',2,'s',{props:chair,anchor:'f2',A:{t:150,a1:[15,20],l1:[90,0,90]},B:{t:150,a1:[138,140],l1:[90,0,90]}},
['Seated Y lift','Lean forward in the chair and lift your arms.','Sit near the front of a chair and lean forward, back flat.|Let your arms hang beside your legs.|Lift them up and forward to line up with your ears.|Lower slowly.','Lift with bent elbows.','Hold at the top for 2 seconds.'],
['Y sentado','Inclinado en la silla, sube los brazos.','Siéntate cerca del borde e inclínate con la espalda recta.|Deja colgar los brazos junto a las piernas.|Súbelos al frente hasta la altura de las orejas.|Baja despacio.','Sube con los codos doblados.','Sostén 2 segundos arriba.']);
n('backArch','BW',1,'b',{A:{t:180,a1:[-35,45]},B:{t:194,a1:[-35,45]}},
['Small standing back bend','Hands on your lower back, lean back a little.','Stand with feet hip-wide.|Place your hands on your lower back.|Lift your chest and lean back only a little.|Return to standing tall.','Just lift your chest.','Hold the bend for 3 seconds.'],
['Extensión suave de pie','Manos en la espalda baja y un leve arqueo.','Párate con los pies al ancho de las caderas.|Pon las manos en la espalda baja.|Sube el pecho e inclínate atrás muy poco.|Regresa a la posición erguida.','Solo sube el pecho.','Sostén 3 segundos.']);
n('elbowDrive','BC',1,'s',{lying:true,A:{...lie,a1:[-62,178]},B:{...lie,t:101,a1:[-70,176]}},
['Lying elbow press','On your back, press your elbows to lift your upper back.','Lie on your back, knees bent, upper arms on the floor.|Point your forearms up.|Press your elbows down so your upper back lifts a little.|Hold a moment and lower.','Press without lifting.','Hold the lift for 3 seconds.'],
['Empuje de codos acostado','Boca arriba, empuja con los codos y sube la espalda.','Acuéstate boca arriba, rodillas dobladas, brazos apoyados.|Antebrazos hacia el techo.|Empuja con los codos para despegar un poco la espalda alta.|Sostén un momento y baja.','Empuja sin despegarte.','Sostén 3 segundos arriba.']);
n('floorW','B',1,'',{lying:true,A:{...lie,a1:[-75,178]},B:{...lie,a1:[100,100]}},
['Lying arm slides','On your back, slide your arms overhead and back.','Lie on your back, knees bent, elbows bent on the floor.|Keep your lower back gently down.|Slide your arms overhead, staying close to the floor.|Draw your elbows back down to your ribs.','Slide only part of the way.','Press your arms into the floor as you slide.'],
['Deslizamientos acostado','Boca arriba, desliza los brazos arriba y vuelve.','Acuéstate boca arriba, rodillas dobladas, codos doblados en el piso.|Mantén la espalda baja apoyada suave.|Desliza los brazos sobre la cabeza pegados al piso.|Baja los codos hacia las costillas.','Desliza solo una parte.','Presiona los brazos contra el piso al deslizar.']);

// ----- stomach and core -----
const legsUp={t:90,hip:[0,-7],a1:[-90,-90],l1:[180,180,90]};
n('toeReach','C',3,'b',{lying:true,A:{...legsUp,a1:[178,180]},B:{...legsUp,t:112,a1:[158,168]}},
['Toe-reach crunch','Legs up, reach toward your feet.','Lie on your back and raise your legs, knees soft.|Point your arms at the ceiling.|Lift your head and shoulders and reach toward your toes.|Lower slowly, keeping your lower back down.','Bend your knees to a right angle.','Hold at the top for 2 seconds.'],
['Abdominal hacia los pies','Piernas arriba, estira las manos hacia los pies.','Acuéstate boca arriba y sube las piernas, rodillas suaves.|Brazos hacia el techo.|Levanta cabeza y hombros hacia las puntas de los pies.|Baja despacio con la espalda baja apoyada.','Dobla las rodillas en ángulo recto.','Sostén 2 segundos arriba.']);
n('bicycle','C',3,'b',{lying:true,A:{t:106,hip:[0,-7],a1:[60,-120],l1:[196,-96,-90],l2:[-106,-106,180]},B:{t:106,hip:[0,-7],a1:[60,-120],l1:[-106,-106,180],l2:[196,-96,-90]}},
['Slow bicycle','Pedal slowly while your shoulders stay lifted.','Lie on your back, hands lightly behind your head.|Lift your shoulders and bring your knees over your hips.|Stretch one leg out as you turn toward the other knee.|Swap slowly, keeping your lower back down.','Keep your head down and only move the legs.','Pause 2 seconds on each side.'],
['Bicicleta lenta','Pedalea despacio con los hombros arriba.','Acuéstate boca arriba, manos suaves detrás de la cabeza.|Levanta los hombros y lleva las rodillas sobre las caderas.|Estira una pierna y gira hacia la otra rodilla.|Cambia despacio sin despegar la espalda baja.','Deja la cabeza apoyada y mueve solo las piernas.','Pausa de 2 segundos en cada lado.']);
n('tableHold','C',1,'b',{lying:true,hold:true,A:lie,B:{...tabletop,a1:[180,180]}},
['Tabletop hold','Knees over hips, hold and breathe.','Lie on your back with knees bent.|Lift one foot, then the other, until knees are over hips.|Press your lower back gently down and reach your arms up.|Hold while breathing, then lower one foot at a time.','Hold with one foot on the floor.','Push your hands against your thighs as you hold.'],
['Mesa sostenida','Rodillas sobre las caderas; sostén y respira.','Acuéstate boca arriba con las rodillas dobladas.|Sube un pie y luego el otro hasta dejar las rodillas sobre las caderas.|Presiona suave la espalda baja y estira los brazos arriba.|Sostén respirando y baja un pie a la vez.','Deja un pie apoyado.','Empuja las manos contra los muslos.']);
n('toeTap','C',1,'b',{lying:true,A:tabletop,B:{...tabletop,l1:[232,-50,-70],l2:[190,-90,-90]}},
['Tabletop toe taps','Lower one foot to tap, then the other.','Lie on your back and bring your knees over your hips.|Rest your arms by your sides and tighten your stomach.|Lower one foot to tap the floor, knee still bent.|Lift it back and swap.','Tap only halfway down.','Take 3 seconds to lower each foot.'],
['Toques de punta en mesa','Baja un pie a tocar y luego el otro.','Acuéstate boca arriba y lleva las rodillas sobre las caderas.|Brazos a los lados y abdomen firme.|Baja un pie hasta tocar el piso, con la rodilla doblada.|Súbelo y cambia.','Baja solo hasta la mitad.','Tarda 3 segundos en bajar cada pie.']);
n('flutter','C',3,'b',{lying:true,A:{t:90,hip:[0,-7],a1:[-90,-90],l1:[-118,-118,-118],l2:[-100,-100,-100]},B:{t:90,hip:[0,-7],a1:[-90,-90],l1:[-100,-100,-100],l2:[-118,-118,-118]}},
['Small flutter kicks','Straight legs low, small quick kicks.','Lie on your back with your hands under your hips.|Press your lower back down.|Lift both straight legs a little and kick up and down in small beats.|Stop if your back lifts.','Kick higher up, or bend your knees.','Keep the legs lower, without arching.'],
['Patadas cortas','Piernas estiradas y bajas, patadas pequeñas.','Acuéstate boca arriba con las manos bajo las caderas.|Presiona la espalda baja contra el piso.|Levanta un poco las piernas y muévelas arriba y abajo en golpes cortos.|Para si la espalda se despega.','Más arriba o con rodillas dobladas.','Piernas más bajas sin arquear.']);
n('scissorUp','C',3,'b',{lying:true,A:{...legsUp,l1:[182,182,90],l2:[-138,-138,-138]},B:{...legsUp,l1:[-138,-138,-138],l2:[182,182,90]}},
['Leg scissors','Swap your straight legs slowly in the air.','Lie on your back, arms by your sides.|Raise both legs, knees soft.|Lower one leg partway while the other stays up.|Swap in a slow, controlled way.','Bend your knees.','Lower each leg further without arching.'],
['Tijeras de piernas','Alterna las piernas estiradas en el aire.','Acuéstate boca arriba con los brazos a los lados.|Sube las dos piernas, rodillas suaves.|Baja una a media altura mientras la otra queda arriba.|Cambia despacio y con control.','Dobla las rodillas.','Baja más cada pierna sin arquear.']);
n('legLower','C',2,'b',{lying:true,A:tabletop,B:{...tabletop,l1:[232,-52,-90]}},
['Bent-knee leg lower','Lower both bent legs toward the floor and lift.','Lie on your back with knees over your hips.|Press your lower back gently down.|Lower both feet toward the floor, keeping the knees bent.|Stop before your back lifts, then come back.','Lower one foot at a time.','Take 4 seconds to lower.'],
['Bajada de piernas dobladas','Baja las dos piernas dobladas y vuelve.','Acuéstate boca arriba con las rodillas sobre las caderas.|Presiona suave la espalda baja.|Baja los dos pies hacia el piso con las rodillas dobladas.|Para antes de arquear y regresa.','Baja un pie a la vez.','Tarda 4 segundos en bajar.']);
n('revCrunch','C',2,'b',{lying:true,A:tabletop,B:{t:96,hip:[8,-18],a1:[-88,-88],l1:[150,-82,-90]}},
['Reverse crunch','Curl your hips up off the floor.','Lie on your back, knees bent over your hips, arms by your sides.|Tighten your stomach.|Curl your hips a few centimetres off the floor, knees toward chest.|Lower slowly without swinging.','Just press your back down and breathe out.','Take 3 seconds to lower.'],
['Abdominal inverso','Despega las caderas del piso.','Acuéstate boca arriba, rodillas sobre las caderas, brazos a los lados.|Aprieta el abdomen.|Enrolla la cadera unos centímetros, rodillas hacia el pecho.|Baja despacio sin balancearte.','Solo presiona la espalda y exhala.','Tarda 3 segundos en bajar.']);
n('bugArms','C',1,'',{lying:true,A:{...tabletop,a1:[180,180]},B:{...tabletop,a1:[98,96],a2:[180,180]}},
['Dead bug, arms only','Legs stay still while one arm reaches back.','Lie on your back with knees over your hips, arms up.|Press your lower back gently down.|Reach one arm back toward the floor behind your head.|Bring it up and swap.','Keep your feet on the floor.','Reach both arms back together.'],
['Brazos alternos en mesa','Piernas quietas; un brazo va atrás.','Acuéstate boca arriba, rodillas sobre las caderas y brazos arriba.|Presiona suave la espalda baja.|Lleva un brazo atrás hacia el piso.|Súbelo y cambia.','Deja los pies apoyados.','Lleva los dos brazos atrás a la vez.']);
n('hollow','C',3,'b',{lying:true,hold:true,A:lie,B:{t:112,hip:[0,-7],a1:[-96,-96],l1:[196,-100,-100]}},
['Tucked hollow hold','Shoulders up, knees in, and hold.','Lie on your back with knees bent.|Lift your feet so your knees are over your hips.|Lift your head and shoulders, arms reaching past your thighs.|Hold with your lower back down, breathing.','Keep your head on the floor.','Straighten your legs a little more.'],
['Hueco recogido','Hombros arriba, rodillas adentro, y sostén.','Acuéstate boca arriba con las rodillas dobladas.|Sube los pies hasta dejar las rodillas sobre las caderas.|Levanta cabeza y hombros, brazos junto a los muslos.|Sostén con la espalda baja apoyada, respirando.','Deja la cabeza apoyada.','Estira un poco más las piernas.']);
n('bridgeArms','CH',1,'',{lying:true,A:{...br,a1:[-90,-90]},B:{...br,a1:[105,100]}},
['Bridge with arm reach','Hold your hips up and reach your arms overhead.','Lie on your back, knees bent, feet flat.|Lift your hips into a bridge.|Raise your arms over your head toward the floor behind.|Bring them back, keeping your hips up, then lower.','Keep your hips down and just move the arms.','Move your arms more slowly.'],
['Puente con brazos atrás','Sostén la cadera arriba y lleva los brazos atrás.','Acuéstate boca arriba, rodillas dobladas, pies apoyados.|Sube la cadera en puente.|Lleva los brazos sobre la cabeza hacia atrás.|Regrésalos con la cadera arriba y baja.','Deja la cadera abajo y mueve solo los brazos.','Mueve los brazos más despacio.']);
n('sideCurl','C',2,'b',{lying:true,A:{...sl,a1:[20,95],a2:[-90,-90],l1:[-70,-105,-90]},B:{...sl,t:112,a1:[20,95],a2:[-95,-95],l1:[-70,-105,-90],l2:[-70,-105,-90]}},
['Side-lying crunch','On your side, lift your head and shoulders.','Lie on your side with knees bent.|Rest the top hand along your thigh.|Lift your head and shoulders sideways, sliding that hand down.|Lower slowly. Swap sides halfway.','Lift just your head.','Hold at the top for 2 seconds.'],
['Abdominal de lado','De lado, levanta cabeza y hombros.','Acuéstate de lado con las rodillas dobladas.|Apoya la mano de arriba sobre el muslo.|Levanta cabeza y hombros hacia el lado deslizando esa mano.|Baja despacio. Cambia de lado a la mitad.','Levanta solo la cabeza.','Sostén 2 segundos arriba.']);
n('plankKnee','CK',2,'w',{anchor:'f2',props:[{wall:78}],A:{t:158,a1:[63,180],l1:[-22,-22,90]},B:{t:158,a1:[63,180],l1:[62,-30,70],l2:[-22,-22,90]}},
['Wall plank knee drive','Hold the plank and bring one knee forward.','Set your forearms on the wall and step back into a plank.|Tighten your stomach.|Bring one knee toward the wall.|Step back and swap, keeping your hips still.','Stand closer to the wall.','Move faster while staying steady.'],
['Plancha con rodilla','En plancha, lleva una rodilla al frente.','Apoya los antebrazos en la pared y da pasos atrás hasta la plancha.|Aprieta el abdomen.|Lleva una rodilla hacia la pared.|Regresa y cambia sin mover la cadera.','Párate más cerca de la pared.','Más rápido sin perder firmeza.']);
n('plankArm','C',3,'sw',{props:wallP,A:{t:162,a1:{to:[80,-116]},l1:[-18,-18,90]},B:{t:162,a1:[150,150],a2:{to:[80,-116]},l1:[-18,-18,90]}},
['Wall plank arm reach','Hands on the wall, lift one arm without tilting.','Put your hands on the wall, arms straight, and step back.|Set your feet wide and tighten your stomach.|Reach one arm up without letting your body turn.|Put it back and swap.','Stand closer to the wall.','Bring your feet together.'],
['Plancha con brazo arriba','Manos en la pared; sube un brazo sin girar.','Apoya las manos en la pared, brazos rectos, y da un paso atrás.|Separa los pies y aprieta el abdomen.|Sube un brazo sin dejar que el cuerpo gire.|Apóyalo y cambia.','Párate más cerca.','Junta los pies.']);
n('deskClimb','CK',2,'w',{anchor:'f2',props:desk,A:{t:142,a1:deskHand,l1:[-38,-38,90]},B:{t:142,a1:deskHand,l1:[52,-35,60],l2:[-38,-38,90]}},
['Slow desk climbers','Hands on the desk, bring each knee in.','Put your hands on a sturdy desk that will not slide and step back.|Keep a straight line from head to heels.|Draw one knee toward your chest.|Step it back and swap.','Use the wall instead.','Alternate faster, without bouncing.'],
['Escaladores en escritorio','Manos en el escritorio, lleva cada rodilla al frente.','Apoya las manos en un escritorio firme que no se deslice y da pasos atrás.|Mantén una línea recta de cabeza a talones.|Lleva una rodilla hacia el pecho.|Regresa el pie y cambia.','Usa la pared.','Alterna más rápido sin rebotar.']);
n('deskLift','CH',3,'wb',{anchor:'f2',props:desk,A:{t:142,a1:deskHand,l1:[-38,-38,90]},B:{t:142,a1:deskHand,l1:[-68,-68,0],l2:[-38,-38,90]}},
['Desk plank leg lift','Plank on the desk and lift one leg.','Put your hands on a sturdy desk and step into a plank.|Squeeze your bottom.|Lift one straight leg a little without arching.|Lower it and swap.','Just tap the toe out to the side.','Hold each lift for 3 seconds.'],
['Plancha con pierna arriba','Plancha en el escritorio y sube una pierna.','Apoya las manos en un escritorio firme y entra en plancha.|Aprieta el glúteo.|Sube un poco una pierna estirada sin arquear.|Bájala y cambia.','Solo toca al lado con la punta.','Sostén cada subida 3 segundos.']);
n('standCross','C',1,'',{anchor:'f2',A:{a1:[165,185],l1:[-8,-12,60]},B:{t:166,a1:[60,110],l1:[86,0,80],l2:[0,0,90]}},
['Standing cross crunch','Bring the opposite elbow toward the knee.','Stand tall with your hands up by your head.|Lift one knee.|Turn and bring the opposite elbow toward it.|Stand tall again and swap sides.','Lift the knee less.','Hold the knee and elbow together for 2 seconds.'],
['Cruce de codo y rodilla','Lleva el codo contrario hacia la rodilla.','Párate erguido con las manos junto a la cabeza.|Sube una rodilla.|Gira y acerca el codo contrario.|Vuelve a erguirte y cambia de lado.','Sube menos la rodilla.','Sostén codo y rodilla 2 segundos.']);
n('sideKnee','CK',1,'h',{front:true,anchor:'f2',A:{a1:[150,-150],l1:[6,6]},B:{a1:[62,-150],a2:[160,-145],l1:[72,-12],l2:[5,5]}},
['Side knee crunch','Lift a knee out to the side toward your elbow.','Stand tall with your hands behind your head.|Lift one knee out to the side.|Bend sideways to bring the elbow toward it.|Return and swap, or repeat one side then the other.','Tap the toe out instead of lifting.','Pause 2 seconds at the top.'],
['Rodilla al codo de lado','Sube la rodilla al lado, hacia el codo.','Párate erguido con las manos detrás de la cabeza.|Sube una rodilla hacia el lado.|Inclínate para acercar el codo.|Regresa y cambia de lado.','Solo toca al lado con la punta.','Pausa de 2 segundos arriba.']);
n('twist','CW',1,'b',{front:true,A:{a1:[78,-100],a2:[55,160],l1:[12,12]},B:{a1:[55,160],a2:[78,-100],l1:[12,12]}},
['Standing twist','Turn your upper body side to side, hips still.','Stand with feet a bit wider than hips, knees soft.|Bend your arms in front of your chest.|Turn your chest to one side, keeping hips forward.|Come through the middle and turn the other way.','Make a smaller turn.','Stretch your arms out as you turn.'],
['Giro de pie','Gira el torso de lado a lado, caderas quietas.','Párate con los pies más abiertos que las caderas y rodillas sueltas.|Dobla los brazos frente al pecho.|Gira el pecho a un lado con las caderas al frente.|Pasa por el centro y gira al otro.','Giro más pequeño.','Estira los brazos al girar.']);
n('windmill','CW',1,'b',{front:true,A:{a1:[92,92],l1:[18,18]},B:{t:144,a1:[18,18],a2:[150,150],l1:[18,18]}},
['Standing windmill','Reach one hand down toward the opposite side.','Stand with feet wide and arms out to the sides.|Soften your knees.|Bend and reach one hand toward the opposite shin.|Stand up and reach to the other side.','Reach only to the thigh.','Take 3 seconds on each reach.'],
['Molino de pie','Lleva una mano hacia la pierna contraria.','Párate con los pies abiertos y brazos a los lados.|Suelta las rodillas.|Inclínate y lleva una mano hacia la espinilla contraria.|Sube y ve al otro lado.','Llega solo hasta el muslo.','Tarda 3 segundos en cada lado.']);
n('leanHold','C',1,'b',{hold:true,props:chair,anchor:'f2',A:seated,B:{t:204,a1:[75,80],l1:[90,0,90]}},
['Seated lean-back hold','Lean back a little from your hips and hold.','Sit near the front of a chair, feet flat.|Reach your arms forward.|Lean back with a long spine until your stomach works.|Hold while breathing, then sit up.','Lean back less and hold the seat.','Lift one foot while you hold.'],
['Inclinación atrás sentado','Inclínate un poco atrás desde la cadera y sostén.','Siéntate cerca del borde con los pies planos.|Estira los brazos al frente.|Inclínate atrás con la espalda larga hasta sentir el abdomen.|Sostén respirando y vuelve.','Inclínate menos y agárrate del asiento.','Levanta un pie mientras sostienes.']);
n('seatBike','C',2,'b',{props:chair,A:{hip:[-40,-38],t:200,a1:[150,-150],l1:[128,28,90],l2:[96,70,120]},B:{hip:[-40,-38],t:200,a1:[150,-150],l1:[96,70,120],l2:[128,28,90]}},
['Seated bicycle','Lean back in the chair and pedal.','Sit near the front of a sturdy chair and lean back a little.|Hold the seat, or put your hands behind your head.|Draw one knee in as the other stretches out.|Swap in a slow pedal.','Hold the seat and keep the pedals small.','Pedal slower with straighter legs.'],
['Bicicleta sentado','Inclínate atrás en la silla y pedalea.','Siéntate cerca del borde de una silla firme e inclínate un poco atrás.|Agárrate del asiento o pon las manos tras la cabeza.|Recoge una rodilla mientras estiras la otra.|Alterna en un pedaleo lento.','Agárrate y pedalea corto.','Más lento con las piernas más estiradas.']);
n('seatV','C',3,'b',{props:chair,A:{hip:[-40,-38],t:202,a1:[-10,0],l1:[96,20,90]},B:{hip:[-40,-38],t:202,a1:[-10,0],l1:[116,108,120]}},
['Seated V lift','Hold the seat and lift both legs out straight.','Sit near the front of a sturdy chair, hands gripping the seat.|Lean back a little.|Lift both feet and straighten your legs as far as you can.|Bend your knees and lower.','Keep your knees bent.','Hold straight for 3 seconds.'],
['V sentado','Agarrado al asiento, estira las dos piernas.','Siéntate cerca del borde de una silla firme, manos en el asiento.|Inclínate un poco atrás.|Sube los dos pies y estira las piernas lo que puedas.|Dobla las rodillas y baja.','Mantén las rodillas dobladas.','Sostén estirado 3 segundos.']);
n('seatCrunch','C',1,'',{props:chair,anchor:'f2',A:{a1:[160,-150],l1:[90,0,90]},B:{t:160,a1:[65,130],l1:[118,20,90],l2:[90,0,90]}},
['Seated knee to elbow','Sit and bring one knee up to meet your elbows.','Sit tall with your hands by your head.|Tighten your stomach.|Lift one knee as you curl your chest toward it.|Sit tall again and swap.','Lift only the heel.','Hold each crunch for 2 seconds.'],
['Rodilla al codo sentado','Sentado, sube una rodilla hacia los codos.','Siéntate erguido con las manos junto a la cabeza.|Aprieta el abdomen.|Sube una rodilla mientras acercas el pecho.|Vuelve a erguirte y cambia.','Levanta solo el talón.','Sostén cada vez 2 segundos.']);
n('highArmMarch','CK',1,'s',{anchor:'f2',A:{a1:[172,178],l1:[0,0,90]},B:{a1:[172,178],l1:[78,0,80],l2:[0,0,90]}},
['Overhead march','March with both arms held up high.','Stand tall and reach both arms overhead.|Tighten your stomach.|March slowly, lifting one knee at a time.|Keep your ribs down and arms up.','Keep hands on your head.','Lift your knees to hip height.'],
['Marcha con brazos arriba','Marcha con los brazos estirados hacia arriba.','Párate erguido con los brazos sobre la cabeza.|Aprieta el abdomen.|Marcha despacio subiendo una rodilla a la vez.|Costillas abajo y brazos arriba.','Deja las manos en la cabeza.','Sube las rodillas hasta la cadera.']);

// ----- walking pace and light cardio (no jumping) -----
n('stepJack','K',1,'s',{front:true,anchor:'f2',A:{a1:[12,12],l1:[5,5]},B:{a1:[155,170],l1:[34,34],l2:[5,5]}},
['Step jack','A jumping jack without the jump.','Stand with feet together, arms down.|Step one foot out to the side as both arms swing up.|Step back in as the arms come down.|Do the same on the other side.','Raise your arms only to shoulder height.','Step wider and faster.'],
['Jumping jack sin salto','Abre un pie y sube los brazos, sin saltar.','Párate con los pies juntos y brazos abajo.|Abre un pie al lado mientras suben los brazos.|Regresa mientras bajan los brazos.|Haz lo mismo del otro lado.','Sube los brazos solo hasta los hombros.','Pasos más amplios y rápidos.']);
n('highMarch','K',2,'ka',{A:{hip:[0,-78],a1:[-30,60],a2:[60,130],l1:[98,0,80],l2:[0,0,90]},B:{hip:[0,-78],a1:[60,130],a2:[-30,60],l1:[0,0,90],l2:[98,0,80]}},
['High-knee march','March with knees up and arms pumping.','Stand tall with elbows bent.|Lift one knee to hip height as the opposite arm swings forward.|Put it down softly and lift the other.|Keep a steady, quick rhythm.','Lift the knees lower.','Go faster without jumping.'],
['Marcha de rodillas altas','Marcha subiendo las rodillas y moviendo los brazos.','Párate erguido con los codos doblados.|Sube una rodilla a la altura de la cadera mientras avanza el brazo contrario.|Apoya suave y sube la otra.|Ritmo parejo y vivo.','Sube menos las rodillas.','Más rápido sin saltar.']);
n('heelSeat','K',1,'k',{A:{hip:[0,-78],a1:[30,100],a2:[-20,60],l1:[8,-92,-10],l2:[0,0,90]},B:{hip:[0,-78],a1:[-20,60],a2:[30,100],l1:[0,0,90],l2:[8,-92,-10]}},
['Heel-to-seat march','March by kicking your heels back.','Stand tall with arms bent.|Bring one heel up toward your bottom.|Put it down and bring the other up.|Keep your knees pointing down and pump your arms.','Hold the wall and go slowly.','Quicken the pace, staying light.'],
['Talones al glúteo','Marcha llevando los talones atrás.','Párate erguido con los brazos doblados.|Lleva un talón hacia el glúteo.|Apóyalo y sube el otro.|Rodillas hacia abajo y mueve los brazos.','Apóyate en la pared y ve despacio.','Acelera sin golpear.']);
n('skater','K',2,'ka',{front:true,anchor:'f2',A:{a1:[55,70],a2:[10,-40],l1:[34,6],l2:[-22,-30]},B:{a1:[10,-40],a2:[55,70],l1:[-22,-30],l2:[34,6]}},
['Slow skater step','Step side to side, sweeping one foot behind.','Stand with feet hip-wide, knees soft.|Step wide to one side and sweep the other foot behind.|Swing your arms across.|Step to the other side without hopping.','Skip the back sweep.','Bend lower and move faster.'],
['Paso de patinador lento','Paso de lado a lado, con un pie por detrás.','Párate con los pies al ancho de las caderas, rodillas sueltas.|Da un paso amplio a un lado y pasa el otro pie por detrás.|Cruza los brazos con el movimiento.|Ve al otro lado sin brincar.','Sin pasar el pie atrás.','Más abajo y más rápido.']);
n('kneeClap','K',2,'ka',{anchor:'f2',A:{a1:[96,96],l1:[0,0,90]},B:{t:170,a1:[40,75],l1:[96,0,80],l2:[0,0,90]}},
['Knee lift with clap','Lift a knee and clap under it.','Stand tall with arms forward.|Lift one knee high.|Clap your hands under that thigh.|Stand tall and switch legs.','Clap above the knee.','Speed up the switch.'],
['Rodilla con palmada','Sube una rodilla y aplaude por debajo.','Párate erguido con los brazos al frente.|Sube bien una rodilla.|Aplaude por debajo de ese muslo.|Vuelve a erguirte y cambia.','Aplaude por encima de la rodilla.','Cambia más rápido.']);
n('boxStep','K',1,'',{anchor:'f2',A:{a1:[40,100],a2:[-25,50],l1:[24,14,100],l2:[-14,-18,70]},B:{a1:[-25,50],a2:[40,100],l1:[-14,-18,70],l2:[24,14,100]}},
['Box step','Step forward and back in a small square.','Stand with feet together.|Step one foot forward, then the other beside it wider.|Step the first foot back, then the second.|Keep the square small and swing your arms.','Step without moving the arms.','Make a bigger square, faster.'],
['Paso en cuadro','Pasos al frente y atrás formando un cuadro.','Párate con los pies juntos.|Adelanta un pie y luego el otro, separados.|Regresa el primero y luego el segundo.|Cuadro pequeño, moviendo los brazos.','Sin mover los brazos.','Cuadro más grande y rápido.']);
n('sideWalk','K',1,'a',{front:true,anchor:'f2',A:{a1:[40,-20],l1:[24,24],l2:[2,2]},B:{a1:[40,-20],l1:[2,2],l2:[-4,-4]}},
['Side walk','Walk sideways a few steps and back.','Stand with knees soft and feet together.|Step to one side, then bring the other foot in.|Take three steps that way.|Walk back the other way.','Take one step each side.','Stay lower with bent knees.'],
['Caminar de lado','Unos pasos de lado y regresa.','Párate con las rodillas sueltas y pies juntos.|Da un paso a un lado y junta el otro pie.|Da tres pasos en esa dirección.|Regresa hacia el otro lado.','Un paso a cada lado.','Más abajo, con las rodillas dobladas.']);
n('hooks','KU',1,'s',{front:true,A:{a1:[78,-175],a2:[78,-175],l1:[12,12]},B:{a1:[85,-95],a2:[78,-175],l1:[12,12]}},
['Hook punches','Swing bent-arm punches across your body.','Stand with feet hip-wide, elbows bent at shoulder height.|Swing one fist across in front of your face.|Turn your chest a little with it.|Return and swing the other.','Punch lower and slower.','Punch faster and add a small knee bend.'],
['Ganchos','Golpes en gancho cruzando el cuerpo.','Párate con los pies al ancho de las caderas, codos doblados a la altura de los hombros.|Lleva un puño cruzando frente a la cara.|Gira un poco el pecho.|Regresa y cambia.','Más bajo y lento.','Más rápido con una leve flexión.']);
n('toeJog','K',1,'a',{A:{hip:[0,-78],a1:[10,95],a2:[35,125],l1:[0,0,55],l2:[22,-20,60]},B:{hip:[0,-78],a1:[35,125],a2:[10,95],l1:[22,-20,60],l2:[0,0,55]}},
['Soft jog','Jog in place while your toes stay down.','Stand tall, elbows bent.|Keep the balls of your feet on the floor.|Lift one heel, then the other, quickly and softly.|Pump your arms with the rhythm.','Slow it to a walk.','Go as fast as you can stay quiet.'],
['Trote suave','Trota en el sitio sin despegar las puntas.','Párate erguido con los codos doblados.|Mantén las puntas en el piso.|Levanta un talón y luego el otro, rápido y suave.|Mueve los brazos al ritmo.','Ve a paso de caminata.','Lo más rápido posible sin hacer ruido.']);
n('squatPunch','KL',2,'ks',{A:{t:162,a1:[30,150],l1:[44,-18,90]},B:{a1:[170,178],a2:[30,150],l1:[0,0,90]}},
['Squat and punch up','Small squat, then stand and punch high.','Stand with fists by your shoulders.|Sit back into a small squat.|Stand up and punch one fist overhead.|Squat again and punch with the other.','Punch forward instead.','Move faster without losing form.'],
['Sentadilla y golpe arriba','Sentadilla corta, sube y golpea al techo.','Párate con los puños junto a los hombros.|Baja en una sentadilla corta.|Sube y golpea con un puño hacia arriba.|Baja otra vez y golpea con el otro.','Golpea al frente.','Más rápido sin perder la postura.']);
n('reachPull','KU',1,'s',{anchor:'f2',A:{a1:[168,176],l1:[0,0,90]},B:{a1:[30,150],l1:[88,0,80],l2:[0,0,90]}},
['Reach and pull march','Reach high, then pull down as a knee lifts.','Stand tall with arms overhead.|Lift one knee.|Pull your elbows down toward your ribs as it rises.|Reach up again as the foot goes down. Swap legs.','Keep the knee low.','Pick up the pace.'],
['Estira y jala marchando','Estira arriba y jala al subir la rodilla.','Párate erguido con los brazos arriba.|Sube una rodilla.|Baja los codos hacia las costillas al mismo tiempo.|Estira arriba al apoyar el pie. Cambia.','Rodilla baja.','Sube el ritmo.']);
n('toeTouch','KC',1,'',{anchor:'f2',A:{a1:[170,178],l1:[-6,-10,70]},B:{a1:[82,84],l1:[58,52,120],l2:[0,0,90]}},
['Kick and reach','Low kick, touching toward your toes.','Stand tall with arms up.|Kick one leg forward, low and straight.|Reach both hands toward that foot.|Put it down, arms up, and switch.','Tap the floor in front instead.','Kick a little higher.'],
['Patada y alcance','Patada baja alcanzando hacia el pie.','Párate erguido con los brazos arriba.|Patea al frente, baja y estirada.|Lleva las manos hacia ese pie.|Apoya, sube los brazos y cambia.','Solo toca el piso al frente.','Patea un poco más alto.']);
n('fastHands','KU',1,'',{A:{a1:[40,150],a2:[55,115],l1:[14,0,90],l2:[-14,-16,90]},B:{a1:[55,115],a2:[40,150],l1:[14,0,90],l2:[-14,-16,90]}},
['Fast hands','Roll your fists quickly around each other.','Stand with one foot ahead and knees soft.|Hold fists in front of your chin.|Circle them fast around each other.|Switch direction and front foot halfway.','Slow the circles.','Raise your hands to eye level and go faster.'],
['Manos rápidas','Gira los puños rápido uno sobre otro.','Párate con un pie adelante y rodillas sueltas.|Puños frente al mentón.|Muévelos en círculos rápidos.|Cambia de sentido y de pie a la mitad.','Círculos más lentos.','Manos a la altura de los ojos y más rápido.']);
n('seatSprint','K',1,'',{props:chair,A:{hip:[-40,-38],t:170,a1:[-35,55],a2:[65,140],l1:[105,0,90],l2:[90,0,90]},B:{hip:[-40,-38],t:170,a1:[65,140],a2:[-35,55],l1:[90,0,90],l2:[105,0,90]}},
['Seated sprint','Sit and pump arms and feet fast.','Sit near the front of a chair and lean forward a little.|Bend your elbows.|Tap your feet quickly while your arms pump.|Breathe steadily.','Move only the arms, slower.','Lift your knees higher and go faster.'],
['Sprint sentado','Sentado, mueve brazos y pies rápido.','Siéntate cerca del borde e inclínate un poco.|Dobla los codos.|Toca el piso con los pies muy rápido mientras mueves los brazos.|Respira parejo.','Solo los brazos y más lento.','Sube más las rodillas y acelera.']);
n('seatJack','K',1,'s',{props:chair,A:{hip:[-40,-38],a1:[12,40],l1:[90,0,90]},B:{hip:[-40,-38],a1:[160,175],l1:[92,52,135]}},
['Seated jacks','Heels out and arms up, then back.','Sit tall near the front of a chair.|Raise your arms overhead as your heels slide out.|Bring arms and feet back.|Keep a brisk, even rhythm.','Raise arms only to shoulder height.','Go faster.'],
['Jacks sentado','Talones afuera y brazos arriba, y regresa.','Siéntate erguido cerca del borde.|Sube los brazos mientras los talones avanzan.|Regresa brazos y pies.|Ritmo vivo y parejo.','Brazos solo hasta los hombros.','Más rápido.']);
n('seatKicks','K',2,'',{props:chair,A:{hip:[-40,-38],a1:[95,95],a2:[25,150],l1:[92,82,160],l2:[90,0,90]},B:{hip:[-40,-38],a1:[25,150],a2:[95,95],l1:[90,0,90],l2:[92,82,160]}},
['Seated kick and punch','Kick one leg out as you punch.','Sit tall near the front of a sturdy chair.|Punch one arm forward.|Kick the opposite leg straight at the same time.|Swap smoothly.','Only tap the heel forward.','Faster, without leaning back.'],
['Patada y golpe sentado','Estira una pierna mientras golpeas.','Siéntate erguido en una silla firme.|Golpea al frente con un brazo.|Estira a la vez la pierna contraria.|Cambia con fluidez.','Solo adelanta el talón.','Más rápido sin echarte atrás.']);

// ----- warm-up mobility -----
n('headTurns','W',1,'',{front:true,A:{a1:[10,10],l1:[6,6],h:146},B:{a1:[10,10],l1:[6,6],h:214}},
['Gentle head moves','Tilt your head slowly side to side.','Stand or sit tall with shoulders relaxed.|Tip your head gently toward one shoulder.|Come back to the middle.|Tip toward the other side, never forcing.','Make the movement tiny.','Add slow looks left and right.'],
['Movimientos suaves de cabeza','Inclina la cabeza despacio de lado a lado.','Párate o siéntate erguido con los hombros sueltos.|Inclina suave la cabeza hacia un hombro.|Vuelve al centro.|Ve al otro lado sin forzar.','Movimiento muy corto.','Añade miradas lentas a los lados.']);
n('shoulderRoll','W',1,'',{A:{a1:[8,14]},B:{a1:[-28,-6],t:183}},
['Shoulder rolls','Roll your shoulders in slow circles.','Stand or sit tall, arms loose.|Lift your shoulders toward your ears.|Draw them back and down in a circle.|After a few, roll the other way.','Make small circles.','Circle with your elbows too.'],
['Círculos de hombros','Gira los hombros en círculos lentos.','Párate o siéntate erguido con los brazos sueltos.|Sube los hombros hacia las orejas.|Llévalos atrás y abajo en círculo.|Después de varios, cambia de sentido.','Círculos pequeños.','Haz el círculo con los codos.']);
n('hipRound','W',1,'',{front:true,A:{t:171,a1:[55,-55],l1:[12,12]},B:{t:189,a1:[55,-55],l1:[12,12]}},
['Hip circles','Circle your hips with hands on your waist.','Stand with feet wider than hips, knees soft.|Put your hands on your hips.|Move your hips in a slow, wide circle.|Switch direction halfway.','Make the circle small.','Make it wider and slower.'],
['Círculos de cadera','Gira la cadera con las manos en la cintura.','Párate con los pies más abiertos que las caderas, rodillas sueltas.|Manos en las caderas.|Haz un círculo lento y amplio con la cadera.|Cambia de sentido a la mitad.','Círculo pequeño.','Más amplio y lento.']);
n('legSwing','W',1,'a',{anchor:'f2',props:rail,A:{a1:hold_,l1:[38,34,120],l2:[0,0,90]},B:{a1:hold_,l1:[-30,-36,30],l2:[0,0,90]}},
['Front and back leg swings','Swing one leg gently like a pendulum.','Hold the wall side-on with one hand.|Stand tall on the leg nearest the wall.|Swing the other leg forward and back, low.|Turn around and swap legs halfway.','Make short swings.','Swing a little higher, staying tall.'],
['Péndulo de pierna','Balancea una pierna suave hacia adelante y atrás.','Agárrate de la pared de lado con una mano.|Párate erguido en la pierna cercana a la pared.|Balancea la otra adelante y atrás, bajo.|Gírate y cambia de pierna a la mitad.','Balanceos cortos.','Un poco más alto sin encorvarte.']);
n('sideSwing','W',1,'ha',{front:true,anchor:'f2',props:[{wall:-58,top:-118}],A:{a1:[20,20],a2:{to:[-54,-100]},l1:[36,36],l2:[3,3]},B:{a1:[20,20],a2:{to:[-54,-100]},l1:[-14,-14],l2:[3,3]}},
['Side leg swings','Swing a leg across and out, gently.','Hold a wall or chair back.|Stand tall on one leg.|Swing the other leg out to the side, then across in front.|Swap legs halfway.','Keep the swing small.','Swing wider with control.'],
['Péndulo lateral de pierna','Balancea la pierna afuera y cruzando.','Agárrate de la pared o de una silla.|Párate erguido en una pierna.|Balancea la otra hacia afuera y luego cruzando por delante.|Cambia de pierna a la mitad.','Balanceo corto.','Más amplio y controlado.']);
n('wristRoll','W',1,'',{spin:'hands',A:{a1:[55,100]},B:{a1:[62,92]}},
['Wrist circles','Circle your wrists both ways.','Stand or sit with elbows bent by your sides.|Make loose fists.|Circle your wrists slowly one way.|Then circle the other way and shake your hands out.','Smaller circles.','Stretch your fingers wide as you circle.'],
['Círculos de muñeca','Gira las muñecas en los dos sentidos.','Párate o siéntate con los codos doblados junto al cuerpo.|Cierra los puños sin apretar.|Gira las muñecas despacio hacia un lado.|Luego al otro y sacude las manos.','Círculos pequeños.','Abre los dedos mientras giras.']);
n('halfFold','W',1,'b',{A:{a1:[170,178]},B:{t:128,a1:[25,25],l1:[10,-8,90]}},
['Reach and half fold','Reach up, then fold halfway.','Stand tall and reach your arms overhead.|Soften your knees.|Fold forward halfway with a flat back, hands to your thighs.|Rise and reach up again.','Fold only a little.','Take 4 seconds each way.'],
['Estirar y doblar a la mitad','Estira arriba y dóblate a la mitad.','Párate erguido y estira los brazos arriba.|Suelta las rodillas.|Dóblate hasta la mitad con la espalda recta, manos a los muslos.|Sube y vuelve a estirar.','Dóblate poco.','Tarda 4 segundos en cada sentido.']);
n('armSwing','W',1,'',{A:{a1:[-42,-42]},B:{a1:[125,130]}},
['Forward arm swings','Swing both arms forward and back.','Stand with feet hip-wide, knees soft.|Swing both arms forward and up.|Let them fall and swing behind you.|Keep it loose and easy.','Keep the swing low.','Add a small knee bend with each swing.'],
['Balanceo de brazos','Balancea los brazos adelante y atrás.','Párate con los pies al ancho de las caderas, rodillas sueltas.|Lleva los brazos al frente y arriba.|Déjalos caer y pasar atrás.|Suelto y sin fuerza.','Balanceo bajo.','Añade una leve flexión de rodillas.']);
n('catCow','WB',1,'b',{props:chair,anchor:'f2',A:{t:165,h:145,a1:[40,80],l1:[90,0,90]},B:{t:192,h:202,a1:[20,70],l1:[90,0,90]}},
['Seated cat and cow','Round your back, then open your chest.','Sit near the front of a chair, hands on your thighs.|Breathe out and round your back, chin down.|Breathe in, lift your chest and look slightly up.|Flow slowly between the two.','Make the movement small.','Pause 2 seconds at each end.'],
['Gato y vaca sentado','Redondea la espalda y luego abre el pecho.','Siéntate cerca del borde con las manos en los muslos.|Exhala y redondea la espalda, mentón abajo.|Inhala, sube el pecho y mira un poco arriba.|Alterna despacio.','Movimiento corto.','Pausa de 2 segundos en cada extremo.']);

// ----- cool-down stretches -----
n('quadStand','s-hip',1,'ka',{hold:true,anchor:'f2',props:rail,A:{a1:hold_,a2:[5,5]},B:{a1:hold_,a2:{to:[-28,-62],bend:'left'},l1:[-6,-148,-60],l2:[0,0,90]}},
['Standing thigh stretch','Hold your foot behind you.','Hold the wall with one hand.|Bend the other-side knee and hold that ankle behind you.|Keep your knees together and stand tall.|Hold and breathe. Swap sides halfway.','Rest your foot on a chair seat behind you.','Tuck your hips under for a deeper stretch.'],
['Estiramiento del muslo de pie','Sujeta el pie por detrás.','Agárrate de la pared con una mano.|Dobla la rodilla contraria y sujeta el tobillo atrás.|Rodillas juntas y cuerpo erguido.|Sostén respirando. Cambia a la mitad.','Apoya el pie en una silla atrás.','Mete la cadera para estirar más.']);
n('hipFlex','s-hip',1,'',{hold:true,A:{a1:[-20,40],l1:[20,0,90],l2:[-24,-26,62]},B:{a1:[-20,40],l1:[38,-4,90],l2:[-34,-36,45]}},
['Standing hip stretch','Back leg long, tuck your hips forward.','Stand with one foot a long step behind.|Bend the front knee a little and keep the back leg long.|Squeeze the back-side buttock and tuck your hips under.|Hold and breathe. Swap sides halfway.','Shorten the step and hold the wall.','Raise the back-side arm overhead.'],
['Estiramiento de cadera de pie','Pierna de atrás larga y cadera al frente.','Párate con un pie un paso largo atrás.|Dobla un poco la rodilla de adelante, pierna de atrás estirada.|Aprieta el glúteo de atrás y mete la cadera.|Sostén respirando. Cambia de lado a la mitad.','Paso más corto, apoyado en la pared.','Sube el brazo del lado de atrás.']);
n('seatFour','s-hip',1,'h',{hold:true,props:chair,A:{...seated,hip:[-40,-38]},B:{hip:[-40,-38],t:160,a1:[30,45],l1:[90,0,90],l2:[108,-55,-40]}},
['Seated figure four','Ankle over the other knee, lean forward.','Sit tall near the front of a chair.|Rest one ankle on the other knee.|Lean forward with a long back until your hip stretches.|Hold and breathe. Swap sides halfway.','Stay upright.','Gently press the raised knee down.'],
['Figura cuatro sentado','Tobillo sobre la otra rodilla e inclínate.','Siéntate erguido cerca del borde.|Apoya un tobillo sobre la otra rodilla.|Inclínate con la espalda larga hasta sentir la cadera.|Sostén respirando. Cambia de lado a la mitad.','Quédate erguido.','Empuja suave la rodilla hacia abajo.']);
n('lieFour','s-hip',1,'h',{hold:true,lying:true,A:lie,B:{...lie,a1:{to:[50,-30],bend:'down'},l1:[176,-84,-90],l2:[150,-100,-100]}},
['Lying figure four','On your back, ankle over knee and draw in.','Lie on your back with knees bent.|Cross one ankle over the other knee.|Lift the lower leg and hold behind that thigh.|Draw it in gently and breathe. Swap sides halfway.','Keep the lower foot on the floor.','Draw the leg a little closer.'],
['Figura cuatro acostado','Boca arriba, tobillo sobre rodilla y acerca.','Acuéstate boca arriba con las rodillas dobladas.|Cruza un tobillo sobre la otra rodilla.|Levanta la pierna de abajo y sujeta ese muslo.|Acércala suave respirando. Cambia a la mitad.','Deja el pie de abajo apoyado.','Acerca un poco más.']);
n('innerThigh','s-hip',1,'k',{hold:true,front:true,anchor:'f2',A:{a1:[40,-50],l1:[28,28]},B:{a1:[40,-50],l1:[46,8],l2:[36,36]}},
['Standing inner-thigh stretch','Feet wide, shift to one side.','Stand with feet wide apart.|Bend one knee a little and move your hips that way.|Keep the other leg straight with the foot flat.|Hold and breathe. Swap sides halfway.','Bend the knee less.','Hinge forward slightly.'],
['Estiramiento interno del muslo','Pies abiertos y peso a un lado.','Párate con los pies muy separados.|Dobla un poco una rodilla y lleva la cadera a ese lado.|La otra pierna estirada con el pie plano.|Sostén respirando. Cambia a la mitad.','Dobla menos la rodilla.','Inclina un poco el torso.']);
n('standHam','s-leg',1,'b',{hold:true,anchor:'f2',A:{a1:[10,40],l1:[20,20,140],l2:[0,0,90]},B:{t:146,a1:[20,45],l1:[24,24,145],l2:[10,-14,90]}},
['Standing back-of-thigh stretch','Heel forward, toes up, sit your hips back.','Put one heel a small step ahead, toes up.|Bend the back knee a little.|Rest your hands on the back thigh and hinge forward.|Hold with a flat back. Swap legs halfway.','Hinge less.','Hinge a little further.'],
['Posterior del muslo de pie','Talón al frente, punta arriba, cadera atrás.','Pon un talón un paso corto al frente, punta arriba.|Dobla un poco la rodilla de atrás.|Apoya las manos en ese muslo e inclínate.|Sostén con la espalda recta. Cambia a la mitad.','Inclínate menos.','Inclínate un poco más.']);
n('chairHeel','s-leg',2,'b',{hold:true,props:[{seat:[48,90,-28]}],anchor:'f2',A:{a1:[10,30],l1:[54,54,160],l2:[0,0,90]},B:{t:154,a1:[35,50],l1:[54,54,160],l2:[0,0,90]}},
['Heel-on-chair stretch','Rest one heel on a chair and lean in.','Face a firm chair and rest one heel on the seat.|Keep that leg long and your hips square.|Lean forward from the hips until you feel the stretch.|Hold and breathe. Swap legs halfway.','Use a lower surface or bend the knee.','Pull your toes toward you.'],
['Talón en la silla','Apoya un talón en la silla e inclínate.','Frente a una silla firme, apoya un talón en el asiento.|Pierna larga y caderas al frente.|Inclínate desde la cadera hasta sentir el estiramiento.|Sostén respirando. Cambia a la mitad.','Superficie más baja o rodilla doblada.','Acerca las puntas hacia ti.']);
n('lieHam','s-leg',1,'',{hold:true,lying:true,A:lie,B:{...lie,a1:{to:[46,-34],bend:'down'},l1:[180,180,90],l2:{to:[2,-3]}}},
['Lying back-of-thigh stretch','On your back, raise one leg and hold it.','Lie on your back with knees bent.|Lift one leg toward the ceiling.|Hold behind the thigh with both hands.|Straighten gently until you feel a stretch. Swap halfway.','Keep the knee bent.','Draw the leg closer to you.'],
['Posterior del muslo acostado','Boca arriba, sube una pierna y sujétala.','Acuéstate boca arriba con las rodillas dobladas.|Sube una pierna hacia el techo.|Sujeta el muslo por detrás con las manos.|Estira suave hasta sentirlo. Cambia a la mitad.','Deja la rodilla doblada.','Acerca más la pierna.']);
n('soleus','s-calf',1,'a',{hold:true,props:[{wall:62}],A:{a1:{to:[58,-112]},l1:[10,0,90],l2:[-14,-20,90]},B:{t:172,a1:{to:[58,-112]},l1:[34,-18,90],l2:[4,-36,90]}},
['Bent-knee calf stretch','Both knees bent, back heel down.','Face the wall with hands on it, one foot slightly back.|Keep both heels down.|Bend both knees until you feel the lower calf.|Hold and breathe. Swap feet halfway.','Bend less.','Sink a little lower with the back heel down.'],
['Pantorrilla con rodilla doblada','Rodillas dobladas y talón de atrás apoyado.','Frente a la pared, manos apoyadas, un pie un poco atrás.|Mantén los dos talones en el piso.|Dobla las dos rodillas hasta sentir la parte baja de la pantorrilla.|Sostén respirando. Cambia a la mitad.','Dobla menos.','Baja un poco más con el talón apoyado.']);
n('wallChest','s-chest',1,'s',{hold:true,props:[{wall:-46}],A:{a1:[8,8],a2:{to:[-42,-108]}},B:{t:176,a1:[12,20],a2:{to:[-42,-112]},l1:[14,0,90],l2:[-6,-8,90]}},
['Wall chest stretch','Arm on the wall behind, turn away.','Stand side-on near a wall.|Put your palm on the wall behind you at shoulder height.|Turn your chest slowly away until it stretches.|Hold and breathe. Swap sides halfway.','Turn only a little.','Place your hand slightly higher.'],
['Pecho en la pared','Mano en la pared atrás y gira alejándote.','Párate de lado cerca de la pared.|Apoya la palma detrás de ti a la altura del hombro.|Gira el pecho despacio hacia el otro lado.|Sostén respirando. Cambia a la mitad.','Gira solo un poco.','Sube un poco la mano.']);
n('headHands','s-chest',1,'s',{hold:true,front:true,A:{a1:[100,-160],l1:[6,6]},B:{a1:[122,-150],l1:[6,6]}},
['Elbows-wide chest opener','Hands behind your head, elbows wide.','Stand or sit tall.|Place your hands lightly behind your head.|Draw your elbows out and back, chest lifted.|Hold while breathing, without pushing on your neck.','Hands on your shoulders.','Look slightly up and lift your chest more.'],
['Apertura con codos abiertos','Manos tras la cabeza y codos afuera.','Párate o siéntate erguido.|Pon las manos suaves detrás de la cabeza.|Lleva los codos afuera y atrás, pecho arriba.|Sostén respirando sin empujar el cuello.','Manos en los hombros.','Mira un poco arriba y sube más el pecho.']);
n('upperHug','s-upper',1,'',{hold:true,A:{a1:[30,60]},B:{t:172,h:150,a1:[84,96]}},
['Upper-back reach','Clasp your hands and push them forward.','Stand or sit tall.|Link your fingers in front of your chest.|Push your hands forward and let your upper back round.|Drop your chin and breathe.','Reach without linking hands.','Round a little more and breathe into your back.'],
['Estiramiento de espalda alta','Entrelaza las manos y empuja al frente.','Párate o siéntate erguido.|Entrelaza los dedos frente al pecho.|Empuja las manos al frente y redondea la espalda alta.|Baja el mentón y respira.','Sin entrelazar las manos.','Redondea más y lleva aire a la espalda.']);
n('neckSide','s-upper',1,'',{hold:true,front:true,A:{a1:[10,10],l1:[6,6]},B:{a1:[10,10],a2:[152,-112],h:207,l1:[6,6]}},
['Neck side stretch','Ear toward shoulder, very gently.','Sit or stand tall.|Tip one ear toward that shoulder.|Rest your hand on your head without pulling.|Hold and breathe. Swap sides halfway.','Skip the hand.','Reach the other hand toward the floor.'],
['Cuello de lado','Oreja hacia el hombro, muy suave.','Siéntate o párate erguido.|Inclina una oreja hacia ese hombro.|Apoya la mano en la cabeza sin jalar.|Sostén respirando. Cambia a la mitad.','Sin la mano.','Estira la otra mano hacia el piso.']);
n('forearm','s-upper',1,'w',{hold:true,A:{a1:[84,90],a2:[30,100]},B:{a1:[88,90],a2:[55,115]}},
['Forearm stretch','Arm ahead, gently draw your fingers back.','Stretch one arm forward, elbow soft.|Hold the fingers with your other hand.|Draw them back gently, palm facing forward.|Then point them down. Swap arms halfway.','Pull very lightly.','Keep the elbow straight.'],
['Estiramiento de antebrazo','Brazo al frente, lleva los dedos atrás suave.','Estira un brazo al frente con el codo suave.|Sujeta los dedos con la otra mano.|Llévalos atrás con la palma al frente.|Luego apúntalos abajo. Cambia de brazo a la mitad.','Jala muy suave.','Codo estirado.']);
n('deskStretch','s-back',1,'s',{hold:true,props:desk,A:{t:150,a1:deskHand,l1:[-22,-22,90]},B:{t:102,a1:deskHand,l1:[-4,-10,90]}},
['Desk back stretch','Hands on the desk, sit your hips back.','Put your hands on a sturdy desk or the bed frame.|Walk back until your arms are long.|Push your hips back and let your chest drop.|Hold with soft knees, breathing.','Stay higher.','Walk your hands to one side, then the other.'],
['Espalda en el escritorio','Manos en el escritorio y cadera atrás.','Apoya las manos en un escritorio firme o en la cama.|Camina atrás hasta estirar los brazos.|Lleva la cadera atrás y deja bajar el pecho.|Sostén con las rodillas sueltas, respirando.','Quédate más arriba.','Lleva las manos a un lado y luego al otro.']);
n('kneeRock','s-back',1,'',{lying:true,A:{...lie,a1:{to:[44,-40],bend:'down'},l1:[162,-78,-90]},B:{...lie,a1:{to:[56,-42],bend:'down'},l1:[188,-70,-90]}},
['Lying knee rocks','Hold your knees and rock gently.','Lie on your back and bring both knees up.|Hold them lightly with your hands.|Rock them a little toward you and away.|Make small circles if it feels good.','Keep your feet on the floor.','Draw your knees closer.'],
['Balanceo de rodillas acostado','Sujeta las rodillas y balancea suave.','Acuéstate boca arriba y sube las dos rodillas.|Sujétalas con las manos sin apretar.|Acércalas y aléjalas un poco.|Haz círculos pequeños si se siente bien.','Deja los pies apoyados.','Acerca más las rodillas.']);
n('sphinx','s-back',1,'b',{hold:true,lying:true,A:prone,B:{t:122,hip:[0,-7],h:140,a1:[-6,90],l1:[-90,-90,-90]}},
['Sphinx stretch','Rest on your forearms, chest lifted.','Lie face down.|Place your elbows under your shoulders, forearms flat.|Let your chest lift while your hips stay down.|Hold and breathe slowly.','Rest your chin on your stacked hands.','Press the forearms to lift a little more.'],
['Estiramiento de esfinge','Apoyado en los antebrazos con el pecho arriba.','Acuéstate boca abajo.|Codos bajo los hombros y antebrazos apoyados.|Deja subir el pecho con las caderas abajo.|Sostén respirando despacio.','Apoya el mentón sobre las manos.','Empuja un poco más con los antebrazos.']);
n('lieBreath','s-breath',1,'',{lying:true,hold:true,A:flat,B:{...flat,a1:[-58,-92]}},
['Lying rest breathing','Lie flat and breathe slowly.','Lie on your back with legs long.|Let your arms rest slightly out, palms up.|Breathe in through your nose for four counts.|Breathe out for six and let your body soften.','Bend your knees, feet flat.','Make each breath out longer.'],
['Respiración acostado','Acuéstate y respira despacio.','Acuéstate boca arriba con las piernas largas.|Brazos un poco abiertos, palmas arriba.|Inhala por la nariz contando cuatro.|Exhala contando seis y suelta el cuerpo.','Rodillas dobladas, pies apoyados.','Exhalaciones más largas.']);
n('bellyBreath','s-breath',1,'',{hold:true,props:chair,anchor:'f2',A:{...seated,a1:[25,95]},B:{...seated,t:183,a1:[30,100]}},
['Seated belly breathing','One hand on your belly, slow breaths.','Sit tall near the front of a chair.|Rest your hands on your belly.|Breathe in and feel your belly rise.|Breathe out slowly and let it fall.','Sit back against the chair.','Count 4 in and 6 out.'],
['Respiración abdominal sentado','Manos en el abdomen, respira lento.','Siéntate erguido cerca del borde.|Pon las manos en el abdomen.|Inhala y siente cómo sube.|Exhala despacio y deja que baje.','Apóyate en el respaldo.','Cuenta 4 al inhalar y 6 al exhalar.']);

// More moves (31 Dec 2026) so that back, knees and ankles, cardio, warm-up and cool-down each hold 30.
// Same format as the other more-*.js files. Low impact only: no jumping, kneeling or deep lunges.
const stand_={a1:[4,8]};
const soft={a1:[4,8],l1:[10,-6,90]};
const longSit={t:180,a1:[15,70],l1:[80,45,140],l2:[90,0,90]}; // one leg a little forward
const ring={spin:'foot'};

// ----- warm-up -----
n('bladeReach','W',1,'',{A:{a1:[90,90]},B:{t:181,a1:[-55,90]}},
['Reach and draw back','Reach forward, then pull your elbows back.','Stand tall with knees soft.|Reach both arms forward and let your shoulders slide ahead.|Draw your elbows back past your ribs.|Flow between the two without forcing.','Keep the movement small.','Hold each end for 2 seconds.'],
['Alcanzar y recoger','Estira al frente y luego lleva los codos atrás.','Párate erguido con las rodillas sueltas.|Estira los brazos al frente dejando que los hombros avancen.|Lleva los codos atrás, más allá de las costillas.|Alterna sin forzar.','Movimiento corto.','Sostén 2 segundos en cada extremo.']);
n('elbowCircle','W',1,'',{front:true,A:{a1:[75,205],l1:[6,6]},B:{a1:[120,235],l1:[6,6]}},
['Elbow circles','Hands on shoulders, circle your elbows.','Stand tall and rest your fingers on your shoulders.|Lift your elbows forward and up.|Carry them out, back and down in a slow circle.|Change direction halfway.','Make small circles.','Make the circles as wide as is comfortable.'],
['Círculos de codos','Manos en los hombros y gira los codos.','Párate erguido con los dedos sobre los hombros.|Lleva los codos al frente y arriba.|Sigue hacia afuera, atrás y abajo en círculo lento.|Cambia de sentido a la mitad.','Círculos pequeños.','Círculos tan amplios como sea cómodo.']);
n('goalpost','W',1,'',{front:true,A:{a1:[90,178],l1:[6,6]},B:{a1:[28,178],l1:[6,6]}},
['Elbow open and close','Open your bent arms wide, then close them in front.','Raise your elbows to shoulder height, forearms up.|Bring your forearms together in front of your face.|Open them wide again.|Keep your chest lifted as you go.','Keep your elbows lower.','Squeeze for 2 seconds at each end.'],
['Abrir y cerrar codos','Abre los brazos doblados y ciérralos al frente.','Sube los codos a la altura de los hombros, antebrazos arriba.|Junta los antebrazos frente a la cara.|Vuelve a abrirlos.|Mantén el pecho arriba.','Codos más bajos.','Aprieta 2 segundos en cada extremo.']);
n('altReach','W',1,'',{front:true,A:{a1:[170,178],a2:[25,160],l1:[6,6]},B:{a1:[25,160],a2:[170,178],l1:[6,6]}},
['Alternating overhead reach','Reach one arm up, then the other.','Stand tall with hands by your shoulders.|Reach one arm straight up.|Bring it down as the other arm reaches.|Let your side lengthen with each reach.','Reach only to head height.','Rise onto your toes with each reach.'],
['Alcance alterno arriba','Estira un brazo arriba y luego el otro.','Párate erguido con las manos junto a los hombros.|Estira un brazo recto hacia arriba.|Bájalo mientras sube el otro.|Alarga el costado en cada alcance.','Sube solo a la altura de la cabeza.','Ponte en puntas en cada alcance.']);
n('kneeCircle','W',1,'k',{A:{t:146,a1:[20,20],l1:[12,-10,90]},B:{t:150,a1:[5,5],l1:[30,-24,90]}},
['Gentle knee circles','Hands on thighs, circle your knees a little.','Stand with feet together and rest your hands just above your knees.|Bend your knees slightly.|Draw a small, slow circle with both knees.|Change direction halfway.','Make the circle tiny.','Make it a little wider, heels down.'],
['Círculos suaves de rodilla','Manos en los muslos y círculos cortos de rodilla.','Junta los pies y apoya las manos encima de las rodillas.|Dobla un poco las rodillas.|Dibuja un círculo corto y lento con las dos.|Cambia de sentido a la mitad.','Círculo muy pequeño.','Un poco más amplio, talones apoyados.']);
n('hamScoop','W',1,'b',{A:{a1:[10,40]},B:{t:132,a1:[50,70],l1:[24,24,145],l2:[14,-12,90]}},
['Hamstring scoops','Heel forward, sweep your hands past your foot, stand.','Put one heel a short step ahead with the toes up.|Bend the other knee and push your hips back.|Sweep your hands down past the front foot and up.|Stand tall and swap legs.','Sweep only to knee height.','Sweep lower with a flat back.'],
['Barrido de isquiotibiales','Talón al frente, barre con las manos y sube.','Pon un talón un paso corto al frente, punta arriba.|Dobla la otra rodilla y lleva la cadera atrás.|Barre con las manos hacia abajo, pasando el pie, y arriba.|Ponte erguido y cambia de pierna.','Baja solo hasta las rodillas.','Baja más con la espalda recta.']);
n('gateOpen','W',1,'h',{front:true,anchor:'f2',props:[{wall:-58,top:-118}],A:{a1:[20,20],a2:{to:[-54,-100]},l1:[8,8],l2:[3,3]},B:{a1:[20,20],a2:{to:[-54,-100]},l1:[72,-8],l2:[3,3]}},
['Open the gate','Lift your knee and open it out to the side.','Hold a wall or chair back with one hand.|Lift the outside knee in front of you to a comfortable height.|Open it out to the side.|Lower the foot and repeat. Turn around halfway.','Keep the toe brushing the floor.','Lift the knee to hip height.'],
['Abrir la puerta','Sube la rodilla y ábrela hacia el lado.','Agárrate de la pared o de una silla con una mano.|Sube la rodilla de afuera al frente hasta una altura cómoda.|Ábrela hacia el lado.|Baja el pie y repite. Gírate a la mitad.','La punta roza el piso.','Sube la rodilla a la altura de la cadera.']);
n('calfPedal','W',1,'a',{props:[{wall:84}],A:{t:166,a1:{to:[80,-116]},l1:[-10,-18,90],l2:[2,-30,45]},B:{t:166,a1:{to:[80,-116]},l1:[2,-30,45],l2:[-10,-18,90]}},
['Calf pedals','Hands on the wall, press one heel down and then the other.','Put your hands on the wall with your feet a step back.|Lift one heel as you press the other into the floor.|Swap in a slow pedalling rhythm.|Keep your hips facing the wall.','Stand closer to the wall.','Step back a little further.'],
['Pedaleo de pantorrillas','Manos en la pared, baja un talón y luego el otro.','Apoya las manos en la pared con los pies un paso atrás.|Levanta un talón mientras presionas el otro contra el piso.|Alterna en un pedaleo lento.|Caderas de frente a la pared.','Acércate a la pared.','Da un paso un poco más atrás.']);
n('sitBackReach','W',1,'k',{A:{a1:[30,150]},B:{t:158,a1:[88,92],l1:[42,-20,90]}},
['Sit-back reach','Push your hips back a little and reach forward.','Stand with feet hip-wide, hands at your chest.|Push your hips back as if to sit, only a little way.|Reach both arms forward at the same time.|Stand up and bring your hands in.','Bend your knees less.','Reach for 3 seconds before standing.'],
['Cadera atrás y alcance','Lleva un poco la cadera atrás y estira al frente.','Párate al ancho de las caderas, manos en el pecho.|Lleva la cadera atrás como para sentarte, solo un poco.|Estira los brazos al frente a la vez.|Sube y recoge las manos.','Dobla menos las rodillas.','Sostén 3 segundos antes de subir.']);
n('bodyCircle','W',1,'b',{front:true,A:{t:167,a1:[45,-45],l1:[14,14]},B:{t:193,a1:[45,-45],l1:[14,14]}},
['Upper-body circles','Hands on hips, circle your chest slowly.','Stand with feet wider than your hips, knees soft.|Put your hands on your hips.|Tip a little forward, to the side, back and around.|Change direction halfway.','Draw a very small circle.','Make it wider and slower.'],
['Círculos de tronco','Manos en las caderas y círculos lentos con el pecho.','Párate con los pies algo abiertos y rodillas sueltas.|Pon las manos en las caderas.|Inclina un poco al frente, al lado, atrás y completa el círculo.|Cambia de sentido a la mitad.','Círculo muy pequeño.','Más amplio y lento.']);
n('handPump','W',1,'',{spin:'hands',A:{a1:[82,92]},B:{a1:[96,100]}},
['Hand open and close','Arms forward, open and close your hands.','Reach both arms out in front at a comfortable height.|Spread your fingers wide.|Close them into soft fists.|Repeat at a steady pace and shake them out at the end.','Keep your elbows bent by your sides.','Turn your palms up and down as you go.'],
['Abrir y cerrar manos','Brazos al frente, abre y cierra las manos.','Estira los brazos al frente a una altura cómoda.|Abre bien los dedos.|Ciérralos en puños suaves.|Repite con ritmo y sacude al final.','Codos doblados junto al cuerpo.','Gira las palmas arriba y abajo mientras sigues.']);
n('crossSwing','W',1,'',{front:true,A:{a1:[95,98],l1:[6,6]},B:{a1:[-70,-95],a2:[-52,-88],l1:[6,6]}},
['Cross-body arm swings','Swing both arms open, then across your chest.','Stand with feet hip-wide, knees soft.|Open both arms out to the sides.|Swing them across in front of your chest.|Swap which arm is on top each time.','Swing lower and smaller.','Add a soft knee bend with each swing.'],
['Cruces de brazos','Abre los brazos y crúzalos frente al pecho.','Párate al ancho de las caderas, rodillas sueltas.|Abre los dos brazos a los lados.|Crúzalos frente al pecho.|Alterna el brazo que queda arriba.','Más bajo y corto.','Añade una leve flexión de rodillas.']);
n('backstroke','W',1,'s',{A:{a1:[165,170],a2:[5,10]},B:{a1:[-35,-20],a2:[165,170]}},
['Backstroke arm circles','Circle one arm up and back, then the other.','Stand tall with feet hip-wide.|Raise one arm forward and up past your ear.|Carry it back and down in a big, slow circle.|Start the other arm as the first comes down.','Make the circle smaller or bend the elbow.','Do both arms together.'],
['Brazada de espalda','Gira un brazo arriba y atrás, luego el otro.','Párate erguido al ancho de las caderas.|Sube un brazo por delante hasta pasar la oreja.|Llévalo atrás y abajo en un círculo grande y lento.|Empieza con el otro cuando el primero baja.','Círculo menor o codo doblado.','Los dos brazos a la vez.']);
n('skiSwing','W',1,'b',{A:{a1:[160,165]},B:{t:140,a1:[-45,-40],l1:[20,-14,90]}},
['Ski swings','Swing your arms down and back as you hinge, then up.','Stand with feet hip-wide, arms overhead.|Push your hips back and swing your arms down past your legs.|Stand tall and swing them up again.|Keep your back flat and the rhythm easy.','Swing only from chest to hips.','Rise onto your toes at the top.'],
['Balanceo de esquí','Baja los brazos atrás al inclinarte y súbelos.','Párate al ancho de las caderas, brazos arriba.|Lleva la cadera atrás y baja los brazos pasando las piernas.|Ponte erguido y súbelos de nuevo.|Espalda recta y ritmo suave.','Del pecho a las caderas.','Ponte en puntas arriba.']);
n('standKneeHug','W',1,'h',{anchor:'f2',A:{a1:[10,20]},B:{a1:[30,100],l1:[108,-10,70],l2:[0,0,90]}},
['Standing knee hug','Draw one knee up with your hands, then the other.','Stand tall, near a wall if you like.|Lift one knee and hold just below it.|Draw it gently toward your chest.|Lower it and lift the other.','Hold the wall and lift without using your hands.','Hold each knee for 2 seconds on one foot.'],
['Abrazo de rodilla de pie','Sube una rodilla con las manos y luego la otra.','Párate erguido, cerca de una pared si quieres.|Sube una rodilla y sujétala por debajo.|Acércala suave al pecho.|Bájala y sube la otra.','Apóyate en la pared y sube sin las manos.','Sostén cada rodilla 2 segundos.']);
n('seatReach','W',1,'b',{props:chair,anchor:'f2',A:{...seated,a1:[165,170]},B:{t:128,a1:[25,20],l1:[90,0,90]}},
['Seated reach up and down','Reach up, then fold toward your toes.','Sit tall near the front of a chair.|Reach both arms overhead.|Fold forward, hands sliding down your shins.|Roll up slowly and reach again.','Reach to your knees only.','Take 4 seconds each way.'],
['Alcance sentado arriba y abajo','Estira arriba y dóblate hacia los pies.','Siéntate erguido cerca del borde.|Estira los brazos sobre la cabeza.|Dóblate al frente deslizando las manos por las piernas.|Sube despacio y vuelve a estirar.','Baja solo hasta las rodillas.','Tarda 4 segundos en cada sentido.']);
n('hipReach','W',1,'',{front:true,anchor:'f2',A:{t:192,a1:[165,195],a2:[30,-40],l1:[24,24],l2:[2,2]},B:{t:168,a1:[30,-40],a2:[165,195],l1:[2,2],l2:[24,24]}},
['Hip sway with reach','Sway your hips one way and reach over the other.','Stand with feet wider than your hips.|Shift your hips to one side.|Reach the arm on that side up and over.|Sway across and reach with the other arm.','Reach forward instead of up.','Make the sway and reach longer.'],
['Vaivén de cadera con alcance','Lleva la cadera a un lado y estira hacia el otro.','Párate con los pies más abiertos que las caderas.|Pasa la cadera a un lado.|Estira el brazo de ese lado arriba y por encima.|Pasa al otro lado y estira el otro brazo.','Estira al frente y no arriba.','Vaivén y alcance más largos.']);
n('riseArms','W',1,'a',{anchor:'toe1',A:{a1:[5,8],l1:[0,0,90]},B:{a1:[150,162],l1:[0,0,42]}},
['Rise and lift arms','Rise onto your toes as your arms float up.','Stand with feet hip-wide.|Lift both arms forward and up.|Rise onto the balls of your feet at the same time.|Lower heels and arms together, slowly.','Keep your heels down.','Hold the top for 2 seconds.'],
['Puntas y brazos arriba','Sube en puntas mientras los brazos suben.','Párate al ancho de las caderas.|Sube los brazos por delante.|Ponte a la vez en punta de pies.|Baja talones y brazos juntos, despacio.','Talones apoyados.','Sostén 2 segundos arriba.']);

// ----- back and posture -----
n('chinTuck','B',1,'',{A:{h:162,a1:[4,8]},B:{h:186,a1:[4,8]}},
['Chin tucks','Slide your chin straight back to sit your head over your shoulders.','Stand or sit tall and look straight ahead.|Glide your chin straight back, as if making a double chin.|Feel the back of your neck lengthen.|Hold a moment and relax.','Make a very small glide.','Hold each tuck for 5 seconds against a wall.'],
['Retracción de mentón','Lleva el mentón recto atrás para alinear la cabeza.','Párate o siéntate erguido mirando al frente.|Desliza el mentón hacia atrás, como haciendo papada.|Siente cómo se alarga la nuca.|Sostén un momento y suelta.','Recorrido muy corto.','Sostén 5 segundos contra una pared.']);
n('pelvicTilt','B',1,'b',{lying:true,A:lie,B:{...lie,hip:[48,-13],t:94}},
['Lying pelvic tilts','On your back, rock your pelvis to flatten your lower back.','Lie on your back with knees bent and feet flat.|Tighten your stomach and press your lower back into the floor.|Hold for a moment.|Relax so a small gap returns, and repeat.','Make the rock tiny.','Hold each press for 5 seconds.'],
['Basculación de pelvis','Boca arriba, mece la pelvis y aplana la espalda baja.','Acuéstate boca arriba, rodillas dobladas y pies apoyados.|Aprieta el abdomen y pega la espalda baja al piso.|Sostén un momento.|Suelta hasta que vuelva un pequeño espacio y repite.','Movimiento muy corto.','Sostén 5 segundos cada vez.']);
n('openBook','B',1,'',{lying:true,A:{t:90,hip:[0,-7],a1:[112,248],a2:[92,92],l1:[-112,-72,-30],l2:[-112,-72,-30]},B:{t:90,hip:[0,-7],a1:[112,248],a2:[180,180],l1:[-112,-72,-30],l2:[-112,-72,-30]}},
['Side-lying open book','Lie on your side and open your top arm toward the ceiling.','Lie on your side with knees bent, head on your lower arm.|Rest the top arm forward along the floor.|Lift it up and over, turning your chest with it.|Return slowly. Change sides halfway.','Lift the arm only to the ceiling.','Pause 3 seconds with the chest open.'],
['Libro abierto de lado','Acostado de lado, abre el brazo de arriba hacia el techo.','Acuéstate de lado con las rodillas dobladas, cabeza sobre el brazo de abajo.|Deja el brazo de arriba al frente sobre el piso.|Súbelo y llévalo atrás girando el pecho.|Vuelve despacio. Cambia de lado a la mitad.','Sube el brazo solo hasta el techo.','Pausa de 3 segundos con el pecho abierto.']);
n('wallY','B',1,'s',{props:[{wall:38}],A:{t:176,a1:{to:[34,-170]},l1:[-2,-2,90]},B:{t:176,a1:[142,146],l1:[-2,-2,90]}},
['Wall Y lift-off','Arms up the wall in a Y, lift your hands off.','Face the wall a short step away.|Rest your forearms or hands on it above your head in a Y.|Lift your hands a little off the wall by squeezing your shoulder blades down.|Hold a moment and rest them back.','Set your hands lower.','Hold each lift for 3 seconds.'],
['Y en la pared','Brazos en Y sobre la pared y despega las manos.','Ponte frente a la pared, a un paso corto.|Apoya antebrazos o manos por encima de la cabeza en forma de Y.|Despega un poco las manos bajando y juntando los omóplatos.|Sostén un momento y vuelve a apoyar.','Manos más abajo.','Sostén 3 segundos cada vez.']);
n('deskBird','B',2,'bw',{props:desk,A:{t:128,a1:{to:[90,-64]},l1:[-8,-8,90],l2:[-12,-12,90]},B:{t:118,a1:{to:[90,-64]},a2:[104,104],l1:[-8,-8,90],l2:[-84,-88,-30]}},
['Desk arm and leg reach','Lean on a desk and reach one arm and the other leg long.','Put your hands on a sturdy desk and walk back until you lean forward.|Keep your back flat and hips level.|Reach one arm ahead and the opposite leg back.|Lower and change sides.','Reach only the leg, or only the arm.','Hold each reach for 3 seconds.'],
['Brazo y pierna en el escritorio','Apoyado en un escritorio, estira un brazo y la pierna contraria.','Apoya las manos en un escritorio firme y retrocede hasta inclinarte.|Espalda recta y caderas niveladas.|Estira un brazo al frente y la pierna contraria atrás.|Baja y cambia de lado.','Estira solo la pierna o solo el brazo.','Sostén 3 segundos cada vez.']);
n('pressUp','B',1,'bsw',{lying:true,A:{t:92,hip:[0,-7],a1:{to:[46,-3]},l1:[-90,-90,-90]},B:{t:126,hip:[0,-7],a1:{to:[46,-3],bend:'left'},l1:[-90,-90,-90]}},
['Gentle press-up on your front','Lie face down and press your chest up while your hips stay down.','Lie face down with your hands under your shoulders.|Press gently to raise your chest, keeping your hips down.|Stop where your lower back feels comfortable.|Lower slowly and repeat.','Press up only onto your forearms.','Straighten your arms a little more.'],
['Extensión suave boca abajo','Boca abajo, sube el pecho dejando las caderas abajo.','Acuéstate boca abajo con las manos bajo los hombros.|Empuja suave para subir el pecho, caderas en el piso.|Para donde la espalda baja esté cómoda.|Baja despacio y repite.','Sube solo hasta los antebrazos.','Estira un poco más los brazos.']);

// ----- knees and ankles -----
n('anklePump','A',1,'',{...ring,props:chair,anchor:'f2',A:{...seated,l1:[82,62,185],l2:[90,0,90]},B:{...seated,l1:[82,62,75],l2:[90,0,90]}},
['Seated ankle pumps','Straighten one leg and point your toes away, then pull them back.','Sit tall near the front of a chair.|Stretch one leg out, heel just off or on the floor.|Point your toes away from you.|Pull them back toward your shin. Swap feet halfway.','Keep your heel on the floor.','Hold each end for 3 seconds.'],
['Bombeo de tobillo sentado','Estira una pierna, apunta los dedos y luego recógelos.','Siéntate erguido cerca del borde.|Estira una pierna, con el talón en el piso o apenas arriba.|Apunta los dedos lejos de ti.|Recógelos hacia la espinilla. Cambia de pie a la mitad.','Talón apoyado.','Sostén 3 segundos en cada extremo.']);
n('footTurn','A',1,'a',{...ring,front:true,anchor:'f2',props:[{wall:-58,top:-118}],A:{a1:[20,20],a2:{to:[-54,-100]},l1:[14,8,115],l2:[3,3]},B:{a1:[20,20],a2:{to:[-54,-100]},l1:[14,8,20],l2:[3,3]}},
['Foot turns in and out','Lift one foot a little and turn the sole in, then out.','Hold a wall or chair back.|Lift one foot just off the floor.|Turn the sole slowly inward.|Turn it outward, moving only the ankle. Swap halfway.','Sit down and do it with your heel resting.','Pause 2 seconds at each end.'],
['Girar el pie adentro y afuera','Levanta un pie y gira la planta adentro y afuera.','Agárrate de la pared o de una silla.|Levanta un pie apenas del piso.|Gira despacio la planta hacia adentro.|Gírala hacia afuera moviendo solo el tobillo. Cambia a la mitad.','Sentado y con el talón apoyado.','Pausa de 2 segundos en cada lado.']);
n('footLetters','A',1,'',{...ring,props:chair,anchor:'f2',A:{...seated,l1:[84,66,175],l2:[90,0,90]},B:{...seated,l1:[88,76,110],l2:[90,0,90]}},
['Foot alphabet','Write letters in the air with your big toe.','Sit tall and stretch one leg out a little off the floor.|Write the letters of the alphabet with your toes.|Move from the ankle and keep the knee still.|Swap feet halfway.','Rest your heel on the floor or a pillow.','Make bigger, slower letters.'],
['Alfabeto con el pie','Escribe letras en el aire con el dedo gordo.','Siéntate erguido y estira una pierna un poco sobre el piso.|Escribe las letras del abecedario con los dedos.|Mueve desde el tobillo con la rodilla quieta.|Cambia de pie a la mitad.','Apoya el talón en el piso o una almohada.','Letras más grandes y lentas.']);
n('toeScrunch','A',1,'',{...ring,props:chair,anchor:'f2',A:seated,B:{...seated,l1:[90,0,62],l2:[90,0,90]}},
['Toe scrunches','Curl your toes to grip the floor, then spread them.','Sit tall with bare or socked feet flat.|Curl your toes as if gathering a towel.|Hold a moment.|Spread your toes wide and repeat.','Curl more gently.','Do it standing, holding the wall.'],
['Arrugar los dedos','Encoge los dedos para agarrar el piso y ábrelos.','Siéntate erguido con los pies planos, descalzo o en medias.|Encoge los dedos como recogiendo una toalla.|Sostén un momento.|Ábrelos bien y repite.','Encoge más suave.','De pie, apoyado en la pared.']);
n('toeYoga','A',1,'',{...ring,props:chair,anchor:'f2',A:seated,B:{...seated,l1:[90,0,112],l2:[90,0,90]}},
['Big-toe lifts','Lift your big toe while the small toes stay down, then swap.','Sit tall with both feet flat.|Lift only your big toes and press the other toes down.|Lower them.|Now press the big toes down and lift the others.','Do one foot at a time.','Do it standing.'],
['Levantar el dedo gordo','Sube el dedo gordo con los demás apoyados y alterna.','Siéntate erguido con los dos pies planos.|Levanta solo los dedos gordos y presiona los otros.|Bájalos.|Ahora presiona los gordos y levanta los demás.','Un pie a la vez.','Hazlo de pie.']);
n('archLift','A',1,'',{...ring,props:rail,anchor:'f2',A:{a1:{to:[48,-106]}},B:{a1:{to:[48,-106]},l1:[0,0,104],l2:[0,0,90]}},
['Arch lifts','Draw the ball of your foot toward your heel to lift the arch.','Stand holding a wall, feet hip-wide and flat.|Without curling your toes, pull the ball of one foot toward the heel.|Hold the raised arch.|Relax and repeat. Swap halfway.','Do it sitting down.','Hold it while standing on that foot.'],
['Subir el arco del pie','Acerca la base de los dedos al talón para subir el arco.','Párate apoyado en la pared, pies planos.|Sin encoger los dedos, acerca la base de un pie hacia el talón.|Sostén el arco arriba.|Suelta y repite. Cambia a la mitad.','Hazlo sentado.','Sostenlo parado sobre ese pie.']);
n('seatSlide','A',1,'k',{props:chair,anchor:'f2',A:{...seated,l1:[90,52,135],l2:[90,0,90]},B:{...seated,l1:[90,-28,62],l2:[90,0,90]}},
['Seated heel slides','Slide one foot forward and back under the chair.','Sit tall near the front of a chair, feet on the floor.|Slide one foot forward until the knee is fairly straight.|Slide it back under you as far as is comfortable.|Keep it smooth. Swap legs halfway.','Use a shorter slide.','Pause 3 seconds at each end.'],
['Deslizar el talón sentado','Desliza un pie al frente y luego bajo la silla.','Siéntate erguido cerca del borde, pies en el piso.|Desliza un pie al frente hasta casi estirar la rodilla.|Llévalo hacia atrás bajo la silla hasta donde sea cómodo.|Suave. Cambia de pierna a la mitad.','Recorrido más corto.','Pausa de 3 segundos en cada extremo.']);
n('thighSet','A',1,'',{hold:true,props:chair,anchor:'f2',A:seated,B:{...seated,l1:[72,72,165],l2:[90,0,90]}},
['Seated thigh squeeze','Leg straight, heel down, tighten the front of your thigh.','Sit tall with one leg out straight and the heel on the floor.|Pull your toes up.|Tighten the front thigh and press the knee straight.|Hold, breathing, then relax. Swap halfway.','Keep the knee slightly bent.','Lift the heel a little while the thigh stays tight.'],
['Apretar el muslo sentado','Pierna estirada, talón apoyado, aprieta el muslo.','Siéntate erguido con una pierna estirada y el talón en el piso.|Sube la punta del pie.|Aprieta el muslo y estira la rodilla.|Sostén respirando y suelta. Cambia a la mitad.','Rodilla un poco doblada.','Levanta un poco el talón sin soltar el muslo.']);
n('kneeSqueeze','A',1,'',{hold:true,props:chair,anchor:'f2',A:seated,B:{t:154,a1:{to:[-6,-42]},l1:[90,0,90]}},
['Fist squeeze between knees','Put your fists between your knees and squeeze.','Sit near the front of a chair and lean forward a little.|Place both fists, one on the other, between your knees.|Squeeze your knees into them.|Hold while breathing, then let go.','Squeeze gently.','Squeeze harder for 10 seconds at a time.'],
['Apretar los puños con las rodillas','Puños entre las rodillas y aprieta.','Siéntate cerca del borde e inclínate un poco.|Pon los puños, uno sobre otro, entre las rodillas.|Aprieta las rodillas contra ellos.|Sostén respirando y suelta.','Aprieta suave.','Aprieta más fuerte 10 segundos.']);
n('kneePress','A',1,'',{hold:true,props:chair,anchor:'f2',A:{...seated,a1:[20,60]},B:{t:168,a1:{to:[-8,-44]},l1:[90,0,90]}},
['Hands-on-knees press-out','Push your knees out while your hands hold them in.','Sit tall with feet and knees together.|Place your hands on the outside of your knees.|Push your knees outward as your hands resist, without moving.|Hold, breathing, then relax.','Push gently.','Push harder and hold 10 seconds.'],
['Empujar las rodillas hacia afuera','Empuja las rodillas hacia afuera contra tus manos.','Siéntate erguido con pies y rodillas juntos.|Pon las manos por fuera de las rodillas.|Empuja hacia afuera mientras las manos resisten, sin moverte.|Sostén respirando y suelta.','Empuja suave.','Empuja más y sostén 10 segundos.']);
n('heelPress','A',1,'',{hold:true,props:chair,anchor:'f2',A:seated,B:{...seated,t:184,l1:[86,36,130],l2:[90,0,90]}},
['Seated heel dig','Press your heel down and back without moving it.','Sit tall with one foot a little ahead, toes up.|Dig that heel into the floor.|Pull back as if to drag it toward you, without it moving.|Hold, breathing, then relax. Swap halfway.','Press lightly.','Hold for 10 seconds at a time.'],
['Clavar el talón sentado','Presiona el talón abajo y atrás sin moverlo.','Siéntate erguido con un pie un poco adelante, punta arriba.|Clava ese talón en el piso.|Tira hacia ti como para arrastrarlo, sin que se mueva.|Sostén respirando y suelta. Cambia a la mitad.','Presiona suave.','Sostén 10 segundos.']);
n('anklePress','A',1,'',{hold:true,props:chair,anchor:'f2',A:{...seated,l1:[84,18,110],l2:[90,0,90]},B:{...seated,l1:[78,28,120],l2:[82,30,120]}},
['Crossed-ankle press','Cross your ankles and push one against the other.','Sit tall and cross one ankle in front of the other.|Push the back leg forward and the front leg back.|Nothing should move, but both thighs work.|Hold, relax, then cross the other way.','Push gently.','Lift both feet a little off the floor.'],
['Presión de tobillos cruzados','Cruza los tobillos y empuja uno contra otro.','Siéntate erguido y cruza un tobillo delante del otro.|Empuja la pierna de atrás al frente y la de adelante atrás.|No se mueven, pero trabajan los dos muslos.|Sostén, suelta y cruza al revés.','Empuja suave.','Levanta un poco los pies del piso.']);
n('lieThigh','A',1,'',{hold:true,lying:true,A:flat,B:{...flat,l1:[-90,-90,200],l2:[-90,-90,200]}},
['Lying thigh squeeze','On your back, legs straight, tighten your thighs and pull your toes up.','Lie on your back with legs straight.|Pull your toes toward you.|Tighten both thighs, pressing the backs of your knees down.|Hold for a few breaths and relax.','Do one leg at a time.','Hold for 10 seconds at a time.'],
['Apretar los muslos acostado','Boca arriba, piernas estiradas, aprieta los muslos y sube las puntas.','Acuéstate boca arriba con las piernas estiradas.|Trae las puntas hacia ti.|Aprieta los muslos empujando las corvas al piso.|Sostén unas respiraciones y suelta.','Una pierna a la vez.','Sostén 10 segundos.']);
n('shortKnee','A',1,'k',{lying:true,A:{t:90,hip:[0,-7],a1:[-90,-90],l1:[-112,-70,185],l2:{to:[-44,-3]}},B:{t:90,hip:[0,-7],a1:[-90,-90],l1:[-112,-108,185],l2:{to:[-44,-3]}}},
['Short-range knee straighten','On your back, knee resting raised, straighten just the lower leg.','Lie on your back with a rolled towel or pillow under one knee.|Tighten that thigh.|Lift the heel until the knee is straight, keeping the knee on the roll.|Lower slowly. Swap legs halfway.','Lift the heel only a little.','Hold straight for 5 seconds.'],
['Extensión corta de rodilla','Boca arriba, rodilla apoyada en alto, estira solo la pierna.','Acuéstate boca arriba con una toalla enrollada o almohada bajo una rodilla.|Aprieta ese muslo.|Sube el talón hasta estirar, sin despegar la rodilla del rollo.|Baja despacio. Cambia de pierna a la mitad.','Sube poco el talón.','Sostén estirada 5 segundos.']);
n('kneeLock','A',1,'k',{props:[{wall:54,top:-118}],A:{a1:{to:[48,-106]},l1:[16,-12,90],l2:[0,0,90]},B:{a1:{to:[48,-106]},l1:[0,0,90],l2:[0,0,90]}},
['Soft-to-straight knee','From a soft knee, tighten your thigh and straighten it.','Stand holding a wall, feet hip-wide.|Let one knee bend a little.|Tighten the thigh and straighten it without snapping back.|Soften and repeat. Swap halfway.','Bend the knee only slightly.','Do it standing on that leg alone.'],
['Rodilla de suelta a estirada','Desde la rodilla suelta, aprieta el muslo y estírala.','Párate apoyado en la pared, pies al ancho de las caderas.|Deja doblar un poco una rodilla.|Aprieta el muslo y estírala sin trabarla de golpe.|Suelta y repite. Cambia a la mitad.','Dóblala muy poco.','Hazlo parado solo en esa pierna.']);
n('splitRock','A',1,'a',{props:[{wall:58,top:-118}],A:{t:178,a1:{to:[52,-104]},l1:[10,-16,90],l2:[-26,-30,60]},B:{t:182,a1:{to:[52,-104]},l1:[20,20,120],l2:[-6,-6,90]}},
['Forward and back rocks','One foot ahead, rock your weight front to back.','Stand with one foot a short step ahead, holding a wall.|Move your weight onto the front foot, letting the back heel lift.|Rock back and let the front toes lift.|Keep it smooth. Swap feet halfway.','Make the rock smaller.','Let go of the wall.'],
['Vaivén adelante y atrás','Un pie adelante, mece el peso de uno a otro.','Párate con un pie un paso corto adelante, apoyado en la pared.|Pasa el peso al pie de adelante dejando subir el talón de atrás.|Vuelve atrás dejando subir la punta de adelante.|Suave. Cambia de pie a la mitad.','Vaivén más corto.','Suelta la pared.']);
n('kneeWall','A',1,'ka',{props:[{wall:40}],A:{a1:{to:[36,-112]},l1:[8,-2,90],l2:[-20,-24,90]},B:{a1:{to:[36,-112]},l1:[40,-30,90],l2:[-10,-32,90]}},
['Knee-to-wall rocks','Bend your front knee toward the wall with the heel down.','Face a wall with one foot close to it, hands on the wall.|Bend the front knee toward the wall.|Stop before the heel lifts.|Straighten and repeat. Swap feet halfway.','Move your foot closer and bend less.','Move your foot a little further back.'],
['Rodilla hacia la pared','Dobla la rodilla de adelante hacia la pared sin levantar el talón.','Frente a la pared, un pie cerca y las manos apoyadas.|Dobla la rodilla de adelante hacia la pared.|Para antes de que se levante el talón.|Estira y repite. Cambia de pie a la mitad.','Pie más cerca y dobla menos.','Pie un poco más atrás.']);
n('heelWalk','A',2,'a',{anchor:'f2',props:rail,A:{a1:{to:[48,-106]},l1:[0,0,128],l2:[0,0,128]},B:{a1:{to:[48,-106]},l1:[24,-10,125],l2:[0,0,128]}},
['March on your heels','Lift your toes and march gently on your heels.','Stand near a wall and hold it lightly.|Lift your toes so your weight is on your heels.|March slowly, keeping the toes up.|Rest your feet flat if your shins tire.','Just rock onto your heels and hold.','Take small steps forward and back on your heels.'],
['Marcha sobre los talones','Sube las puntas y marcha suave sobre los talones.','Párate junto a la pared y agárrate suave.|Levanta las puntas y pasa el peso a los talones.|Marcha despacio sin bajar las puntas.|Apoya los pies si se cansan las espinillas.','Solo ponte sobre los talones y sostén.','Da pasos cortos adelante y atrás sobre los talones.']);
n('starTap','A',2,'ak',{anchor:'f2',props:rail,A:{a1:{to:[48,-106]},l1:[30,18,70],l2:[10,-12,90]},B:{a1:{to:[48,-106]},l1:[-30,-34,35],l2:[10,-12,90]}},
['Balance and tap around','Stand on one leg and tap the other foot front, side and back.','Hold a wall and stand on one leg with the knee soft.|Tap the free toe in front of you.|Tap it out to the side, then behind.|Return to the middle. Swap legs halfway.','Tap close to your standing foot.','Let go of the wall and tap further.'],
['Equilibrio y toques alrededor','En una pierna, toca con el otro pie al frente, al lado y atrás.','Agárrate de la pared y párate en una pierna con la rodilla suelta.|Toca al frente con la punta libre.|Toca al lado y luego atrás.|Vuelve al centro. Cambia de pierna a la mitad.','Toca cerca del pie de apoyo.','Suelta la pared y toca más lejos.']);
n('balanceHead','A',2,'a',{anchor:'f2',props:rail,A:{a1:{to:[48,-106]},h:162,l1:[20,-40,60],l2:[0,0,90]},B:{a1:{to:[48,-106]},h:200,l1:[20,-40,60],l2:[0,0,90]}},
['Balance with head turns','Stand on one leg and slowly look around.','Hold a wall and lift one foot.|Once steady, turn your head slowly left and right.|Then look up and down a little.|Put the foot down if you feel dizzy. Swap halfway.','Keep the toe touching the floor.','Use one fingertip for support.'],
['Equilibrio mirando alrededor','En una pierna, mira despacio a los lados.','Agárrate de la pared y levanta un pie.|Ya estable, gira la cabeza despacio a un lado y otro.|Luego mira un poco arriba y abajo.|Baja el pie si te mareas. Cambia a la mitad.','La punta toca el piso.','Apóyate con un solo dedo.']);
n('balanceReach','A',2,'a',{anchor:'f2',props:[{wall:-54,top:-118}],A:{a1:[10,10],l1:[20,-40,60],l2:[0,0,90]},B:{t:170,a1:[88,92],l1:[14,-48,50],l2:[4,-6,90]}},
['Balance and reach','Stand on one leg and reach both arms forward.','Stand on one leg with a wall close by.|Keep your knee soft and stomach firm.|Reach your arms slowly forward, then bring them back.|Swap legs halfway.','Keep the toe down and reach less.','Reach forward and lower, holding 2 seconds.'],
['Equilibrio y alcance','En una pierna, estira los brazos al frente.','Párate en una pierna con una pared cerca.|Rodilla suelta y abdomen firme.|Estira despacio los brazos al frente y recógelos.|Cambia de pierna a la mitad.','Punta apoyada y alcance corto.','Estira más abajo y sostén 2 segundos.']);
n('tandemWalk','A',2,'a',{anchor:'f2',A:{a1:[20,30],l1:[0,0,90],l2:[-16,-18,75]},B:{a1:[30,40],l1:[26,-4,90],l2:[0,0,90]}},
['Heel-to-toe walk','Walk a line, placing each heel just in front of the other toes.','Stand beside a wall you can touch.|Place one heel just in front of the other foot.|Walk a few slow steps like this.|Turn carefully and come back.','Leave a small gap between your feet.','Walk it backward.'],
['Caminar talón con punta','Camina en línea poniendo un talón delante de la otra punta.','Párate junto a una pared que puedas tocar.|Pon un talón justo delante del otro pie.|Camina así unos pasos lentos.|Gira con cuidado y regresa.','Deja un pequeño espacio entre los pies.','Hazlo hacia atrás.']);
n('edgeRoll','A',1,'a',{front:true,anchor:'f2',A:{a1:[30,30],l1:[5,5,28]},B:{a1:[30,30],l1:[5,5,95]}},
['Ankle edge rolls','Roll slowly to the outer edges of your feet and back to the inner.','Stand with feet hip-wide, holding a wall if you like.|Shift slowly onto the outer edges of both feet.|Return through flat.|Press gently to the inner edges. Keep it small.','Do it sitting down.','Do it without holding anything.'],
['Rodar los bordes del pie','Rueda despacio al borde externo del pie y luego al interno.','Párate al ancho de las caderas, apoyado si quieres.|Pasa despacio al borde externo de los dos pies.|Vuelve a apoyarlos planos.|Presiona suave el borde interno. Recorrido corto.','Hazlo sentado.','Sin apoyarte.']);
n('bentCalf','A',1,'ak',{props:rail,anchor:'toe1',A:{a1:{to:[48,-102]},l1:[30,-22,90]},B:{a1:{to:[48,-108]},l1:[30,-22,48]}},
['Bent-knee calf raises','Knees softly bent, lift and lower your heels.','Hold a wall with your knees slightly bent.|Keep that bend the whole time.|Lift your heels, then lower them slowly.|Keep your ankles straight, not rolling out.','Lift only a little.','Lower in 3 slow seconds.'],
['Talones arriba con rodillas dobladas','Con las rodillas algo dobladas, sube y baja los talones.','Agárrate de la pared con las rodillas un poco dobladas.|Mantén esa flexión todo el tiempo.|Sube los talones y bájalos despacio.|Tobillos rectos, sin irse hacia afuera.','Sube muy poco.','Baja en 3 segundos.']);
n('wallHeel','A',1,'k',{hold:true,props:[{wall:-30}],A:{a1:[6,6],l1:[0,0,90]},B:{a1:[6,6],l1:[-6,-50,-10],l2:[0,0,90]}},
['Heel press into the wall','Back to the wall, press one heel into it and hold.','Stand with your back a short step from a wall.|Bend one knee until the heel meets the wall.|Press the heel into it, holding your thighs level.|Hold, breathing, then swap legs.','Press lightly and hold a chair.','Press harder for 10 seconds.'],
['Talón contra la pared','De espaldas a la pared, presiona un talón y sostén.','Párate de espaldas a la pared, a un paso corto.|Dobla una rodilla hasta tocar la pared con el talón.|Presiona el talón contra ella con los muslos alineados.|Sostén respirando y cambia de pierna.','Presiona suave y apóyate en una silla.','Presiona más fuerte 10 segundos.']);

// ----- cardio -----
n('grapevine','K',2,'a',{front:true,anchor:'f2',A:{a1:[50,-20],l1:[28,28],l2:[2,2]},B:{a1:[90,95],l1:[-12,-12],l2:[12,12]}},
['Grapevine steps','Step side, cross behind, step side and tap.','Step out to one side.|Cross the other foot just behind it.|Step out again and tap your feet together.|Travel back the other way.','Skip the cross and step together.','Add arm swings and a faster rhythm.'],
['Paso cruzado lateral','Paso al lado, cruza atrás, paso y toque.','Da un paso hacia un lado.|Cruza el otro pie un poco por detrás.|Vuelve a abrir y toca juntando los pies.|Regresa hacia el otro lado.','Sin cruzar: paso y junta.','Añade brazos y un ritmo más rápido.']);
n('vStep','K',1,'',{front:true,anchor:'f2',A:{a1:[20,60],l1:[3,3]},B:{a1:[135,150],l1:[30,30]}},
['V step','Step out wide, one foot then the other, then back together.','Start with feet together.|Step one foot forward and wide, then the other.|Step the first foot back, then the second.|Let your arms rise as you step out.','Make the V small.','Move faster and reach higher.'],
['Paso en V','Abre un pie y luego el otro, y regresa.','Empieza con los pies juntos.|Lleva un pie adelante y abierto, luego el otro.|Regresa el primero y después el segundo.|Sube los brazos al abrir.','V pequeña.','Más rápido y brazos más altos.']);
n('mambo','K',1,'',{anchor:'f2',A:{a1:[-25,20],a2:[50,110],l1:[26,2,90],l2:[-4,-6,90]},B:{a1:[50,110],a2:[-25,20],l1:[-28,-32,45],l2:[4,-4,90]}},
['Mambo step','Rock one foot forward, back to the middle, then behind.','Stand with feet hip-wide.|Step one foot forward and rock onto it.|Rock back and bring it behind you.|Return to the middle and keep the rhythm. Swap legs halfway.','Take tiny steps.','Add a hip swing and bigger arms.'],
['Paso de mambo','Lleva un pie al frente, al centro y luego atrás.','Párate al ancho de las caderas.|Da un paso al frente y pasa el peso.|Vuelve y llévalo atrás.|Regresa al centro sin perder el ritmo. Cambia de pierna a la mitad.','Pasos muy cortos.','Mueve la cadera y los brazos.']);
n('stepTouch','K',1,'',{front:true,anchor:'f2',A:{a1:[80,88],l1:[26,26],l2:[2,2]},B:{a1:[30,-70],l1:[2,2],l2:[26,26]}},
['Step touch and clap','Step to the side, bring your feet together and clap.','Step one foot out to the side.|Bring the other foot to meet it with a light tap.|Clap in front of your chest.|Step back the other way.','Skip the clap.','Clap overhead and pick up the pace.'],
['Paso lateral con aplauso','Paso al lado, junta los pies y aplaude.','Da un paso al lado.|Trae el otro pie con un toque suave.|Aplaude frente al pecho.|Regresa hacia el otro lado.','Sin aplauso.','Aplaude arriba y más rápido.']);
n('tapPunch','K',1,'',{A:{a1:[25,150],a2:[12,158]},B:{a1:[92,92],a2:[12,158],l1:[24,24,120],l2:[2,-4,90]}},
['Tap and punch','Tap one heel forward as you punch with the other arm.','Stand with fists up by your chin.|Tap one heel forward.|Punch the opposite arm ahead at the same time.|Return and change sides.','Tap without punching.','Punch twice for each tap.'],
['Toque y golpe','Toca al frente con un talón y golpea con el brazo contrario.','Párate con los puños junto al mentón.|Toca al frente con un talón.|A la vez golpea con el brazo contrario.|Regresa y cambia de lado.','Toca sin golpear.','Dos golpes por cada toque.']);
n('swimMarch','K',1,'s',{anchor:'f2',A:{a1:[165,172],a2:[-30,-10],l1:[0,0,90]},B:{a1:[-30,-10],a2:[165,172],l1:[55,0,75],l2:[0,0,90]}},
['Swimming march','March while your arms swim forward.','March on the spot at an easy pace.|Reach one arm up and forward.|Pull it down as the other comes over.|Keep your chest tall.','March slowly and keep the arms low.','Lift your knees higher and swim faster.'],
['Marcha nadando','Marcha mientras los brazos nadan.','Marcha en el sitio a ritmo suave.|Estira un brazo arriba y al frente.|Bájalo mientras pasa el otro.|Pecho erguido.','Marcha lenta y brazos bajos.','Sube más las rodillas y más rápido.']);
n('curlPull','K',1,'k',{anchor:'f2',A:{a1:[80,92],l1:[4,0,90]},B:{a1:[-35,70],l1:[4,-95,0],l2:[2,0,90]}},
['Heel curl and pull','Bring one heel up behind as you pull your elbows back.','Stand with arms reaching forward.|Bend one knee, heel toward your bottom.|Pull both elbows back as you do.|Put the foot down, reach, and change legs.','Lift the heel only a little.','Move faster, keeping the steps soft.'],
['Talón atrás y remo','Sube un talón atrás mientras llevas los codos atrás.','Párate con los brazos al frente.|Dobla una rodilla llevando el talón hacia el glúteo.|A la vez lleva los codos atrás.|Apoya, estira y cambia de pierna.','Sube poco el talón.','Más rápido, con pisadas suaves.']);
n('sideReachTap','K',1,'',{front:true,anchor:'f2',A:{a1:[15,150],l1:[3,3]},B:{a1:[30,-60],a2:[160,185],t:190,l1:[34,34],l2:[2,2]}},
['Side tap and reach','Tap one foot out and reach the opposite arm up and over.','Stand with feet together.|Tap one foot out to the side.|Reach the other arm up and over toward it.|Return and change sides.','Reach forward at chest height.','Move faster and reach further.'],
['Toque lateral con alcance','Toca al lado con un pie y estira el brazo contrario.','Párate con los pies juntos.|Toca al lado con un pie.|Estira el brazo contrario arriba hacia ese lado.|Regresa y cambia.','Estira al frente a la altura del pecho.','Más rápido y más largo.']);
n('boxerRock','K',1,'',{front:true,anchor:'f2',A:{t:172,a1:[35,158],l1:[20,6],l2:[8,8]},B:{t:188,a1:[35,158],l1:[8,8],l2:[20,6]}},
['Boxer rock','Guard up and rock lightly from foot to foot.','Stand with feet wider than your hips, fists by your chin.|Bend your knees a little.|Rock your weight from side to side with a light bounce in the knees.|Keep both feet on the floor.','Sway slowly without the bend.','Add a quick punch each time you change sides.'],
['Vaivén de boxeador','Guardia arriba y mécete de un pie al otro.','Párate con los pies abiertos y los puños junto al mentón.|Dobla un poco las rodillas.|Pasa el peso de lado a lado con un rebote suave de rodillas.|Los dos pies en el piso.','Vaivén lento sin doblar.','Un golpe rápido en cada cambio.']);
n('ropeClimb','K',1,'s',{anchor:'f2',A:{a1:[170,178],a2:[70,150],l1:[0,0,90],l2:[55,0,75]},B:{a1:[70,150],a2:[170,178],l1:[55,0,75],l2:[0,0,90]}},
['Rope-climb march','March as your hands climb an imaginary rope.','March on the spot.|Reach one hand high as if gripping a rope.|Pull it down while the other reaches.|Match each pull to a step.','Keep your hands at head height or below.','Lift your knees higher and climb faster.'],
['Marcha trepando la cuerda','Marcha mientras las manos trepan una cuerda.','Marcha en el sitio.|Estira una mano arriba como agarrando una cuerda.|Tira hacia abajo mientras sube la otra.|Un tirón por cada paso.','Manos a la altura de la cabeza o menos.','Rodillas más altas y más rápido.']);
n('seatSki','K',1,'',{props:chair,anchor:'f2',A:{...seated,a1:[150,155]},B:{t:158,a1:[-40,-35],l1:[90,0,90]}},
['Seated ski swings','Sitting tall, swing both arms high and then past your hips.','Sit near the front of a chair, feet flat.|Swing both arms up.|Swing them down and back past your hips, leaning a little.|Keep a brisk, even rhythm.','Swing only from chest to lap.','Tap your heels in time and go faster.'],
['Esquí sentado','Sentado, balancea los brazos arriba y luego atrás.','Siéntate cerca del borde con los pies planos.|Sube los dos brazos.|Bájalos y llévalos atrás de las caderas, inclinándote un poco.|Ritmo vivo y parejo.','Solo del pecho a las piernas.','Toca con los talones al ritmo y más rápido.']);

// ----- cool-down -----
n('seatTurn','s-back',1,'b',{hold:true,props:chair,anchor:'f2',A:{...seated,a1:[20,60]},B:{...seated,t:182,h:165,a1:[60,120],a2:[-55,-70]}},
['Seated turn stretch','Sit sideways to the chair back and turn gently toward it.','Sit tall on a chair, feet flat.|Turn your chest to one side.|Hold the chair back or seat lightly and breathe.|Come back slowly. Swap sides halfway.','Turn only a little.','Grow taller with each breath and turn a bit more.'],
['Giro sentado','Sentado y erguido, gira suave hacia el respaldo.','Siéntate erguido con los pies planos.|Gira el pecho hacia un lado.|Sujétate suave del respaldo o asiento y respira.|Vuelve despacio. Cambia de lado a la mitad.','Gira muy poco.','Crece en cada respiración y gira un poco más.']);
n('neckBack','s-upper',1,'',{hold:true,A:{a1:[4,8]},B:{t:178,h:135,a1:[150,265]}},
['Back-of-neck stretch','Lower your chin and rest your hands lightly on your head.','Stand or sit tall.|Lower your chin toward your chest.|Rest your hands lightly on the back of your head without pulling.|Hold and breathe slowly.','Let your arms stay by your sides.','Add the gentle weight of your elbows pointing down.'],
['Estiramiento de nuca','Baja el mentón y apoya las manos suave en la cabeza.','Párate o siéntate erguido.|Baja el mentón hacia el pecho.|Apoya las manos en la nuca sin tirar.|Sostén respirando despacio.','Deja los brazos a los lados.','Deja caer suave el peso de los codos.']);
n('shinStretch','s-calf',1,'a',{hold:true,anchor:'f2',props:rail,A:{a1:{to:[48,-106]}},B:{a1:{to:[48,-106]},l1:[-12,-28,-75],l2:[4,-6,90]}},
['Front-of-shin stretch','Rest the top of your toes behind you and lower gently.','Hold a wall.|Put one foot a short step back, the top of the toes on the floor.|Bend the front knee a little until the front of the back shin stretches.|Hold and breathe. Swap halfway.','Press more lightly.','Sink a little lower with both knees.'],
['Estiramiento de la espinilla','Apoya el empeine atrás y baja suave.','Agárrate de la pared.|Pon un pie un paso corto atrás, apoyando el empeine de los dedos.|Dobla un poco la rodilla de adelante hasta sentir la espinilla de atrás.|Sostén respirando. Cambia a la mitad.','Presiona menos.','Baja un poco más con las dos rodillas.']);

// Full steps for the first 66 exercises: id -> [English, Spanish], steps split by '|'.
const STEPS={
seatMarch:['Sit tall near the front of a chair or bed, feet flat.|Tighten your stomach a little and hold the seat if you like.|Lift one knee a few centimetres.|Put that foot down and lift the other.|Keep a slow, even march and breathe.','Siéntate erguido cerca del borde de una silla o cama, pies planos.|Aprieta un poco el abdomen y agárrate del asiento si quieres.|Sube una rodilla unos centímetros.|Apoya ese pie y sube el otro.|Marcha lenta y pareja, respirando.'],
ankle:['Sit tall near the front of a chair.|Stretch one leg out a little, heel just off or on the floor.|Draw slow circles with your foot one way.|Then circle the other way.|Swap feet halfway.','Siéntate erguido cerca del borde.|Estira un poco una pierna, con el talón en el piso o apenas arriba.|Dibuja círculos lentos con el pie en un sentido.|Luego en el otro.|Cambia de pie a la mitad.'],
toeSeat:['Sit tall with both feet flat.|Lift your toes while your heels stay down.|Lower your toes.|Lift your heels while your toes stay down.|Lower and repeat at a steady pace.','Siéntate erguido con los dos pies planos.|Levanta las puntas sin despegar los talones.|Bájalas.|Levanta los talones sin despegar las puntas.|Baja y repite a ritmo parejo.'],
armCircle:['Sit or stand tall with stomach gently tight.|Raise your arms out to the sides, no higher than your shoulders.|Make small circles forward.|Halfway, circle backward.|Lower your arms when done.','Siéntate o párate erguido con el abdomen suave y firme.|Abre los brazos a los lados, no más arriba de los hombros.|Haz círculos pequeños hacia adelante.|A la mitad, hacia atrás.|Baja los brazos al terminar.'],
hugOpen:['Stand or sit tall.|Open your arms wide at chest height.|Wrap them around yourself in a hug.|Open wide again.|Swap which arm is on top each time.','Párate o siéntate erguido.|Abre bien los brazos a la altura del pecho.|Abrázate.|Vuelve a abrir.|Alterna el brazo que queda encima.'],
slowMarch:['Stand tall with feet hip-wide.|Lift one foot and swing the opposite arm forward.|Put the foot down softly.|Lift the other foot.|Keep a slow, steady walk on the spot.','Párate erguido con los pies al ancho de las caderas.|Levanta un pie y lleva al frente el brazo contrario.|Apóyalo suave.|Levanta el otro.|Marcha lenta y pareja en el sitio.'],
heelDig:['Stand tall with feet together.|Tap one heel on the floor in front, toes up.|Bring the foot back.|Tap the other heel.|Keep your chest up and breathe.','Párate erguido con los pies juntos.|Toca el piso al frente con un talón, punta arriba.|Regresa el pie.|Toca con el otro talón.|Pecho arriba y respira.'],
sway:['Stand with feet a bit wider than your hips, knees soft.|Move your weight slowly onto one foot.|Pass through the middle.|Shift onto the other foot.|Keep your chest facing forward.','Párate con los pies algo más abiertos que las caderas, rodillas sueltas.|Pasa el peso despacio a un pie.|Pasa por el centro.|Lleva el peso al otro pie.|El pecho siempre al frente.'],
sitStand:['Sit near the front of a chair or bed, feet hip-wide, slightly back.|Lean your chest forward.|Push through your heels and stand up tall.|Touch the seat behind your legs, push your hips back.|Sit down slowly and repeat.','Siéntate cerca del borde, pies al ancho de las caderas y algo atrás.|Inclina el pecho al frente.|Empuja con los talones y ponte de pie.|Lleva la cadera atrás buscando el asiento.|Siéntate despacio y repite.'],
miniSquat:['Hold a desk or the wall, feet hip-wide.|Push your hips back as if to sit.|Bend your knees only a little, heels down.|Keep knees pointing the same way as your toes.|Press through your feet to stand tall.','Agárrate de un escritorio o la pared, pies al ancho de las caderas.|Lleva la cadera atrás como para sentarte.|Dobla poco las rodillas, talones apoyados.|Rodillas en la dirección de las puntas.|Empuja el piso para subir.'],
kneeExt:['Sit tall on a chair, both feet down.|Slowly straighten one knee.|Squeeze the thigh for a moment.|Lower the foot with control.|Do the other leg and keep alternating.','Siéntate erguido con los dos pies apoyados.|Estira despacio una rodilla.|Aprieta el muslo un momento.|Baja el pie con control.|Haz la otra pierna y sigue alternando.'],
hamCurl:['Stand tall holding the wall.|Keep your knees side by side.|Bend one knee to bring the heel toward your bottom.|Lower it slowly.|Alternate legs.','Párate erguido agarrándote de la pared.|Mantén las rodillas juntas.|Dobla una rodilla llevando el talón al glúteo.|Bájalo despacio.|Alterna las piernas.'],
sideLeg:['Hold a wall or chair back and stand tall.|Put your weight on one leg, knee soft.|Lift the other straight leg out to the side, toes forward.|Lower slowly without leaning.|Swap sides halfway.','Agárrate de la pared o una silla y párate erguido.|Carga una pierna, rodilla suelta.|Sube la otra estirada hacia el lado, punta al frente.|Baja despacio sin inclinarte.|Cambia de lado a la mitad.'],
kickBack:['Hold the wall and lean forward a little.|Stand on one leg.|Squeeze your bottom and move the other leg straight back.|Return without arching your lower back.|Swap sides halfway.','Agárrate de la pared e inclínate un poco.|Párate en una pierna.|Aprieta el glúteo y lleva la otra pierna estirada atrás.|Regresa sin arquear la espalda.|Cambia de lado a la mitad.'],
calfRaise:['Hold the wall, feet hip-wide.|Keep your ankles straight, not rolling out.|Rise onto the balls of both feet.|Pause at the top.|Lower your heels slowly.','Agárrate de la pared, pies al ancho de las caderas.|Tobillos derechos, sin irse hacia afuera.|Sube en la punta de los dos pies.|Pausa arriba.|Baja los talones despacio.'],
toeRaise:['Lean your back on the wall with heels a step forward.|Stand with soft knees.|Lift your toes toward your shins.|Pause a moment.|Lower your toes and repeat.','Apoya la espalda en la pared con los talones un paso adelante.|Rodillas sueltas.|Levanta las puntas hacia las espinillas.|Pausa un momento.|Bájalas y repite.'],
wallSit:['Lean your back on the wall with feet well forward, hip-wide.|Slide down only a little.|Keep knees above or behind your toes.|Hold a moment while breathing.|Press through your feet to slide up.','Apoya la espalda en la pared con los pies adelante, al ancho de las caderas.|Baja solo un poco.|Rodillas sin pasar las puntas.|Sostén un momento respirando.|Empuja con los pies para subir.'],
stepBack:['Hold the wall and stand tall.|Reach one foot back and tap the toe.|Let the front knee bend a little.|Bring the foot back beside the other.|Alternate legs.','Agárrate de la pared y párate erguido.|Lleva un pie atrás y toca con la punta.|Deja doblar un poco la rodilla de adelante.|Regresa el pie junto al otro.|Alterna las piernas.'],
balance:['Stand beside the wall and hold it.|Tighten your stomach and look at one point.|Lift one foot just off the floor.|Stand as still as you can.|Swap feet halfway.','Párate junto a la pared y agárrate.|Aprieta el abdomen y mira un punto fijo.|Despega apenas un pie.|Quédate lo más quieto que puedas.|Cambia de pie a la mitad.'],
hinge:['Stand with feet hip-wide, hands on hips, knees soft.|Push your bottom straight back.|Tip your chest forward with a flat back.|Stop when you feel the back of your legs.|Squeeze your bottom to stand up.','Párate con los pies al ancho de las caderas, manos en la cintura, rodillas sueltas.|Lleva el glúteo atrás.|Inclina el pecho con la espalda recta.|Para al sentir la parte de atrás de las piernas.|Aprieta el glúteo para subir.'],
wallPush:['Put your hands on the wall at chest height, shoulder-wide.|Step back until your body makes a straight line.|Bend your elbows to bring your chest to the wall.|Push away until your arms are straight.|Keep your stomach tight throughout.','Apoya las manos en la pared a la altura del pecho, al ancho de los hombros.|Da un paso atrás hasta formar una línea recta.|Dobla los codos y acerca el pecho.|Empuja hasta estirar los brazos.|Abdomen firme todo el tiempo.'],
closePush:['Put your hands close together on the wall, a bit below your shoulders.|Step back into a straight line.|Bend your elbows, keeping them near your ribs.|Push back to straight arms.|Breathe out as you push.','Junta las manos en la pared, un poco más abajo de los hombros.|Da un paso atrás en línea recta.|Dobla los codos pegados a las costillas.|Empuja hasta estirar.|Exhala al empujar.'],
wallPlank:['Put your forearms on the wall, elbows under your shoulders.|Step your feet back.|Make a straight line from head to heels.|Tighten your stomach and bottom.|Hold and keep breathing.','Apoya los antebrazos en la pared, codos bajo los hombros.|Da pasos atrás.|Forma una línea recta de la cabeza a los talones.|Aprieta abdomen y glúteo.|Sostén y sigue respirando.'],
taps:['Put your hands on the wall and step back, feet wide.|Tighten your stomach.|Lift one hand and touch the other shoulder.|Put it back and lift the other.|Keep your hips still.','Apoya las manos en la pared y da un paso atrás, pies separados.|Aprieta el abdomen.|Toca el hombro contrario con una mano.|Apóyala y sube la otra.|Sin mover las caderas.'],
press:['Sit or stand tall, stomach gently tight.|Start with your hands beside your shoulders.|Reach both arms up without arching.|Lower them back to your shoulders.|Breathe out as you reach.','Siéntate o párate erguido, abdomen firme.|Empieza con las manos junto a los hombros.|Sube los dos brazos sin arquear la espalda.|Bájalos a los hombros.|Exhala al subir.'],
chest:['Stand or sit tall.|Press your palms together hard in front of your chest.|Keeping the pressure, push them forward.|Pull them back to your chest.|Keep breathing and your shoulders down.','Párate o siéntate erguido.|Junta las palmas con fuerza frente al pecho.|Sin soltar la presión, empújalas al frente.|Regrésalas al pecho.|Respira y mantén los hombros abajo.'],
sideRaise:['Stand tall with arms by your sides.|Keep a soft bend in your elbows.|Raise both arms out to shoulder height.|Pause a moment.|Lower slowly without shrugging.','Párate erguido con los brazos a los lados.|Codos apenas doblados.|Sube los dos brazos hasta los hombros.|Pausa un momento.|Baja despacio sin encoger los hombros.'],
wPull:['Stand or sit tall and reach up in a Y.|Tighten your stomach.|Pull your elbows down toward your ribs.|Squeeze your shoulder blades together.|Reach back up to the Y.','Párate o siéntate erguido con los brazos en Y.|Aprieta el abdomen.|Baja los codos hacia las costillas.|Junta los omóplatos.|Vuelve a la Y.'],
angel:['Stand with your back to the wall, feet a little forward.|Put your arms up with elbows bent at shoulder height.|Slide your arms up as far as is comfortable.|Slide them back down.|Keep your lower back gently toward the wall.','Párate de espaldas a la pared, pies un poco adelante.|Brazos arriba con codos doblados a la altura de los hombros.|Desliza los brazos hacia arriba hasta donde sea cómodo.|Bájalos.|Espalda baja cerca de la pared.'],
row:['Stand with soft knees.|Push your hips back and tip your chest forward, back flat.|Let your arms hang.|Pull your elbows back and squeeze between your shoulders.|Lower your arms and repeat.','Párate con las rodillas sueltas.|Lleva la cadera atrás e inclina el pecho, espalda recta.|Deja colgar los brazos.|Lleva los codos atrás y aprieta entre los hombros.|Baja los brazos y repite.'],
elbowPush:['Stand with your back to the wall, heels a short step forward.|Bend your elbows so they touch the wall behind you.|Lean back onto your elbows.|Push your elbows into the wall to move your body forward.|Return slowly.','Párate de espaldas a la pared, talones un paso corto adelante.|Dobla los codos hasta que toquen la pared.|Recuéstate sobre los codos.|Empuja la pared con ellos para separar el cuerpo.|Regresa despacio.'],
wallBird:['Stand facing the wall with your left hand on it.|Tighten your stomach.|Reach your right arm up as your left leg goes back.|Hold a second, then return.|Halfway, swap to the other arm and leg.','Frente a la pared, apoya la mano izquierda.|Aprieta el abdomen.|Sube el brazo derecho mientras la pierna izquierda va atrás.|Sostén un segundo y regresa.|A la mitad, cambia de brazo y pierna.'],
backLift:['Lie face down on the bed or floor, arms by your sides.|Keep your eyes down and neck long.|Gently squeeze your bottom.|Lift your chest a few centimetres.|Lower slowly and repeat.','Acuéstate boca abajo, brazos a los lados.|Mirada abajo y cuello largo.|Aprieta suave el glúteo.|Levanta el pecho unos centímetros.|Baja despacio y repite.'],
kneeLift:['Stand tall with your arms up.|Tighten your stomach.|Lift one knee as you pull your elbows down toward it.|Put the foot down and reach up.|Alternate sides.','Párate erguido con los brazos arriba.|Aprieta el abdomen.|Sube una rodilla mientras bajas los codos hacia ella.|Apoya el pie y estira arriba.|Alterna.'],
seatKnee:['Sit near the edge of a sturdy chair, hands holding the seat.|Lean back a little with a long spine.|Tighten your stomach.|Lift your knees toward your chest.|Lower with control.','Siéntate al borde de una silla firme, manos en el asiento.|Inclínate un poco atrás, espalda larga.|Aprieta el abdomen.|Sube las rodillas hacia el pecho.|Baja con control.'],
sideBend:['Stand with feet apart, knees soft.|Slide one hand down your leg.|Reach the other arm up and over.|Come back to the middle.|Change sides.','Párate con los pies separados, rodillas sueltas.|Desliza una mano por la pierna.|Pasa el otro brazo por encima.|Vuelve al centro.|Cambia de lado.'],
lyingMarch:['Lie on your back, knees bent, feet flat.|Press your lower back gently down.|Lift one foot until the knee is over the hip.|Lower it softly.|Alternate legs.','Acuéstate boca arriba, rodillas dobladas, pies apoyados.|Presiona suave la espalda baja.|Sube un pie hasta dejar la rodilla sobre la cadera.|Bájalo suave.|Alterna.'],
deadBug:['Lie on your back, arms up, knees over hips.|Press your lower back down.|Reach one arm back as the opposite heel goes down.|Return to the start.|Do the other side.','Acuéstate boca arriba, brazos arriba, rodillas sobre las caderas.|Presiona la espalda baja.|Lleva un brazo atrás mientras baja el talón contrario.|Regresa al inicio.|Haz el otro lado.'],
bridge:['Lie on your back, knees bent, feet flat and hip-wide.|Arms by your sides.|Squeeze your bottom and lift your hips.|Stop when shoulders, hips and knees line up.|Lower slowly.','Acuéstate boca arriba, rodillas dobladas, pies apoyados al ancho de las caderas.|Brazos a los lados.|Aprieta el glúteo y sube la cadera.|Para cuando hombros, cadera y rodillas queden en línea.|Baja despacio.'],
heelSlide:['Lie on your back with legs straight.|Tighten your stomach a little.|Slide one heel toward your bottom.|Slide it back out.|Alternate legs.','Acuéstate boca arriba con las piernas estiradas.|Aprieta un poco el abdomen.|Desliza un talón hacia el glúteo.|Vuelve a estirar.|Alterna.'],
legRaise:['Lie on your back with one knee bent, that foot flat.|Tighten the thigh of the straight leg.|Lift it to the height of the other knee.|Lower it slowly.|Swap legs halfway.','Acuéstate boca arriba con una rodilla doblada y ese pie apoyado.|Aprieta el muslo de la pierna estirada.|Súbela hasta la altura de la otra rodilla.|Bájala despacio.|Cambia a la mitad.'],
sideLie:['Lie on your side, lower arm under your head.|Stack your hips and keep legs straight.|Lift the top leg, toes forward.|Lower slowly.|Swap sides halfway.','Acuéstate de lado, el brazo de abajo bajo la cabeza.|Caderas una sobre otra y piernas estiradas.|Sube la pierna de arriba, punta al frente.|Baja despacio.|Cambia de lado a la mitad.'],
calfStretch:['Put your hands on the wall.|Step one foot well back, toes forward.|Keep that heel down and the leg straight.|Bend the front knee and lean in until the calf stretches.|Hold and breathe. Swap halfway.','Apoya las manos en la pared.|Lleva un pie bien atrás, punta al frente.|Talón apoyado y pierna estirada.|Dobla la rodilla de adelante hasta sentir la pantorrilla.|Sostén respirando. Cambia a la mitad.'],
hamStretch:['Sit near the edge of a chair.|Stretch one leg out, heel down, toes up.|Keep your back flat and lean forward from the hips.|Stop when you feel the back of the thigh.|Hold and breathe. Swap halfway.','Siéntate cerca del borde.|Estira una pierna, talón apoyado y punta arriba.|Espalda recta e inclínate desde la cadera.|Para al sentir la parte de atrás del muslo.|Sostén respirando. Cambia a la mitad.'],
chestOpen:['Stand or sit tall.|Clasp your hands, or hold your wrists, behind your lower back.|Roll your shoulders back and down.|Lift your chest without arching much.|Hold and breathe.','Párate o siéntate erguido.|Junta las manos, o sujeta las muñecas, detrás de la espalda baja.|Lleva los hombros atrás y abajo.|Sube el pecho sin arquear mucho.|Sostén respirando.'],
cross:['Stand or sit tall.|Bring one straight arm across your chest.|Hold it just above the elbow with the other arm.|Keep your shoulder down and breathe.|Swap arms halfway.','Párate o siéntate erguido.|Cruza un brazo estirado frente al pecho.|Sujétalo arriba del codo con el otro.|Hombro abajo y respira.|Cambia a la mitad.'],
triceps:['Stand or sit tall.|Reach one hand up, then down your back.|Hold that elbow with the other hand.|Guide it gently without forcing the neck.|Swap arms halfway.','Párate o siéntate erguido.|Sube una mano y bájala por la espalda.|Sujeta ese codo con la otra mano.|Guíalo suave sin forzar el cuello.|Cambia a la mitad.'],
sideStretch:['Stand with feet hip-wide, or sit tall.|Reach one arm up.|Lean gently toward the other side.|Hold and breathe into your ribs.|Come up slowly and swap halfway.','Párate con los pies al ancho de las caderas o siéntate.|Sube un brazo.|Inclínate suave hacia el otro lado.|Sostén respirando hacia las costillas.|Sube despacio y cambia a la mitad.'],
kneeHug:['Lie on your back with knees bent.|Lift one leg and hold behind the thigh.|Draw it gently toward you, only as far as your knee likes.|Hold and breathe.|Swap legs halfway.','Acuéstate boca arriba con las rodillas dobladas.|Sube una pierna y sujeta por detrás del muslo.|Acércala suave, solo hasta donde la rodilla quiera.|Sostén respirando.|Cambia a la mitad.'],
breathe:['Stand or sit tall with arms by your sides.|Breathe in as you float your arms up.|Reach comfortably high.|Breathe out as you lower them.|Keep each breath slow.','Párate o siéntate erguido con los brazos a los lados.|Inhala mientras subes los brazos.|Sube hasta donde sea cómodo.|Exhala mientras los bajas.|Respiraciones lentas.'],
punches:['Stand with one foot slightly ahead, fists up.|Tighten your stomach.|Punch forward with one arm without locking the elbow.|Bring it back as the other punches.|Swap the front foot halfway.','Párate con un pie un poco adelante y puños arriba.|Aprieta el abdomen.|Golpea al frente sin bloquear el codo.|Regrésalo mientras sale el otro.|Cambia de pie a la mitad.'],
seatPunch:['Sit tall near the front of a chair.|Hold your fists by your chest.|Punch forward with one arm.|Pull it back as the other punches.|Breathe out with each punch.','Siéntate erguido cerca del borde.|Puños junto al pecho.|Golpea al frente con un brazo.|Regrésalo mientras sale el otro.|Exhala en cada golpe.'],
stepReach:['Stand with feet together, hands at your chest.|Take a small step to the side.|Push both arms out in front.|Step back in and pull your hands home.|Go the other way.','Párate con los pies juntos, manos en el pecho.|Da un paso corto al lado.|Empuja los dos brazos al frente.|Regresa y recoge las manos.|Ve al otro lado.'],
uppercut:['Stand with one foot slightly ahead, elbows by your ribs.|Keep your stomach tight.|Punch upward toward chin height.|Lower it as the other arm punches.|Swap the front foot halfway.','Párate con un pie un poco adelante, codos en las costillas.|Abdomen firme.|Golpea hacia arriba a la altura del mentón.|Baja mientras sube el otro.|Cambia de pie a la mitad.'],
chop:['Stand with feet wide, knees soft.|Put your hands together above one shoulder.|Pull them down across your body to the opposite hip.|Lift them back up the same way.|Swap sides halfway.','Párate con los pies abiertos, rodillas sueltas.|Manos juntas sobre un hombro.|Bájalas cruzando hasta la cadera contraria.|Súbelas por el mismo camino.|Cambia de lado a la mitad.'],
curlUp:['Lie on your back, knees bent, hands on your thighs.|Tighten your stomach and tuck your chin a little.|Lift your head and shoulders, hands sliding toward your knees.|Pause.|Lower slowly.','Acuéstate boca arriba, rodillas dobladas, manos en los muslos.|Aprieta el abdomen y mete un poco el mentón.|Levanta cabeza y hombros deslizando las manos hacia las rodillas.|Pausa.|Baja despacio.'],
sidePlank:['Stand side-on to the wall with your forearm on it.|Walk your feet out a little.|Lift your hips into a straight line.|Hold, breathing.|Turn around halfway.','Párate de lado a la pared con el antebrazo apoyado.|Aleja un poco los pies.|Sube la cadera hasta quedar en línea recta.|Sostén respirando.|Gírate a la mitad.'],
deskPlank:['Put your hands on the edge of a sturdy desk that will not slide.|Step your feet back.|Make a straight line from head to heels.|Tighten your stomach and bottom.|Hold and breathe, then step in.','Apoya las manos en el borde de un escritorio firme que no se deslice.|Da pasos atrás.|Línea recta de la cabeza a los talones.|Aprieta abdomen y glúteo.|Sostén respirando y vuelve.'],
deskPush:['Put your hands on the edge of a sturdy desk, shoulder-wide.|Step back into a straight line.|Bend your elbows to lower your chest to the edge.|Push up until your arms are straight.|Keep your stomach tight.','Apoya las manos en el borde de un escritorio firme, al ancho de los hombros.|Da pasos atrás en línea recta.|Dobla los codos y baja el pecho hacia el borde.|Empuja hasta estirar.|Abdomen firme.'],
doubleKnee:['Lie on your back, knees bent, feet flat.|Tighten your stomach and press your back down.|Bring both knees over your hips.|Lower one foot, then the other.|Repeat without arching.','Acuéstate boca arriba, rodillas dobladas, pies apoyados.|Aprieta el abdomen y pega la espalda.|Sube las dos rodillas sobre las caderas.|Baja un pie y luego el otro.|Repite sin arquear.'],
longBug:['Lie on your back, arms up, knees over hips.|Press your lower back down.|Reach one arm back as the opposite leg straightens low.|Return to the start.|Alternate sides.','Acuéstate boca arriba, brazos arriba, rodillas sobre las caderas.|Presiona la espalda baja.|Lleva un brazo atrás mientras la pierna contraria se estira abajo.|Regresa al inicio.|Alterna.'],
bridgeHold:['Lie on your back, knees bent, feet flat and hip-wide.|Arms by your sides.|Squeeze your bottom and lift your hips into a bridge.|Hold, keeping your hips level and breathing.|Lower slowly to finish.','Acuéstate boca arriba, rodillas dobladas, pies apoyados al ancho de las caderas.|Brazos a los lados.|Aprieta el glúteo y sube la cadera en puente.|Sostén con la cadera pareja, respirando.|Baja despacio para terminar.'],
oneBridge:['Lie on your back, one foot flat, the other leg straight.|Arms by your sides.|Press through the flat foot and lift your hips.|Lower slowly, keeping hips level.|Swap legs halfway.','Acuéstate boca arriba, un pie apoyado y la otra pierna estirada.|Brazos a los lados.|Empuja con el pie apoyado y sube la cadera.|Baja despacio con la cadera pareja.|Cambia de pierna a la mitad.'],
slowSit:['Sit near the front of a firm chair, arms crossed on your chest.|Lean your chest forward.|Stand up without using your hands.|Take three slow seconds to sit back down.|Touch lightly and go again.','Siéntate cerca del borde de una silla firme, brazos cruzados.|Inclina el pecho al frente.|Levántate sin usar las manos.|Tarda tres segundos en sentarte.|Toca suave y repite.'],
squatHold:['Hold a desk or the wall, feet hip-wide.|Sit your hips back only a little.|Keep your heels down and chest up.|Hold still and breathe.|Stand up slowly.','Agárrate de un escritorio o la pared, pies al ancho de las caderas.|Lleva la cadera atrás solo un poco.|Talones apoyados y pecho arriba.|Quédate quieto respirando.|Sube despacio.'],
superFwd:['Lie face down with your arms stretched ahead.|Keep your eyes on the floor.|Gently squeeze your bottom.|Lift your chest and arms a few centimetres.|Lower slowly.','Acuéstate boca abajo con los brazos estirados al frente.|Mirada al piso.|Aprieta suave el glúteo.|Levanta pecho y brazos unos centímetros.|Baja despacio.']
};

Object.keys(STEPS).forEach(id=>{E[id].steps=STEPS[id][0].split('|');E[id].stepsEs=STEPS[id][1].split('|');});

const KNEE=P('sitStand slowSit miniSquat squatHold wallSit stepBack kneeLift kneeExt hamCurl heelSlide kneeHug');
const ANKLE=P('calfRaise toeRaise balance sway stepReach stepBack kickBack sideLeg hamCurl slowMarch heelDig kneeLift ankle toeSeat calfStretch');
const COOL=Object.values(COOLSLOT).flat();
Object.entries(SORE_IDS).forEach(([k,v])=>{if(k==='k')KNEE.push(...v);if(k==='a')ANKLE.push(...v);});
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
  return {level, knee:KNEE.includes(id), ankle:ANKLE.includes(id), sore:(E[id].sore||''), subs:cand.slice(0,30)};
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
if(typeof module!=='undefined') module.exports={E,figure,prims,program,PHASES,HARD,meta,adjust,POOL,posture,WARMPOOL,COOLSLOT};

