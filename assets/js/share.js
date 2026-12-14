/**
 * A square 1080×1080 card for any milestone, drawn on a canvas in a dialog,
 * ready to download, share (with the image where the browser allows) or link to.
 */
import { burst } from './confetti.js';
const SITE = 'sujanchhetri.github.io/nepal-cricket-journey';
function wrap(c, text, maxWidth) {
    const words = text.split(' ');
    const lines = [];
    let line = '';
    for (const w of words) {
        const test = line ? `${line} ${w}` : w;
        if (c.measureText(test).width > maxWidth && line) {
            lines.push(line);
            line = w;
        }
        else
            line = test;
    }
    if (line)
        lines.push(line);
    return lines;
}
function draw(canvas, m) {
    const c = canvas.getContext('2d');
    if (!c)
        return;
    const S = canvas.width;
    // Night sky to pitch-green ground.
    const g = c.createLinearGradient(0, 0, 0, S);
    g.addColorStop(0, '#020816');
    g.addColorStop(0.6, '#0b1f45');
    g.addColorStop(1, '#0a2a1e');
    c.fillStyle = g;
    c.fillRect(0, 0, S, S);
    // Floodlight beams.
    for (const [x, rot] of [[120, 0.35], [S - 120, -0.35]]) {
        c.save();
        c.translate(x, 0);
        c.rotate(rot);
        const b = c.createLinearGradient(0, 0, 0, S);
        b.addColorStop(0, 'rgba(255,250,230,0.22)');
        b.addColorStop(1, 'rgba(255,250,230,0)');
        c.fillStyle = b;
        c.beginPath();
        c.moveTo(-10, 0);
        c.lineTo(10, 0);
        c.lineTo(260, S * 1.1);
        c.lineTo(-260, S * 1.1);
        c.closePath();
        c.fill();
        c.restore();
    }
    // Flag-colour border.
    c.lineWidth = 18;
    c.strokeStyle = '#dc143c';
    c.strokeRect(9, 9, S - 18, S - 18);
    c.lineWidth = 6;
    c.strokeStyle = '#003893';
    c.strokeRect(24, 24, S - 48, S - 48);
    // Header.
    c.fillStyle = '#9fb0d0';
    c.font = '700 34px Inter, sans-serif';
    c.fillText('NEPAL CRICKET · THE RHINOS’ JOURNEY', 80, 120);
    c.fillStyle = m.color;
    c.font = '700 38px Inter, sans-serif';
    c.fillText(m.date.toUpperCase(), 80, 180);
    // Big stat.
    let size = 300;
    c.font = `600 ${size}px Teko, Impact, sans-serif`;
    while (c.measureText(m.stat).width > S - 160 && size > 120) {
        size -= 10;
        c.font = `600 ${size}px Teko, Impact, sans-serif`;
    }
    c.save();
    c.shadowColor = m.color;
    c.shadowBlur = 40;
    c.fillStyle = m.color;
    c.fillText(m.stat, 80, 180 + size * 0.95);
    c.restore();
    c.fillStyle = '#f5f7fb';
    c.font = '600 40px Inter, sans-serif';
    c.fillText(m.statLabel, 84, 180 + size * 0.95 + 60);
    // Title.
    c.font = '700 58px Inter, sans-serif';
    c.fillStyle = '#ffffff';
    const lines = wrap(c, m.title, S - 160).slice(0, 4);
    let y = S - 140 - (lines.length - 1) * 68;
    for (const l of lines) {
        c.fillText(l, 80, y);
        y += 68;
    }
    // Ball + URL.
    c.beginPath();
    c.arc(S - 120, 140, 46, 0, Math.PI * 2);
    c.fillStyle = '#dc143c';
    c.fill();
    c.strokeStyle = '#fff';
    c.lineWidth = 4;
    c.setLineDash([6, 7]);
    c.beginPath();
    c.ellipse(S - 120, 140, 18, 44, 0, 0, Math.PI * 2);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = '#6f80a6';
    c.font = '500 30px Inter, sans-serif';
    c.fillText(SITE, 80, S - 62);
}
export function startShare() {
    const dlg = document.querySelector('dialog.share');
    const canvas = dlg?.querySelector('canvas');
    const msg = dlg?.querySelector('.dlg-msg');
    if (!dlg || !canvas)
        return;
    let current = null;
    const say = (t) => {
        if (msg)
            msg.textContent = t;
    };
    const link = (m) => `https://${SITE}/#m-${m.id}`;
    document.querySelectorAll('.moment .share').forEach((btn) => {
        btn.addEventListener('click', async () => {
            const li = btn.closest('.moment');
            if (!li)
                return;
            current = {
                id: li.id.replace(/^m-/, ''),
                title: li.dataset.title ?? '',
                stat: li.dataset.stat ?? '',
                statLabel: li.dataset.statLabel ?? '',
                date: li.querySelector('time')?.textContent ?? '',
                kind: li.dataset.kind ?? '',
                color: getComputedStyle(li).getPropertyValue('--c').trim() || '#dc143c',
            };
            await document.fonts?.ready;
            draw(canvas, current);
            say('');
            dlg.showModal();
            burst(btn, [current.color, '#dc143c', '#ffffff']);
        });
    });
    dlg.querySelector('[data-close]')?.addEventListener('click', () => dlg.close());
    dlg.addEventListener('click', (e) => {
        if (e.target === dlg)
            dlg.close();
    });
    const blob = () => new Promise((r) => canvas.toBlob(r, 'image/png'));
    dlg.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', async () => {
        if (!current)
            return;
        try {
            if (b.dataset.act === 'download') {
                const file = await blob();
                if (!file)
                    return;
                const a = document.createElement('a');
                a.href = URL.createObjectURL(file);
                a.download = `nepal-cricket-${current.id}.png`;
                a.click();
                window.setTimeout(() => URL.revokeObjectURL(a.href), 2000);
                say('Image saved.');
            }
            else if (b.dataset.act === 'share') {
                const file = await blob();
                const data = { title: current.title, text: `${current.title} 🇳🇵🏏`, url: link(current) };
                const f = file ? new File([file], `nepal-cricket-${current.id}.png`, { type: 'image/png' }) : null;
                if (f && navigator.canShare?.({ files: [f] }))
                    data.files = [f];
                if (navigator.share) {
                    await navigator.share(data);
                    say('Shared.');
                }
                else {
                    await navigator.clipboard.writeText(link(current));
                    say("Sharing isn't available here, so the link was copied instead.");
                }
            }
            else {
                await navigator.clipboard.writeText(link(current));
                say('Link copied.');
            }
        }
        catch (e) {
            if (e?.name !== 'AbortError')
                say("That didn't work in this browser. Try Download image.");
        }
    }));
}
