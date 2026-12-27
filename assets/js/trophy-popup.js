// Shows the project trophies in a popup while the GitHub card is hovered or focused.
// Touch screens and older browsers keep the plain link.
document.addEventListener('DOMContentLoaded', () => {
    const card = document.getElementById('github-card');
    if (!card || !window.TROPHIES || !HTMLElement.prototype.showPopover || !matchMedia('(hover: hover)').matches) return;

    const OPEN_DELAY = 150, CLOSE_DELAY = 250, GAP = 12, EDGE = 12;
    const IDLE_CAPTION = 'My public projects on GitHub';
    let popup, list, caption, timer, dismissed = false;

    const isOpen = () => Boolean(popup && popup.matches(':popover-open'));

    function build() {
        const style = document.createElement('style');
        style.textContent = window.TROPHY_CSS;
        document.head.append(style);

        popup = document.createElement('div');
        popup.className = 'trophy-popup';
        popup.popover = 'manual';
        popup.setAttribute('role', 'group');
        popup.setAttribute('aria-label', 'GitHub projects');
        list = document.createElement('div');
        list.className = 'trophy-list';
        caption = document.createElement('p');
        caption.className = 'trophy-caption';
        caption.textContent = IDLE_CAPTION;
        list.append(...window.TROPHIES.map(makeTrophy));
        popup.append(list, caption);
        card.after(popup); // next to the card, so Tab goes from the card into the popup

        popup.addEventListener('pointerenter', () => clearTimeout(timer));
        popup.addEventListener('pointerleave', closeSoon);
        popup.addEventListener('focusout', closeSoon);
    }

    function makeTrophy({ id, name, url, what, rolling, art }) {
        const link = document.createElement('a');
        link.className = 'trophy';
        link.dataset.trophy = id;
        link.href = url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.setAttribute('aria-label', `${name}: ${what}`);
        link.innerHTML = `<span class="trophy-art">${art}</span><span class="trophy-name">${name}</span>`;

        const start = () => { link.classList.add('playing'); select(link, what); };
        const stop = () => {
            if (rolling) link.classList.remove('playing');
            if (link.classList.contains('is-current')) select(null, IDLE_CAPTION);
        };
        // Let a movement reach the end of its loop instead of snapping back.
        link.addEventListener('animationiteration', () => {
            if (!rolling && !link.classList.contains('is-current')) link.classList.remove('playing');
        });
        link.addEventListener('pointerenter', start);
        link.addEventListener('pointerleave', stop);
        link.addEventListener('focus', () => { if (link.matches(':focus-visible')) start(); });
        link.addEventListener('blur', stop);
        return link;
    }

    function select(link, text) {
        for (const other of list.children) other.classList.toggle('is-current', other === link);
        list.classList.toggle('is-active', Boolean(link));
        caption.textContent = text;
    }

    // Above the card and lined up with it, or below if it only fits there. Returns false when
    // neither fits, because covering the card would block its link.
    function place() {
        const at = card.getBoundingClientRect(), { offsetWidth: width, offsetHeight: height } = popup;
        const { clientWidth, clientHeight } = document.documentElement;
        const above = at.top - GAP - height, below = at.bottom + GAP;
        const top = above >= EDGE ? above : below;
        if (top + height > clientHeight - EDGE) return false;
        popup.style.left = `${Math.max(EDGE, Math.min(at.left, clientWidth - width - EDGE))}px`;
        popup.style.top = `${top}px`;
        return true;
    }

    function open() {
        clearTimeout(timer);
        if (isOpen()) return;
        if (!popup) build();
        popup.showPopover();
        if (!place()) { popup.hidePopover(); return; }
        card.setAttribute('aria-expanded', 'true');
    }

    function close() {
        clearTimeout(timer);
        if (!isOpen()) return;
        popup.hidePopover();
        for (const link of list.children) link.classList.remove('playing');
        select(null, IDLE_CAPTION);
        card.setAttribute('aria-expanded', 'false');
    }

    function closeSoon() {
        clearTimeout(timer);
        timer = setTimeout(() => {
            const inUse = [card, popup].some(part => part && (part.matches(':hover, :focus-visible') || part.querySelector(':focus-visible')));
            if (!inUse) close();
        }, CLOSE_DELAY);
    }

    card.setAttribute('aria-expanded', 'false');
    card.addEventListener('pointerenter', event => {
        if (event.pointerType === 'touch') return;
        clearTimeout(timer);
        timer = setTimeout(open, OPEN_DELAY);
    });
    card.addEventListener('pointerleave', closeSoon);
    card.addEventListener('focus', () => { if (!dismissed && card.matches(':focus-visible')) open(); });
    card.addEventListener('blur', closeSoon);

    document.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || !isOpen()) return;
        dismissed = true; // moving focus back to the card must not reopen the popup
        if (popup.contains(document.activeElement)) card.focus();
        dismissed = false;
        close();
    });
    window.addEventListener('resize', () => { if (isOpen() && !place()) close(); });
    window.addEventListener('scroll', () => { if (isOpen() && !place()) close(); }, { capture: true, passive: true });
});
