// 전체 게임 코드 보안 + IIFE 정식 버전! 
(function(){
    // 개발자 도구 열림 감지 (기초)
    let devtoolsOpen = false;
    function detectDevTools() {
        const threshold = 160;
        const start = performance.now();
        // debugger;
        if (performance.now() - start > threshold) {
            if (!devtoolsOpen) {
                alert('부정행위가 감지되었습니다. 게임이 종료됩니다.');
                location.reload();
                devtoolsOpen = true;
            }
        }
        setTimeout(detectDevTools, 1000);
    }
    detectDevTools();

    // ========== 실제 게임 코드 전체 시작 ==========
    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');
    canvas.width = 800;
    canvas.height = 600;

    let gameState = 'menu';
    let score = 0;
    let highScore = localStorage.getItem('highScore') || 0;
    let level = 1;
    let lives = 3;
    let power = 1;
    let gameFrame = 0;
    let bossSpawned = false;
    let nextBossFrame = 1800;

    const keys = {};

    let player;
    let enemies = [];
    let bullets = [];
    let enemyBullets = [];
    let powerUps = [];
    let particles = [];
    let stars = [];
    let boss = null;

    // 사운드 효과 (Web Audio API)
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    function playSound(frequency, duration, type = 'sine') {
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        oscillator.frequency.value = frequency;
        oscillator.type = type;
        gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + duration);
        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + duration);
    }

    class Player {
        constructor() {
            this.width = 40;
            this.height = 40;
            this.x = canvas.width / 2 - this.width / 2;
            this.y = canvas.height - this.height - 20;
            this.speed = 5;
            this.shootCooldown = 0;
            this.maxShootCooldown = 10;
            this.invulnerable = false;
        }
        update() {
            if (keys['ArrowLeft'] && this.x > 0) this.x -= this.speed;
            if (keys['ArrowRight'] && this.x < canvas.width - this.width) this.x += this.speed;
            if (keys['ArrowUp'] && this.y > 0) this.y -= this.speed;
            if (keys['ArrowDown'] && this.y < canvas.height - this.height) this.y += this.speed;
            if (keys[' '] && this.shootCooldown <= 0) {
                this.shoot();
                this.shootCooldown = this.maxShootCooldown;
            }
            if (this.shootCooldown > 0) this.shootCooldown--;
        }
        shoot() {
            playSound(800, 0.1, 'square');
            const centerX = this.x + this.width / 2;
            const centerY = this.y;
            if (power === 1) {
                bullets.push(new Bullet(centerX, centerY, 0, -8, '#0f0'));
            } else if (power === 2) {
                bullets.push(new Bullet(centerX - 10, centerY, 0, -8, '#0f0'));
                bullets.push(new Bullet(centerX + 10, centerY, 0, -8, '#0f0'));
            } else if (power === 3) {
                bullets.push(new Bullet(centerX, centerY, 0, -8, '#0f0'));
                bullets.push(new Bullet(centerX - 15, centerY, -0.5, -8, '#0ff'));
                bullets.push(new Bullet(centerX + 15, centerY, 0.5, -8, '#0ff'));
            } else if (power >= 4) {
                bullets.push(new Bullet(centerX, centerY, 0, -8, '#0f0'));
                bullets.push(new Bullet(centerX - 15, centerY, -0.5, -8, '#0ff'));
                bullets.push(new Bullet(centerX + 15, centerY, 0.5, -8, '#0ff'));
                bullets.push(new Bullet(centerX - 25, centerY, -1, -7, '#ff0'));
                bullets.push(new Bullet(centerX + 25, centerY, 1, -7, '#ff0'));
            }
        }
        draw() {
            ctx.fillStyle = '#0f0';
            ctx.beginPath();
            ctx.moveTo(this.x + this.width / 2, this.y);
            ctx.lineTo(this.x, this.y + this.height);
            ctx.lineTo(this.x + this.width, this.y + this.height);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#ff0';
            ctx.fillRect(this.x + this.width / 2 - 3, this.y + this.height, 6, 8);
        }
        getBounds() {return { x: this.x, y: this.y, width: this.width, height: this.height };}
    }
    class Bullet {
        constructor(x, y, vx, vy, color) {
            this.x = x; this.y = y; this.vx = vx; this.vy = vy;
            this.width = 4; this.height = 10; this.color = color;
        }
        update() { this.x += this.vx; this.y += this.vy; }
        draw() { ctx.fillStyle = this.color; ctx.fillRect(this.x - this.width / 2, this.y, this.width, this.height); }
        isOffScreen() { return this.y < 0 || this.y > canvas.height || this.x < 0 || this.x > canvas.width; }
        getBounds() { return { x: this.x - this.width / 2, y: this.y, width: this.width, height: this.height } }
    }
    class Enemy {
        constructor(x, y, type = 'basic') {
            this.x = x; this.y = y; this.type = type; this.shootCooldown = 0;
            if (type === 'basic') { this.width = 30; this.height = 30; this.speed = 2; this.health = 1; this.score = 10; this.maxShootCooldown = 120; }
            else if (type === 'fast') { this.width = 25; this.height = 25; this.speed = 4; this.health = 1; this.score = 20; this.maxShootCooldown = 80; }
            else if (type === 'tank') { this.width = 40; this.height = 40; this.speed = 1; this.health = 3; this.score = 30; this.maxShootCooldown = 100; }
        }
        update() {
            this.y += this.speed;
            if (this.type === 'fast') this.x += Math.sin(gameFrame * 0.1) * 2;
            if (this.shootCooldown <= 0 && Math.random() < 0.02) { this.shoot(); this.shootCooldown = this.maxShootCooldown; }
            if (this.shootCooldown > 0) this.shootCooldown--;
        }
        shoot() {
            playSound(200, 0.1, 'sawtooth');
            const centerX = this.x + this.width / 2, centerY = this.y + this.height;
            enemyBullets.push(new Bullet(centerX, centerY, 0, 4, '#f00'));
        }
        draw() {
            ctx.fillStyle = (this.type === 'basic') ? '#f00' : (this.type === 'fast' ? '#ff0' : '#f80');
            ctx.beginPath();
            ctx.moveTo(this.x + this.width / 2, this.y + this.height);
            ctx.lineTo(this.x, this.y);
            ctx.lineTo(this.x + this.width, this.y);
            ctx.closePath();
            ctx.fill();
        }
        isOffScreen() { return this.y > canvas.height; }
        getBounds() { return { x: this.x, y: this.y, width: this.width, height: this.height }; }
    }
    class Boss {
        constructor() {
            this.width = 80; this.height = 80; this.x = canvas.width / 2 - this.width / 2; this.y = 50; this.speed = 1; this.direction = 1; this.health = 20 + level * 5; this.maxHealth = this.health; this.shootCooldown = 0; this.maxShootCooldown = 30;
        }
        update() {
            this.x += this.speed * this.direction;
            if (this.x <= 0 || this.x >= canvas.width - this.width) { this.direction *= -1; }
            if (this.shootCooldown <= 0) { this.shoot(); this.shootCooldown = this.maxShootCooldown; }
            if (this.shootCooldown > 0) this.shootCooldown--;
        }
        shoot() {
            playSound(150, 0.15, 'sawtooth');
            const centerX = this.x + this.width / 2, centerY = this.y + this.height;
            for (let i = -2; i <= 2; i++) { const angle = i * 0.3; enemyBullets.push(new Bullet(centerX, centerY, Math.sin(angle) * 2, Math.cos(angle) * 3, '#f00')); }
        }
        draw() {
            const barWidth = this.width, barHeight = 5, healthPercent = this.health / this.maxHealth;
            ctx.fillStyle = '#f00'; ctx.fillRect(this.x, this.y - 15, barWidth, barHeight);
            ctx.fillStyle = '#0f0'; ctx.fillRect(this.x, this.y - 15, barWidth * healthPercent, barHeight);
            ctx.fillStyle = '#f00'; ctx.fillRect(this.x, this.y, this.width, this.height);
            ctx.fillStyle = '#ff0'; ctx.fillRect(this.x + 10, this.y + 10, 20, 20); ctx.fillRect(this.x + this.width - 30, this.y + 10, 20, 20);
        }
        getBounds() { return { x: this.x, y: this.y, width: this.width, height: this.height }; }
    }
    class PowerUp {
        constructor(x, y, type = 'power') { this.x = x; this.y = y; this.type = type; this.width = 20; this.height = 20; this.speed = 2; this.rotation = 0; }
        update() { this.y += this.speed; this.rotation += 0.1; }
        draw() {
            ctx.save(); ctx.translate(this.x + this.width / 2, this.y + this.height / 2); ctx.rotate(this.rotation);
            ctx.fillStyle = (this.type === 'power') ? '#0ff' : '#f0f'; ctx.fillRect(-this.width / 2, -this.height / 2, this.width, this.height);
            ctx.fillStyle = '#fff'; ctx.fillRect(-this.width / 2, -2, this.width, 4); ctx.fillRect(-2, -this.height / 2, 4, this.height);
            ctx.restore();
        }
        isOffScreen() { return this.y > canvas.height; }
        getBounds() { return { x: this.x, y: this.y, width: this.width, height: this.height }; }
    }
    class Particle {
        constructor(x, y, color) { this.x = x; this.y = y; this.vx = (Math.random() - 0.5) * 4; this.vy = (Math.random() - 0.5) * 4; this.life = 30; this.maxLife = 30; this.size = Math.random() * 3 + 2; this.color = color; }
        update() { this.x += this.vx; this.y += this.vy; this.life--; }
        draw() { const alpha = this.life / this.maxLife; ctx.fillStyle = this.color; ctx.globalAlpha = alpha; ctx.fillRect(this.x, this.y, this.size, this.size); ctx.globalAlpha = 1; }
        isDead() { return this.life <= 0; }
    }
    class Star {
        constructor() { this.x = Math.random() * canvas.width; this.y = Math.random() * canvas.height; this.speed = Math.random() * 2 + 1; this.size = Math.random() * 2 + 1; }
        update() { this.y += this.speed; if (this.y > canvas.height) { this.y = 0; this.x = Math.random() * canvas.width; } }
        draw() { ctx.fillStyle = '#fff'; ctx.fillRect(this.x, this.y, this.size, this.size); }
    }
    function checkCollision(rect1, rect2) {
        return rect1.x < rect2.x + rect2.width && rect1.x + rect1.width > rect2.x && rect1.y < rect2.y + rect2.height && rect1.y + rect1.height > rect2.y;
    }
    function initGame() {
        player = new Player(); enemies = []; bullets = []; enemyBullets = []; powerUps = []; particles = []; boss = null; score = 0; lives = 3; power = 1; level = 1; gameFrame = 0; bossSpawned = false; nextBossFrame = 1800;
        stars = []; for (let i = 0; i < 100; i++) { stars.push(new Star()); } updateHUD();
    }
    function spawnEnemy() {
        const types = ['basic', 'fast', 'tank'], weights = [0.5, 0.3, 0.2]; let rand = Math.random(), type = 'basic';
        for (let i = 0; i < weights.length; i++) { if (rand < weights[i]) { type = types[i]; break; } rand -= weights[i]; }
        const x = Math.random() * (canvas.width - 30); enemies.push(new Enemy(x, -30, type));
    }
    function spawnBoss() {
        boss = new Boss(); document.getElementById('bossWarning').classList.remove('hidden'); setTimeout(() => { document.getElementById('bossWarning').classList.add('hidden'); }, 2000);
    }
    function update() {
        if (gameState !== 'playing') return;
        gameFrame++;
        player.update();
        if (gameFrame % 60 === 0 && boss === null) { const spawnRate = Math.min(0.3 + level * 0.05, 0.8); if (Math.random() < spawnRate) spawnEnemy(); }
        if (boss === null && !bossSpawned && gameFrame >= nextBossFrame) { spawnBoss(); bossSpawned = true; }
        if (boss) boss.update();
        enemies.forEach((enemy, index) => { enemy.update(); if (enemy.isOffScreen()) enemies.splice(index, 1); });
        bullets.forEach((bullet, index) => { bullet.update(); if (bullet.isOffScreen()) bullets.splice(index, 1); });
        enemyBullets.forEach((bullet, index) => { bullet.update(); if (bullet.isOffScreen()) enemyBullets.splice(index, 1); });
        powerUps.forEach((powerUp, index) => { powerUp.update(); if (powerUp.isOffScreen()) powerUps.splice(index, 1); });
        particles.forEach((particle, index) => { particle.update(); if (particle.isDead()) particles.splice(index, 1); });
        stars.forEach(star => star.update());
        bullets.forEach((bullet, bIndex) => {
            enemies.forEach((enemy, eIndex) => {
                if (checkCollision(bullet.getBounds(), enemy.getBounds())) {
                    for (let i = 0; i < 5; i++) particles.push(new Particle(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, '#f00'));
                    bullets.splice(bIndex, 1); enemy.health--; if (enemy.health <= 0) {
                        score += enemy.score; enemies.splice(eIndex, 1); playSound(400, 0.1, 'square'); if (Math.random() < 0.1) powerUps.push(new PowerUp(enemy.x, enemy.y, 'power')); else if (Math.random() < 0.05) powerUps.push(new PowerUp(enemy.x, enemy.y, 'life')); } } });
            if (boss && checkCollision(bullet.getBounds(), boss.getBounds())) {
                bullets.splice(bIndex, 1); boss.health--; playSound(300, 0.1, 'square'); for (let i = 0; i < 3; i++) particles.push(new Particle(boss.x + boss.width / 2, boss.y + boss.height / 2, '#f00'));
                if (boss.health <= 0) {
                    const bossX = boss.x + boss.width / 2, bossY = boss.y + boss.height / 2;
                    score += 100 * level; level++; playSound(600, 0.3, 'sine'); for (let i = 0; i < 30; i++) particles.push(new Particle(bossX, bossY, '#ff0'));
                    boss = null; bossSpawned = false; nextBossFrame = gameFrame + 1800; } }
        });
        if (!player.invulnerable) {
            enemyBullets.forEach((bullet, index) => { if (checkCollision(bullet.getBounds(), player.getBounds())) { enemyBullets.splice(index, 1); takeDamage(); } });
            enemies.forEach((enemy, index) => { if (checkCollision(enemy.getBounds(), player.getBounds())) { enemies.splice(index, 1); takeDamage(); for (let i = 0; i < 10; i++) particles.push(new Particle(player.x + player.width / 2, player.y + player.height / 2, '#0f0')); } });
            if (boss && checkCollision(boss.getBounds(), player.getBounds())) takeDamage();
        }
        powerUps.forEach((powerUp, index) => {
            if (checkCollision(powerUp.getBounds(), player.getBounds())) {
                powerUps.splice(index, 1); playSound(500, 0.2, 'sine');
                if (powerUp.type === 'power') power = Math.min(power + 1, 5);
                else if (powerUp.type === 'life') lives++;
                updateHUD();
            }
        });
        updateHUD();
    }
    function takeDamage() {
        lives--; playSound(100, 0.3, 'sawtooth'); player.invulnerable = true; setTimeout(() => { player.invulnerable = false; }, 2000);
        if (lives <= 0) gameOver(); updateHUD();
    }
    function gameOver() {
        gameState = 'gameOver'; if (score > highScore) { highScore = score; localStorage.setItem('highScore', highScore); }
        document.getElementById('finalScore').textContent = score;
        document.getElementById('highScore').textContent = highScore;
        document.getElementById('gameOverScreen').classList.remove('hidden');
        document.getElementById('hud').classList.add('hidden');
    }
    function updateHUD() {
        document.getElementById('score').textContent = score;
        document.getElementById('lives').textContent = lives;
        document.getElementById('level').textContent = level;
        document.getElementById('power').textContent = power;
    }
    function draw() {
        ctx.fillStyle = '#000'; ctx.fillRect(0, 0, canvas.width, canvas.height);
        stars.forEach(star => star.draw());
        if (gameState === 'playing') {
            particles.forEach(particle => particle.draw());
            powerUps.forEach(powerUp => powerUp.draw());
            if (!player.invulnerable || gameFrame % 10 < 5) player.draw();
            bullets.forEach(bullet => bullet.draw());
            enemyBullets.forEach(bullet => bullet.draw());
            enemies.forEach(enemy => enemy.draw());
            if (boss) boss.draw();
        }
    }
    function gameLoop() { update(); draw(); requestAnimationFrame(gameLoop); }
    document.addEventListener('keydown', (e) => { keys[e.key] = true; if (e.key === ' ') e.preventDefault(); });
    document.addEventListener('keyup',   (e) => { keys[e.key] = false; });
    document.getElementById('startButton').addEventListener('click', () => { gameState = 'playing'; document.getElementById('startScreen').classList.add('hidden'); document.getElementById('hud').classList.remove('hidden'); initGame(); });
    document.getElementById('instructionsButton').addEventListener('click', () => { document.getElementById('instructions').classList.toggle('hidden'); });
    document.getElementById('closeInstructions').addEventListener('click', () => { document.getElementById('instructions').classList.add('hidden'); });
    document.getElementById('restartButton').addEventListener('click', () => { gameState = 'playing'; document.getElementById('gameOverScreen').classList.add('hidden'); document.getElementById('hud').classList.remove('hidden'); initGame(); });
    document.getElementById('menuButton').addEventListener('click', () => { gameState = 'menu'; document.getElementById('gameOverScreen').classList.add('hidden'); document.getElementById('startScreen').classList.remove('hidden'); document.getElementById('instructions').classList.add('hidden'); });
    gameLoop(); updateHUD(); document.getElementById('highScore').textContent = highScore;
    // ========== 실제 게임 코드 전체 끝 ==========
})();
