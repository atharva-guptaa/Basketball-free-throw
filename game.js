// All positions use the canvas coordinate system, with positive y pointing down.
const byId = id => document.getElementById(id);
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const gravity = 950, radius = 20, total = 10;
const anchor = {x:225, y:355};
let ball, attempts, score, streak, state, made, bank, delay, drag;
let flight, angle, power, level, clock, showGuide = true, best = 0;
const hoop = {x:700, y:240};
const clamp = (n, low, high) => Math.max(low, Math.min(high,n));
try { best = Number(localStorage.getItem('freeThrowBest')) || 0; } catch {}

function image(name) {
  const img = new Image();
  img.src = 'images/' + name + '.svg';
  return img;
}
const ballImage = image('ball'), netImage = image('net'), board = image('board');

function moveHoop() {
  hoop.x = level === 3 ? 675 + 62 * Math.sin(1.35 * clock) : 700;
  hoop.y = level === 1 ? 240 : 240 + 44 * Math.sin(clock * (level === 2 ? 1.3 : 1.8));
}

function display() {
  byId('score').textContent = score;
  byId('shot').textContent = Math.min(total, attempts + (state === 'ready' ? 1 : 0)) + ' / ' + total;
  byId('streak').textContent = streak;
  byId('best').textContent = best;
  byId('level').textContent = level;
  byId('degrees').textContent = Math.round(angle) + '°';
  byId('percent').textContent = Math.round(power) + '%';
  byId('shoot').disabled = state !== 'ready' || power < 10;
}

// Pull in the direction opposite the initial velocity.
function aim(p, a) {
  power = clamp(p, 0, 100);
  angle = clamp(a, 35, 63);
  const radians = angle * Math.PI / 180;
  const dx = Math.cos(radians), dy = Math.sin(radians);
  ball = {x:anchor.x - 1.55 * power * dx, y:anchor.y + 1.55 * power * dy,
          vx:power * 10 * dx, vy:-power * 10 * dy, spin:0};
  display();
}

function ready() {
  state = 'ready';
  level = attempts < 3 ? 1 : attempts < 6 ? 2 : 3;
  moveHoop();
  made = bank = false;
  byId('feedback').textContent = '';
  aim(0,58);
}

function restart() {
  attempts = score = streak = clock = 0;
  drag = null;
  byId('finish').hidden = true;
  ready();
}

function shoot() {
  if (state !== 'ready' || power < 10) return;
  drag = null;
  state = 'flying';
  flight = 0;
  attempts++;
  display();
}

function settle() {
  state = 'waiting';
  delay = .78;
  if (!made) {
    streak = 0;
    byId('feedback').textContent = ball.x < hoop.x - 50 ? 'Short!' : 'Miss!';
  }
  display();
}

function awardPoint() {
  made = true;
  score++;
  streak++;
  best = Math.max(best, score);
  try { localStorage.setItem('freeThrowBest', best); } catch {}
  byId('feedback').textContent = bank ? 'Bank shot! +1' : 'Basket! +1';
  display();
}

// Push the ball out of the rim and reflect its inward velocity.
function bounce(x, y, distance, elasticity) {
  const dx = ball.x - x, dy = ball.y - y;
  const length = Math.hypot(dx, dy);
  if (!length || length >= distance) return false;
  const nx = dx / length, ny = dy / length;
  const inward = ball.vx * nx + ball.vy * ny;
  ball.x = x + nx * distance;
  ball.y = y + ny * distance;
  if (inward >= 0) return false;
  ball.vx -= (1 + elasticity) * inward * nx;
  ball.vy -= (1 + elasticity) * inward * ny;
  return true;
}

function update(dt) {
  if (state === 'over') return;
  const oldRim = hoop.y;
  clock += dt;
  moveHoop();
  if (state === 'waiting') {
    delay -= dt;
    if (delay > 0) return;
    if (attempts < total) return ready();
    state = 'over';
    byId('feedback').textContent = '';
    byId('result').textContent = score + ' / 10 made · ' + score * 10 + '% accuracy';
    byId('finish').hidden = false;
    return;
  }
  if (state !== 'flying') return;
  const oldY = ball.y;
  flight += dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt + gravity * dt * dt / 2;
  ball.vy += gravity * dt;
  ball.spin += ball.vx * dt / 55;

  if (!made) {
    // Nearest point on the backboard and the two edges of the hoop.
    const {x,y} = hoop;
    const bx = clamp(ball.x, x+54, x+72);
    const by = clamp(ball.y, y-123, y+21);
    if (bounce(bx, by, radius, .62)) bank = true;
    bounce(x-46, y, radius+4, .56);
    bounce(x+46, y, radius+4, .56);
    if (oldY < oldRim && ball.y >= y && ball.vy > 0 && Math.abs(ball.x-x) <= 22) {
      awardPoint();
      ball.vx *= .08;
    }
  }
  if (made && ball.y < hoop.y + 82) ball.x = clamp(ball.x,hoop.x-17,hoop.x+17);
  if (flight > 4 || ball.y >= 496 || ball.x > 925 || ball.x < -25) settle();
}

