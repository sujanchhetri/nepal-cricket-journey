/** Ink-splash and confetti bursts on a full-screen overlay canvas. */
import { fitCanvas, rand, reducedMotion } from './motion.js';
let canvas = null;
let ctx = null;
let bits = [];
let running = false;
function ensure() {
    if (canvas)
        return;
    canvas = document.createElement('canvas');
    canvas.className = 'burst-layer';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);
    ctx = fitCanvas(canvas);
    new ResizeObserver(() => (ctx = canvas ? fitCanvas(canvas) : null)).observe(canvas);
}
/** Burst in the given colours from an element; `big` rains across the screen. */
export function burst(from, colors, big = false) {
    if (reducedMotion())
        return;
    ensure();
    const r = from.getBoundingClientRect();
    const n = big ? 200 : 28;
    for (let i = 0; i < n; i++) {
        const a = rand(0, Math.PI * 2);
        const sp = big ? rand(2, 10) : rand(1.5, 6);
        bits.push({
            x: big ? rand(0, innerWidth) : r.left + 14,
            y: big ? rand(-80, innerHeight * 0.2) : r.top + r.height / 2,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp - (big ? 1 : 2.2),
            life: 1,
            size: rand(3, big ? 10 : 7),
            spin: rand(-0.3, 0.3),
            angle: rand(0, Math.PI),
            color: colors[Math.floor(Math.random() * colors.length)],
            shape: Math.floor(Math.random() * 3),
        });
    }
    if (!running) {
        running = true;
        requestAnimationFrame(tick);
    }
}
function tick() {
    if (!ctx || !canvas)
        return;
    ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
    for (const b of bits) {
        b.vy += 0.16;
        b.vx *= 0.985;
        b.x += b.vx;
        b.y += b.vy;
        b.angle += b.spin;
        b.life -= 0.012;
        ctx.save();
        ctx.globalAlpha = Math.max(0, b.life);
        ctx.translate(b.x, b.y);
        ctx.rotate(b.angle);
        ctx.fillStyle = b.color;
        if (b.shape === 0)
            ctx.fillRect(-b.size / 2, -b.size / 4, b.size, b.size / 2);
        else if (b.shape === 1) {
            ctx.beginPath();
            ctx.arc(0, 0, b.size / 2.5, 0, Math.PI * 2);
            ctx.fill();
        }
        else {
            ctx.beginPath();
            ctx.moveTo(0, -b.size / 1.6);
            ctx.lineTo(b.size / 1.8, b.size / 2);
            ctx.lineTo(-b.size / 1.8, b.size / 2);
            ctx.closePath();
            ctx.fill();
        }
        ctx.restore();
    }
    bits = bits.filter((b) => b.life > 0 && b.y < innerHeight + 40);
    if (bits.length)
        requestAnimationFrame(tick);
    else {
        running = false;
        ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
    }
}
