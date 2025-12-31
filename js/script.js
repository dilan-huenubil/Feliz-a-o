const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

// --- SISTEMA DE SONIDO ---
let audioCtx;

function initAudio() {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AudioContext();
}

function playExplosionSound() {
    if (!audioCtx) return;

    const bufferSize = audioCtx.sampleRate * 2.5; // Aumenté duración del sonido a 2.5s
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1);
    }

    const noise = audioCtx.createBufferSource();
    noise.buffer = buffer;

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 800; // Más grave para más impacto

    const gainNode = audioCtx.createGain();
    gainNode.gain.setValueAtTime(0.5, audioCtx.currentTime);
    // El sonido se apaga más lento (2.5 segundos)
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 2.5);

    noise.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    noise.start();
}

let pixelStep = 4;

function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    // --- CORRECCIÓN DE LEGIBILIDAD ---
    if (canvas.width < 768) {
        // En móvil usamos 4. Si usamos 6 se pierden detalles de las letras.
        // 4 da buena densidad sin ser un bloque sólido.
        pixelStep = 4;
    } else {
        // En PC mantenemos 9 para que se vean los puntos bien separados
        pixelStep = 9;
    }
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();

const btn = document.getElementById("btn");

let particles = [];
let words = ["FELIZ", "AÑO", "2026", "¡ÉXITO!"];
let wordIndex = 0;
let started = false;

class Particle {
    constructor(tx, ty, hue) {
        this.x = canvas.width / 2 + (Math.random() - 0.5) * 20; // Salen más centradas
        this.y = canvas.height + 20;
        this.tx = tx;
        this.ty = ty;

        this.acc = Math.random() * 0.03 + 0.02;

        // Ajuste de tamaño: un poco más grandes en móvil para que se lea mejor
        const baseSize = canvas.width < 768 ? 2.6 : 3;
        this.size = baseSize;

        this.color = `hsl(${hue}, 100%, 60%)`;
        this.done = false;
        this.exploding = false;
        this.opacity = 1;
        this.vx = 0;
        this.vy = 0;

        // --- FÍSICA MÁS LENTA ---
        this.gravity = 0.015; // Gravedad reducida (caen más lento)
        this.friction = 0.96; // Fricción aumentada (se frenan más en el aire)
    }

    update() {
        if (!this.exploding) {
            if (this.done) return;
            this.x += (this.tx - this.x) * this.acc;
            this.y += (this.ty - this.y) * this.acc;
            if (Math.abs(this.tx - this.x) < 0.5 && Math.abs(this.ty - this.y) < 0.5) {
                this.x = this.tx;
                this.y = this.ty;
                this.done = true;
            }
        } else {
            this.vx *= this.friction;
            this.vy *= this.friction;
            this.vy += this.gravity;
            this.x += this.vx;
            this.y += this.vy;

            // --- DESVANECIMIENTO MÁS LENTO ---
            // Antes era 0.004. Ahora 0.002 hace que duren el DOBLE.
            this.opacity -= 0.002;
            this.size *= 0.995; // Se achican más lento
        }
    }

    draw() {
        if (this.opacity <= 0) return;
        ctx.save();
        ctx.globalAlpha = this.opacity;
        ctx.beginPath();
        ctx.fillStyle = this.color;

        if (this.exploding) {
            ctx.shadowBlur = canvas.width < 768 ? 5 : 10;
            ctx.shadowColor = this.color;
        }

        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

function createWord(word) {
    particles = [];
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    let fontSize = Math.min(canvas.width / 4, 250);

    if (canvas.width < 500 && word.length > 5) {
        fontSize = canvas.width / 6;
    }

    ctx.font = `900 ${fontSize}px "Arial Black", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "white";
    ctx.fillText(word, canvas.width / 2, canvas.height / 2);

    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const wordHue = Math.random() * 360;

    for (let y = 0; y < canvas.height; y += pixelStep) {
        for (let x = 0; x < canvas.width; x += pixelStep) {
            if (data[(y * canvas.width + x) * 4 + 3] > 128) {
                particles.push(new Particle(x, y, wordHue));
            }
        }
    }

    // --- TIEMPOS AJUSTADOS ---
    setTimeout(() => {
        playExplosionSound();

        particles.forEach(p => {
            p.exploding = true;
            const angle = Math.random() * Math.PI * 2;
            const speedBase = canvas.width < 768 ? 3 : 5;
            const speed = Math.random() * speedBase + 2;
            p.vx = Math.cos(angle) * speed;
            p.vy = Math.sin(angle) * speed;
        });

        // Esperamos 5 segundos (antes 4) para dar tiempo al desvanecimiento lento
        setTimeout(() => {
            wordIndex = (wordIndex + 1) % words.length;
            if (started) createWord(words[wordIndex]);
        }, 5000);

    }, 4000); // 4 Segundos de lectura estática
}

function animate() {
    if (!started) return;
    ctx.fillStyle = "rgba(0,0,0,0.15)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (let i = 0; i < particles.length; i++) {
        particles[i].update();
        particles[i].draw();
    }
    requestAnimationFrame(animate);
}

btn.onclick = () => {
    initAudio();
    btn.style.display = "none";
    started = true;
    createWord(words[wordIndex]);
    animate();
};