function draw() {
  ctx.clearRect(0, 0, 900, 540);
  ctx.fillStyle = '#26143366';
  ctx.beginPath();
  ctx.ellipse(ball.x, 495, 30, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  const {x:cx,y:cy} = hoop;
  ctx.fillStyle = '#211933';
  ctx.fillRect(cx+94,cy-5,20,460-cy);
  ctx.fillStyle = '#362549';
  ctx.fillRect(cx+81,353,46,105);
  ctx.fillStyle = '#fa854c';
  for (const y of [374,384]) ctx.fillRect(cx+86,y,36,4);
  if (board.naturalWidth) ctx.drawImage(board,cx+44,cy-123,68,144);
  if (state === 'ready') {
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#fff6d7';
    ctx.beginPath();
    ctx.arc(anchor.x,anchor.y,28,0,Math.PI*2);
    ctx.stroke();
    if (power > 0) {
      ctx.beginPath();
      ctx.moveTo(anchor.x,anchor.y);
      ctx.lineTo(ball.x,ball.y);
      ctx.stroke();
    } else {
      ctx.font = 'bold 19px Arial';
      ctx.fillStyle = '#fff7db';
      ctx.fillText('↙ Pull back', anchor.x-118,anchor.y+57);
    }
  }
  if (state === 'ready' && showGuide && power >= 10) {
    const {vx, vy} = ball;
    ctx.fillStyle = '#fff9dd';
    ctx.strokeStyle = '#51224588';
    for (let t = .05; t < 2; t += .05) {
      const x = ball.x + vx * t;
      const y = ball.y + vy * t + gravity * t * t / 2;
      if (x > hoop.x+54 || y > 496) break;
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, 2 * Math.PI);
      ctx.fill();
      ctx.stroke();
    }
  }
  if (ballImage.naturalWidth) {
    ctx.save();
    ctx.translate(ball.x, ball.y);
    ctx.rotate(ball.spin);
    ctx.drawImage(ballImage, -20, -20, 40, 40);
    ctx.restore();
  }
  if (netImage.naturalWidth) ctx.drawImage(netImage, cx-50, cy-4, 100, 76);
}

function point(e) {
  const r = canvas.getBoundingClientRect();
  return {x:(e.clientX-r.left)*900/r.width, y:(e.clientY-r.top)*540/r.height};
}
function hit(e) {
  const p = point(e);
  const reach = e.pointerType === 'touch' ? Math.max(22, 21*900/canvas.clientWidth) : 22;
  return Math.hypot(p.x-ball.x,p.y-ball.y) <= reach;
}
canvas.onpointerdown = e => {
  if (state !== 'ready' || drag || e.button !== 0 || !hit(e)) return;
  const p = point(e);
  drag = {id:e.pointerId, ox:p.x-ball.x, oy:p.y-ball.y};
  canvas.setPointerCapture(e.pointerId);
  canvas.style.cursor = 'grabbing';
};
function pull(e) {
  const p = point(e);
  const dx = anchor.x - p.x + drag.ox, dy = p.y - drag.oy - anchor.y;
  if (dx <= 0 || dy <= 0) return aim(0,58);
  aim(Math.hypot(dx,dy)/1.55, Math.atan2(dy,dx)*180/Math.PI);
}
canvas.onpointermove = e => {
  if (!drag) canvas.style.cursor = state === 'ready' && hit(e) ? 'grab' : 'default';
  else if (drag.id === e.pointerId) pull(e);
};
canvas.onpointerup = e => {
  if (drag?.id !== e.pointerId) return;
  pull(e);
  drag = null;
  canvas.style.cursor = 'default';
  if (power >= 10) shoot();
  else aim(0,58);
};
canvas.onlostpointercapture = canvas.onpointercancel = e => {
  if (drag?.id !== e.pointerId) return;
  drag = null;
  canvas.style.cursor = 'default';
  aim(0,58);
};
byId('guide').onclick = () => {
  showGuide = !showGuide;
  byId('guide').textContent = showGuide ? 'Trajectory on' : 'Trajectory off';
  byId('guide').setAttribute('aria-pressed',String(showGuide));
};
byId('shoot').onclick = shoot;
byId('again').onclick = byId('reset').onclick = restart;
window.addEventListener('keydown', e => {
  if (e.code !== 'Space' && !e.key.startsWith('Arrow')) return;
  e.preventDefault();
  if (drag) return;
  if (e.code === 'Space') {
    if (!e.repeat) state === 'over' ? restart() : shoot();
    return;
  }
  if (state !== 'ready') return;
  if (e.key === 'ArrowLeft') aim(power === 0 ? 50 : power+1,angle);
  if (e.key === 'ArrowRight') aim(power-1,angle);
  if (e.key === 'ArrowUp') aim(power,angle+1);
  if (e.key === 'ArrowDown') aim(power,angle-1);
});

// Small time steps keep fast shots from skipping over the rim.
let previous = performance.now();
function frame(now) {
  let elapsed = Math.min(.05, (now - previous) / 1000);
  previous = now;
  while (elapsed > 0) {
    const step = Math.min(elapsed, 1 / 240);
    update(step);
    elapsed -= step;
  }
  draw();
  requestAnimationFrame(frame);
}
restart();
requestAnimationFrame(frame);
