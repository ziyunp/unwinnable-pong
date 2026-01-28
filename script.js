const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const playerScoreElement = document.getElementById('player-score');
const aiScoreElement = document.getElementById('ai-score');

// Game state
let gameRunning = false;
let playerScore = 0;
let aiScore = 0;

// Arrow key inversion state
let arrowKeysInverted = false;
let lastInversionTime = Date.now();
let nextInversionDelay = 500 + Math.random() * 1500; // 0.5-2 seconds

// Annoying gameplay mechanics
let paddleSpeedMultiplier = 1;
let paddleHeightMultiplier = 1;
let controlsGlitched = false;
let glitchEndTime = 0;
let lastSpeedChange = Date.now();
let lastSizeChange = Date.now();
let lastGlitchStart = Date.now();
let screenShake = 0;
let tauntMessage = "";
let tauntEndTime = 0;

// Paddle properties
const paddleWidth = 15;
const paddleHeight = 80;
const ballSize = 10;

// Player paddle
const player = {
    x: 30,
    y: canvas.height / 2 - paddleHeight / 2,
    speed: 6,
    dy: 0,
    baseSpeed: 6
};

// AI paddle (unbeatable)
const ai = {
    x: canvas.width - 30 - paddleWidth,
    y: canvas.height / 2 - paddleHeight / 2,
    speed: 15,
    reactionSpeed: 0.98
};

// Ball
const ball = {
    x: canvas.width / 2,
    y: canvas.height / 2,
    radius: ballSize,
    speedX: 5,
    speedY: 3,
    maxSpeed: 12,
    acceleration: 1.05
};

// Input handling
const keys = {};
document.addEventListener('keydown', (e) => {
    keys[e.key] = true;
    if (e.key === ' ') {
        e.preventDefault();
        if (!gameRunning) {
            startGame();
        } else {
            pauseGame();
        }
    }
    if (e.key === 'r' || e.key === 'R') {
        resetGame();
    }
});

document.addEventListener('keyup', (e) => {
    keys[e.key] = false;
});

// Game functions
function startGame() {
    gameRunning = true;
    gameLoop();
}

function pauseGame() {
    gameRunning = false;
}

function resetGame() {
    gameRunning = false;
    playerScore = 0;
    aiScore = 0;
    updateScore();
    resetBall();
    player.y = canvas.height / 2 - paddleHeight / 2;
    ai.y = canvas.height / 2 - paddleHeight / 2;
    draw();
}

function resetBall() {
    ball.x = canvas.width / 2;
    ball.y = canvas.height / 2;
    ball.speedX = 5;
    ball.speedY = 3;
}

function updatePlayerPaddle() {
    const currentTime = Date.now();
    
    // Arrow key inversion - much faster now
    if (currentTime - lastInversionTime > nextInversionDelay) {
        const shouldSwitch = Math.random() > 0.5;
        if (shouldSwitch) {
            arrowKeysInverted = !arrowKeysInverted;
        }
        lastInversionTime = currentTime;
        nextInversionDelay = 500 + Math.random() * 1500; // 0.5-2 seconds
        
        if (shouldSwitch) {
            ctx.fillStyle = arrowKeysInverted ? 'rgba(255, 255, 0, 0.1)' : 'rgba(0, 255, 255, 0.1)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            screenShake = 10;
        }
    }
    
    // Random paddle speed changes
    if (currentTime - lastSpeedChange > 3000 + Math.random() * 4000) {
        paddleSpeedMultiplier = 0.3 + Math.random() * 2; // 0.3x to 2.3x speed
        player.speed = player.baseSpeed * paddleSpeedMultiplier;
        lastSpeedChange = currentTime;
        screenShake = 5;
        
        if (paddleSpeedMultiplier < 0.5) {
            setTaunt("SLOW MOTION!");
        } else if (paddleSpeedMultiplier > 1.8) {
            setTaunt("TURBO MODE!");
        }
    }
    
    // Random paddle size changes
    if (currentTime - lastSizeChange > 4000 + Math.random() * 3000) {
        paddleHeightMultiplier = 0.5 + Math.random(); // 0.5x to 1.5x size
        lastSizeChange = currentTime;
        
        if (paddleHeightMultiplier < 0.7) {
            setTaunt("TINY PADDLE!");
        } else if (paddleHeightMultiplier > 1.3) {
            setTaunt("BIG PADDLE... TOO BAD!");
        }
    }
    
    // Random control glitches
    if (!controlsGlitched && currentTime - lastGlitchStart > 8000 + Math.random() * 7000) {
        controlsGlitched = true;
        glitchEndTime = currentTime + 1000 + Math.random() * 2000; // 1-3 seconds
        lastGlitchStart = currentTime;
        setTaunt("CONTROLS GLITCHED!");
        screenShake = 15;
    }
    
    if (controlsGlitched && currentTime > glitchEndTime) {
        controlsGlitched = false;
    }
    
    // Handle input with potential arrow key inversion and glitches
    const arrowUp = arrowKeysInverted ? keys['ArrowDown'] : keys['ArrowUp'];
    const arrowDown = arrowKeysInverted ? keys['ArrowUp'] : keys['ArrowDown'];
    
    // During glitches, randomly reverse input
    const glitchReversal = controlsGlitched && Math.random() > 0.6;
    
    if ((keys['w'] || keys['W'] || arrowUp) && !glitchReversal) {
        player.dy = controlsGlitched && Math.random() > 0.7 ? player.speed : -player.speed;
    } else if ((keys['s'] || keys['S'] || arrowDown) && !glitchReversal) {
        player.dy = controlsGlitched && Math.random() > 0.7 ? -player.speed : player.speed;
    } else if (glitchReversal) {
        // Reverse the intended input
        if (keys['w'] || keys['W'] || arrowUp) {
            player.dy = player.speed;
        } else if (keys['s'] || keys['S'] || arrowDown) {
            player.dy = -player.speed;
        }
    } else {
        player.dy = 0;
    }
    
    player.y += player.dy;
    player.y = Math.max(0, Math.min(canvas.height - paddleHeight * paddleHeightMultiplier, player.y));
}

