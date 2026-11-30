const $ = id => document.getElementById(id);
const number = new Intl.NumberFormat('en');
const card = $('card');

const KIND_NAMES = {
    type: 'warm up',
    hash: 'sha-256',
    multiply: 'big multiplication',
    count: 'letter count',
    flash: 'flash code',
    work: 'proof of work',
};

let session = null;
let token = null;
let deadline = null;

console.log('%cA human opening the console. That is allowed.', 'font: 700 14px monospace');
console.log('Everything this page does, a robot can do without it. Look at the network tab.');

$('start').addEventListener('click', start);
$('again').addEventListener('click', start);

$('answer').addEventListener('submit', event => {
    event.preventDefault();
    submit($('input').value);
});

$('sign').addEventListener('submit', async event => {
    event.preventDefault();
    const result = await post('/api/sign', {
        token,
        name: $('name').value,
        builtWith: $('built').value,
        message: $('message').value,
    });
    if (!result.ok) {
        $('time').textContent = result.reason;
        return;
    }
    $('sign').hidden = true;
    $('time').textContent = `Signed. Rank ${result.rank} on the fastest list.`;
    loadWall();
});

async function start() {
    const challenge = await post('/api/start', {});
    if (!challenge.ok) {
        fail(challenge.reason);
        return;
    }
    show(challenge);
}

async function submit(answer) {
    clearTimeout(deadline);
    const result = await post('/api/answer', { session, answer });
    if (!result.ok) {
        fail(explain(result));
        loadWall();
        return;
    }
    if (result.passed) {
        token = result.token;
        card.dataset.state = 'passed';
        $('sign').hidden = false;
        $('time').textContent = `Through all six checks in ${seconds(result.totalMs)}.`;
        return;
    }
    show(result);
}

function show(challenge) {
    session = challenge.session;
    card.dataset.state = 'challenge';
    $('stage').textContent = `check ${challenge.stage} of ${challenge.of}`;
    $('kind').textContent = KIND_NAMES[challenge.kind] ?? challenge.kind;
    $('prompt').textContent = challenge.prompt;
    $('input').value = '';

    const flash = challenge.kind === 'flash';
    $('flash').hidden = !flash;
    $('data').classList.toggle('big', challenge.kind === 'type');
    $('data').textContent = flash ? '' : Array.isArray(challenge.data) ? challenge.data.join('  *  ') : challenge.data;
    if (flash) {
        flashCode(challenge.data);
    }

    const fill = $('fill');
    fill.style.transition = 'none';
    fill.style.transform = 'scaleX(1)';
    requestAnimationFrame(() => requestAnimationFrame(() => {
        fill.style.transition = `transform ${challenge.limitMs}ms linear`;
        fill.style.transform = 'scaleX(0)';
    }));
    deadline = setTimeout(() => submit($('input').value), challenge.limitMs + 150);
    $('input').focus();
}

function flashCode(code) {
    const canvas = $('flash');
    const context = canvas.getContext('2d');
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.font = '700 56px "IBM Plex Mono", monospace';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = '#121212';
    setTimeout(() => {
        context.fillText(code, canvas.width / 2, canvas.height / 2);
        setTimeout(() => context.clearRect(0, 0, canvas.width, canvas.height), 60);
    }, 400);
}

function fail(reason) {
    clearTimeout(deadline);
    card.dataset.state = 'failed';
    $('why').textContent = reason;
}

function explain({ reason, stage, tookMs, limitMs }) {
    if (reason === 'too slow') {
        return `Check ${stage} took you ${seconds(tookMs)}. The limit is ${seconds(limitMs)}. That is a human reaction time.`;
    }
    if (reason === 'wrong answer') {
        return `Wrong answer on check ${stage}. A robot would not have made that mistake.`;
    }
    return reason;
}

async function loadWall() {
    const wall = await fetch('/api/wall').then(response => response.json());
    if (!wall.stats) {
        $('wall-empty').textContent = wall.reason;
        return;
    }
    $('rejected').textContent = number.format(wall.stats.rejected);
    $('admitted').textContent = number.format(wall.stats.admitted);

    $('fastest').replaceChildren(...wall.fastest.map(entry => {
        const item = document.createElement('li');
        const name = document.createElement('span');
        name.textContent = entry.name;
        if (entry.builtWith) {
            const built = document.createElement('small');
            built.textContent = entry.builtWith;
            name.append(built);
        }
        const time = document.createElement('span');
        time.className = 'ms';
        time.textContent = seconds(entry.ms);
        item.append(name, time);
        return item;
    }));
    $('fastest-empty').hidden = wall.fastest.length > 0;

    $('wall').replaceChildren(...wall.recent.map(entry => {
        const item = document.createElement('li');
        const who = document.createElement('p');
        who.className = 'who';
        who.textContent = entry.name;
        const meta = document.createElement('p');
        meta.className = 'meta';
        meta.textContent = [entry.builtWith, seconds(entry.ms), new Date(entry.at).toLocaleDateString()]
            .filter(Boolean)
            .join(' | ');
        item.append(who, meta);
        if (entry.message) {
            const says = document.createElement('p');
            says.className = 'says';
            says.textContent = entry.message;
            item.append(says);
        }
        return item;
    }));
    $('wall-empty').hidden = wall.recent.length > 0;
}

async function post(path, body) {
    const response = await fetch(path, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
    });
    return response.json();
}

function seconds(ms) {
    return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(2)} s`;
}

loadWall();
setInterval(loadWall, 15_000);
