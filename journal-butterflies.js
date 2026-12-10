(() => {
    const journal = document.querySelector('#weekly-reflections');
    const restingPlace = journal?.querySelector('.journal-tailpiece');
    if (!restingPlace) return;

    const motion = matchMedia('(prefers-reduced-motion: no-preference)');
    const mouse = matchMedia('(hover: hover) and (pointer: fine)');
    const swarm = document.createElement('div');
    swarm.className = 'journal-butterfly-swarm';
    swarm.setAttribute('aria-hidden', 'true');
    swarm.hidden = true;
    document.body.append(swarm);

    const butterflies = [...restingPlace.children].map((source, index) => {
        const element = source.cloneNode(true);
        swarm.append(element);
        return { source, element, index, x: 0, y: 0, vx: 0, vy: 0 };
    });
    let activeEntry = null;
    let returning = false;
    let pointer = { x: 0, y: 0 };
    let frame = 0;
    let previousTime = 0;

    const enabled = () => motion.matches && mouse.matches && !document.hidden;
    const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value));

    function rest() {
        cancelAnimationFrame(frame);
        frame = 0;
        previousTime = 0;
        swarm.hidden = true;
        restingPlace.classList.remove('has-flight');
        butterflies.forEach(butterfly => {
            butterfly.vx = butterfly.vy = 0;
            butterfly.element.dataset.flying = 'false';
        });
    }

    function destination(butterfly) {
        const width = butterfly.element.offsetWidth;
        const height = butterfly.element.offsetHeight;
        if (returning) {
            const origin = butterfly.source.getBoundingClientRect();
            return {
                x: clamp(origin.x, 8, innerWidth - width - 8),
                y: clamp(origin.y, 16, innerHeight - height - 8)
            };
        }
        // Leave a clear area around the cursor for reading and selecting text.
        const offset = butterfly.index === 0 ? { x: 54, y: -70 } : { x: -94, y: 36 };
        return {
            x: clamp(pointer.x + offset.x, 8, innerWidth - width - 8),
            y: clamp(pointer.y + offset.y, 16, innerHeight - height - 8)
        };
    }

    function tick(time) {
        frame = 0;
        if (!enabled()) {
            rest();
            return;
        }
        const elapsed = previousTime ? Math.min((time - previousTime) / 1000, 0.032) : 0.016;
        previousTime = time;
        let moving = false;
        butterflies.forEach(butterfly => {
            const target = destination(butterfly);
            // A damped spring keeps its velocity when the pointer changes direction.
            const step = elapsed / 2;
            for (let iteration = 0; iteration < 2; iteration++) {
                butterfly.vx += ((target.x - butterfly.x) * 100 - butterfly.vx * 10) * step;
                butterfly.vy += ((target.y - butterfly.y) * 100 - butterfly.vy * 10) * step;
                butterfly.x += butterfly.vx * step;
                butterfly.y += butterfly.vy * step;
            }
            const flying = Math.hypot(target.x - butterfly.x, target.y - butterfly.y) > 0.8
                || Math.hypot(butterfly.vx, butterfly.vy) > 4;
            const tilt = clamp(butterfly.vx * 0.04, -16, 16);
            butterfly.element.style.transform = `translate3d(${butterfly.x}px, ${butterfly.y}px, 0) rotate(${tilt}deg)`;
            butterfly.element.dataset.flying = String(flying);
            moving ||= flying;
        });
        if (moving) frame = requestAnimationFrame(tick);
        else {
            previousTime = 0;
            if (returning) rest();
        }
    }

    function wake() {
        if (!frame) {
            previousTime = 0;
            frame = requestAnimationFrame(tick);
        }
    }

    function follow(entry, x, y) {
        if (!enabled() || !entry?.open) return;
        activeEntry = entry;
        returning = false;
        pointer = { x, y };
        if (swarm.hidden) {
            swarm.hidden = false;
            butterflies.forEach(butterfly => {
                const origin = butterfly.source.getBoundingClientRect();
                butterfly.x = clamp(origin.x, 8, innerWidth - 80);
                butterfly.y = clamp(origin.y, 16, innerHeight - 80);
                butterfly.vx = butterfly.vy = 0;
                butterfly.element.style.transform = `translate3d(${butterfly.x}px, ${butterfly.y}px, 0)`;
            });
            restingPlace.classList.add('has-flight');
        }
        wake();
    }

    function returnHome() {
        activeEntry = null;
        if (swarm.hidden) return;
        returning = true;
        wake();
    }

    journal.addEventListener('click', event => {
        const summary = event.target.closest('.workshop-note > summary');
        if (!summary) return;
        if (event.detail === 0) {
            activeEntry = null;
            rest();
            return;
        }
        const entry = summary.parentElement;
        // The native details control has completed its toggle by the next frame.
        requestAnimationFrame(() => {
            if (entry.open) follow(entry, event.clientX, event.clientY);
            else if (entry === activeEntry) returnHome();
        });
    });
    journal.addEventListener('pointermove', event => {
        if (event.pointerType !== 'mouse') return;
        const entry = event.target.closest('.workshop-note[open]');
        if (entry) follow(entry, event.clientX, event.clientY);
        else if (activeEntry) returnHome();
    });
    journal.addEventListener('pointerleave', returnHome);
    journal.addEventListener('toggle', event => {
        if (event.target === activeEntry && !event.target.open) returnHome();
    }, true);
    journal.addEventListener('keydown', () => {
        activeEntry = null;
        rest();
    });
    addEventListener('scroll', () => {
        if (!activeEntry) return;
        const bounds = activeEntry.getBoundingClientRect();
        if (pointer.y < bounds.top || pointer.y > bounds.bottom) returnHome();
    }, { passive: true });
    addEventListener('resize', () => {
        activeEntry = null;
        rest();
    });
    document.addEventListener('visibilitychange', () => {
        activeEntry = null;
        rest();
    });
    motion.addEventListener('change', rest);
    mouse.addEventListener('change', rest);
})();