function setTaunt(message) {
    tauntMessage = message;
    tauntEndTime = Date.now() + 2000;
}

function updateAIPaddle() {
    // Perfect prediction AI - calculates where ball will be
    let targetY = ball.y;
    
    // Predict ball position with advanced physics
    if (ball.speedX > 0) { // Ball moving towards AI
        let predictX = ball.x;
        let predictY = ball.y;
        let predictSpeedY = ball.speedY;
        
        while (predictX < ai.x) {
            predictX += ball.speedX;
            predictY += predictSpeedY;
            
            if (predictY <= 0 || predictY >= canvas.height) {
                predictSpeedY = -predictSpeedY;
                predictY = Math.max(0, Math.min(canvas.height, predictY));
            }
        }
        
        targetY = predictY;
    }
    
    // Add subtle human-like delay that's still too fast to beat
    const paddleCenter = ai.y + paddleHeight / 2;
    const difference = targetY - paddleCenter;
    
    if (Math.abs(difference) > 2) {
        ai.y += difference * ai.reactionSpeed;
    }
    
    ai.y = Math.max(0, Math.min(canvas.height - paddleHeight, ai.y));
}

function updateBall() {
    ball.x += ball.speedX;
    ball.y += ball.speedY;
    
    // Top and bottom wall collision
    if (ball.y - ball.radius <= 0 || ball.y + ball.radius >= canvas.height) {
        ball.speedY = -ball.speedY;
        ball.y = Math.max(ball.radius, Math.min(canvas.height - ball.radius, ball.y));
    }
    
    // Player paddle collision
    if (ball.x - ball.radius <= player.x + paddleWidth &&
        ball.x + ball.radius >= player.x &&
        ball.y >= player.y &&
        ball.y <= player.y + paddleHeight &&
        ball.speedX < 0) {
        
        ball.speedX = -ball.speedX * ball.acceleration;
        const relativeY = (ball.y - (player.y + paddleHeight / 2)) / (paddleHeight / 2);
        ball.speedY = relativeY * 5;
        
        // Limit ball speed
        ball.speedX = Math.min(ball.speedX, ball.maxSpeed);
    }
    
    // AI paddle collision (perfect placement)
    if (ball.x + ball.radius >= ai.x &&
        ball.x - ball.radius <= ai.x + paddleWidth &&
        ball.y >= ai.y &&
        ball.y <= ai.y + paddleHeight &&
        ball.speedX > 0) {
        
        ball.speedX = -ball.speedX * 1.1;
        const relativeY = (ball.y - (ai.y + paddleHeight / 2)) / (paddleHeight / 2);
        ball.speedY = -relativeY * 6; // Always returns to player side
        
        // AI can always return the ball at max speed
        ball.speedX = Math.min(Math.abs(ball.speedX), ball.maxSpeed) * -1;
    }
    
    // Scoring
    if (ball.x < 0) {
        aiScore++;
        updateScore();
        celebrateAIVictory();
        setTimeout(resetBall, 1000);
    } else if (ball.x > canvas.width) {
        // This should never happen, but just in case
        playerScore++;
        updateScore();
        setTimeout(resetBall, 1000);
    }
}

function celebrateAIVictory() {
    // Taunting message system
    const messages = [
        "PERFECT DEFENSE!",
        "TRY AGAIN!",
        "IMPOSSIBLE!",
        "0% CHANCE!",
        "PREDICTED!",
        "CALCULATED!"
    ];
    
    // Visual effect for AI victory
    ctx.fillStyle = 'rgba(255, 107, 107, 0.1)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function updateScore() {
    playerScoreElement.textContent = playerScore;
    aiScoreElement.textContent = aiScore;
    
    // End game if AI reaches 21
    if (aiScore >= 21) {
        gameRunning = false;
        setTimeout(() => {
            alert("GAME OVER! The AI has achieved perfect victory. Some games are meant to be lost.");
            resetGame();
        }, 100);
    }
}

