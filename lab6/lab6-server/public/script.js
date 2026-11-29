const VARIANT = 7;

function saveSystemInfo() {
    const info = {
        userAgent: navigator.userAgent,
        platform: navigator.platform,
        vendor: navigator.vendor,
        language: navigator.language,
        languages: navigator.languages.join(', '),
        cookieEnabled: navigator.cookieEnabled,
        onLine: navigator.onLine,
        hardwareConcurrency: navigator.hardwareConcurrency,
        deviceMemory: navigator.deviceMemory ?? 'невідомо',
        screen: `${screen.width}x${screen.height}`,
        viewport: `${window.innerWidth}x${window.innerHeight}`,
        colorDepth: screen.colorDepth,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    };
    for (const [key, value] of Object.entries(info)) {
        localStorage.setItem(`sys_${key}`, String(value));
    }
}

function renderStorage() {
    const list = document.getElementById('storageInfo');
    list.innerHTML = '';
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        const li = document.createElement('li');
        const strong = document.createElement('strong');
        strong.textContent = key;
        li.append(strong, `: ${localStorage.getItem(key)}`);
        list.appendChild(li);
    }
}

async function loadReviews() {
    const box = document.getElementById('reviews');
    try {
        const response = await fetch(
            `https://jsonplaceholder.typicode.com/posts/${VARIANT}/comments`
        );
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const comments = await response.json();

        box.innerHTML = '';
        comments.forEach((c) => {
            const item = document.createElement('article');
            item.className = 'review';
            item.innerHTML = '<h4></h4><small></small><p></p>';
            item.querySelector('h4').textContent = c.name;
            item.querySelector('small').textContent = c.email;
            item.querySelector('p').textContent = c.body;
            box.appendChild(item);
        });
    } catch (error) {
        box.textContent = 'Не вдалося завантажити відгуки. Спробуйте пізніше.';
        console.error('Error:', error);
    }
}

function setupModal() {
    const modal = document.getElementById('modal');
    const close = () => {
        modal.hidden = true;
        sessionStorage.setItem('modalClosed', '1');
    };
    document.getElementById('modalClose').addEventListener('click', close);
    modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
    document.getElementById('openForm').addEventListener('click', () => { modal.hidden = false; });

    if (sessionStorage.getItem('modalClosed')) return;
    setTimeout(() => { modal.hidden = false; }, 60000);
}

function setupForm() {
    const form = document.getElementById('contactForm');
    const status = document.getElementById('formStatus');

    const show = (text, type) => {
        status.textContent = text;
        status.className = type ? `form-status form-status--${type}` : 'form-status';
    };

    form.addEventListener('submit', async (event) => {
        event.preventDefault();

        const payload = {
            name: form.elements.name.value,
            email: form.elements.email.value,
            phone: form.elements.phone.value,
            subject: form.elements.subject.value,
            message: form.elements.message.value,
        };

        show('Надсилання…');

        try {
            const response = await fetch('/api/contact', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data = await response.json();

            if (response.ok && data.ok) {
                show(data.message, 'ok');
                form.reset();
            } else {
                show(data.error || 'Сталася помилка. Спробуйте ще раз.', 'error');
            }
        } catch (error) {
            console.error('Error:', error);
            show('Не вдалося зв’язатися із сервером.', 'error');
        }
    });
}

function themeByTime() {
    const hour = new Date().getHours();
    return hour >= 7 && hour < 21 ? 'light' : 'dark';
}

function applyTheme(theme) {
    document.body.classList.toggle('dark', theme === 'dark');
    document.getElementById('themeToggle').textContent =
        theme === 'dark' ? '☀️ Денна тема' : '🌙 Нічна тема';
    localStorage.setItem('theme', theme);
    renderStorage();
}

function setupTheme() {
    applyTheme(sessionStorage.getItem('themeManual') || themeByTime());

    document.getElementById('themeToggle').addEventListener('click', () => {
        const next = document.body.classList.contains('dark') ? 'light' : 'dark';
        sessionStorage.setItem('themeManual', next);
        applyTheme(next);
    });

    setInterval(() => {
        if (!sessionStorage.getItem('themeManual')) applyTheme(themeByTime());
    }, 60000);
}

document.addEventListener('DOMContentLoaded', () => {
    saveSystemInfo();
    setupTheme();
    loadReviews();
    setupModal();
    setupForm();
});
