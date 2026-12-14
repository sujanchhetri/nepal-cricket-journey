/**
 * Timeline behaviour: kind filters, scroll reveals, the ball that rolls down
 * the pitch as you scroll, and deep links (#m-<id>) that flash their card.
 */
import { burst } from './confetti.js';
import { reducedMotion } from './motion.js';
export function startFilters() {
    const chips = Array.from(document.querySelectorAll('.chip'));
    const moments = Array.from(document.querySelectorAll('.moment'));
    const years = Array.from(document.querySelectorAll('.year'));
    const apply = (kind) => {
        chips.forEach((c) => {
            const on = c.dataset.kind === kind;
            c.classList.toggle('on', on);
            c.setAttribute('aria-pressed', String(on));
        });
        moments.forEach((m) => m.classList.toggle('hidden', kind !== 'all' && m.dataset.kind !== kind));
        // Hide a year heading when none of its moments are showing.
        years.forEach((y) => {
            y.hidden = !y.querySelector('.moment:not(.hidden)');
        });
        // Keep left/right alternating among the visible cards.
        let i = 0;
        for (const m of moments) {
            if (m.classList.contains('hidden'))
                continue;
            m.classList.toggle('r', i % 2 === 1);
            i++;
        }
        window.dispatchEvent(new Event('scroll'));
    };
    chips.forEach((c) => c.addEventListener('click', () => {
        apply(c.dataset.kind ?? 'all');
        if (c.dataset.kind !== 'all')
            burst(c, ['#dc143c', '#ffffff', '#4ea1ff']);
    }));
}
export function startReveal(selector) {
    const els = document.querySelectorAll(selector);
    if (reducedMotion() || !('IntersectionObserver' in window)) {
        els.forEach((e) => e.classList.add('in'));
        return;
    }
    const io = new IntersectionObserver((entries) => {
        for (const e of entries) {
            if (e.isIntersecting) {
                e.target.classList.add('in');
                io.unobserve(e.target);
            }
        }
    }, { rootMargin: '0px 0px -10% 0px' });
    els.forEach((e) => io.observe(e));
}
/** The red ball travels down the pitch in step with your scroll through the timeline. */
export function startRoller() {
    const wrap = document.querySelector('.tl-wrap');
    const ball = document.querySelector('.roller');
    if (!wrap || !ball)
        return;
    let ticking = false;
    const update = () => {
        ticking = false;
        const r = wrap.getBoundingClientRect();
        const travel = Math.max(1, r.height - 30);
        const progress = Math.min(1, Math.max(0, (innerHeight * 0.5 - r.top) / r.height));
        ball.style.top = `${progress * travel}px`;
        if (!reducedMotion())
            ball.style.transform = `rotate(${progress * 2400}deg)`;
    };
    window.addEventListener('scroll', () => {
        if (!ticking) {
            ticking = true;
            requestAnimationFrame(update);
        }
    }, { passive: true });
    window.addEventListener('resize', update);
    update();
}
/** #m-<id> in the URL scrolls to that card and makes it flash. */
export function startDeepLinks() {
    const go = () => {
        const id = decodeURIComponent(location.hash.slice(1));
        if (!id.startsWith('m-'))
            return;
        const el = document.getElementById(id);
        if (!el)
            return;
        if (el.classList.contains('hidden'))
            document.querySelector('.chip[data-kind=all]')?.click();
        el.classList.add('in');
        el.classList.remove('flash');
        void el.offsetWidth;
        el.classList.add('flash');
    };
    window.addEventListener('hashchange', go);
    go();
}
/** Count the scoreboard numbers up once. */
export function startCounters() {
    if (reducedMotion())
        return;
    for (const el of document.querySelectorAll('[data-count]')) {
        const target = Number(el.textContent);
        if (!Number.isFinite(target))
            continue;
        const start = performance.now() + 400;
        const step = (now) => {
            const t = Math.min(1, Math.max(0, (now - start) / 1500));
            el.textContent = String(Math.round(target * (1 - Math.pow(1 - t, 4))));
            if (t < 1)
                requestAnimationFrame(step);
        };
        el.textContent = '0';
        requestAnimationFrame(step);
    }
}