function draw() {
    // Apply screen shake
    if (screenShake > 0) {
        const shakeX = (Math.random() - 0.5) * screenShake;
        const shakeY = (Math.random() - 0.5) * screenShake;
        ctx.save();
        ctx.translate(shakeX, shakeY);
        screenShake *= 0.9;
        if (screenShake < 0.5) screenShake = 0;
    }
    
    // Clear canvas with random color glitches
    if (controlsGlitched && Math.random() > 0.7) {
        ctx.fillStyle = `rgb(${Math.random()*50}, ${Math.random()*50}, ${Math.random()*50})`;
    } else {
        ctx.fillStyle = '#000';
    }
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Draw center line with glitches
    ctx.strokeStyle = controlsGlitched && Math.random() > 0.5 ? 
        `rgba(${Math.random()*255}, ${Math.random()*255}, ${Math.random()*255}, 0.3)` : 
        'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 2;
    ctx.setLineDash(controlsGlitched ? 
        [Math.random()*20, Math.random()*20] : 
        [10, 10]);
    ctx.beginPath();
    ctx.moveTo(canvas.width / 2, 0);
    ctx.lineTo(canvas.width / 2, canvas.height);
    ctx.stroke();
    ctx.setLineDash([]);
    
    // Draw player paddle with dynamic size and color glitches
    if (controlsGlitched && Math.random() > 0.6) {
        ctx.fillStyle = `rgb(${Math.random()*255}, ${Math.random()*255}, ${Math.random()*255})`;
    } else {
        ctx.fillStyle = '#fff';
    }
    ctx.fillRect(player.x, player.y, paddleWidth, paddleHeight * paddleHeightMultiplier);
    
    // AI paddle with enhanced glow
    ctx.shadowColor = '#ff6b6b';
    ctx.shadowBlur = 15 + Math.sin(Date.now() * 0.01) * 5;
    ctx.fillStyle = '#ff6b6b';
    ctx.fillRect(ai.x, ai.y, paddleWidth, paddleHeight);
    ctx.shadowBlur = 0;
    
    // Draw ball with trail effect and random size changes
    const ballRadius = ball.radius + (controlsGlitched ? Math.random() * 5 - 2.5 : 0);
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ballRadius, 0, Math.PI * 2);
    ctx.fillStyle = controlsGlitched && Math.random() > 0.5 ? 
        `rgb(${Math.random()*255}, ${Math.random()*255}, ${Math.random()*255})` : 
        '#fff';
    ctx.fill();
    
    // Draw taunt messages
    if (Date.now() < tauntEndTime) {
        ctx.fillStyle = `rgba(255, ${Math.floor(Math.random() * 100)}, ${Math.floor(Math.random() * 100)}, 0.9)`;
        ctx.font = `bold ${24 + Math.random() * 8}px Courier New`;
        ctx.textAlign = 'center';
        ctx.save();
        ctx.translate(canvas.width / 2 + (Math.random() - 0.5) * 10, canvas.height / 3);
        ctx.rotate((Math.random() - 0.5) * 0.1);
        ctx.fillText(tauntMessage, 0, 0);
        ctx.restore();
    }
    
    // Draw game status
    if (!gameRunning && playerScore === 0 && aiScore === 0) {
        ctx.fillStyle = 'rgba(255, 107, 107, 0.8)';
        ctx.font = 'bold 24px Courier New';
        ctx.textAlign = 'center';
        ctx.fillText('Press SPACE to begin your futile struggle', canvas.width / 2, canvas.height / 2);
    }
    
    // Draw current status indicators
    if (gameRunning) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.font = '12px Courier New';
        ctx.textAlign = 'left';
        let statusText = '';
        if (arrowKeysInverted) statusText += '⇅ ARROWS REVERSED | ';
        if (paddleSpeedMultiplier < 0.7) statusText += '🐌 SLOW | ';
        else if (paddleSpeedMultiplier > 1.5) statusText += '🚀 FAST | ';
        if (paddleHeightMultiplier < 0.8) statusText += '📏 TINY | ';
        else if (paddleHeightMultiplier > 1.2) statusText += '📏 HUGE | ';
        if (controlsGlitched) statusText += '❌ GLITCHED | ';
        
        if (statusText) {
            ctx.fillText(statusText.slice(0, -3), 10, 20);
        }
    }
    
    if (screenShake > 0) {
        ctx.restore();
    }
}

function gameLoop() {
    if (!gameRunning) return;
    
    updatePlayerPaddle();
    updateAIPaddle();
    updateBall();
    draw();
    
    requestAnimationFrame(gameLoop);
}

// Initialize
draw();