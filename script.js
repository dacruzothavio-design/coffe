document.addEventListener("DOMContentLoaded", function () {
    // Perguntas com 4 alternativas (serão embaralhadas automaticamente a cada jogada)
    const questions = [
        {
            question: "1. Como você avalia a recepção e o atendimento dos nossos funcionários hoje?",
            options: [
                { text: "Excelente! Fui recebido com muita simpatia e atenção.", isCorrect: true },
                { text: "Razoável, poderia ser um pouco mais cordial.", isCorrect: false },
                { text: "Demorou para me atenderem e faltou atenção.", isCorrect: false },
                { text: "Achei o atendimento um pouco apressado e distante.", isCorrect: false }
            ]
        },
        {
            question: "2. O que você achou do ambiente e do aconchego da Serenata Cafeteria?",
            options: [
                { text: "Super aconchegante, limpo e ideal para bons momentos!", isCorrect: true },
                { text: "Um pouco barulhento e desconfortável.", isCorrect: false },
                { text: "Normal, nada de especial no espaço.", isCorrect: false },
                { text: "Faltou um pouco mais de organização nas mesas.", isCorrect: false }
            ]
        },
        {
            question: "3. Como foi o tempo de espera pelo seu café ou pedido?",
            options: [
                { text: "Rápido e dentro do tempo ideal, chegou fresquinho!", isCorrect: true },
                { text: "Demorou muito mais do que eu esperava.", isCorrect: false },
                { text: "Achei um pouco lento em comparação a outros dias.", isCorrect: false },
                { text: "Demorou e o pedido veio quase frio.", isCorrect: false }
            ]
        }
    ];

    // Limpa os dados antigos de teste uma única vez
     if (!localStorage.getItem("serenataResetProducao")) {
        localStorage.removeItem("serenataRanking");
        localStorage.removeItem("serenataInProgress");
        localStorage.setItem("serenataResetProducao", "true");
    }

    // Variáveis de estado do jogo
    let playerName = "";
    let currentQuestionIndex = 0;
    let score = 0;
    let selectedStars = 0;
    let timerInterval = null;
    let isAnswering = false;
    const QUESTION_TIME = 25;

    // Elementos do DOM
    const screens = {
        start: document.getElementById("screen-start"),
        quiz: document.getElementById("screen-quiz"),
        rating: document.getElementById("screen-rating"),
        result: document.getElementById("screen-result")
    };

    const playerNameInput = document.getElementById("player-name");
    const nameError = document.getElementById("name-error");
    const btnStart = document.getElementById("btn-start");

    const questionCounter = document.getElementById("question-counter");
    const currentScoreEl = document.getElementById("current-score");
    const questionText = document.getElementById("question-text");
    const optionsContainer = document.getElementById("options-container");

    const timeLeftEl = document.getElementById("time-left");
    const pacmanEl = document.getElementById("pacman");
    const eatenTrackEl = document.getElementById("eaten-track");

    const stars = document.querySelectorAll(".star");
    const ratingText = document.getElementById("rating-text");
    const btnFinishRating = document.getElementById("btn-finish-rating");

    const resultTitle = document.getElementById("result-title");
    const resultScoreText = document.getElementById("result-score-text");
    const couponBox = document.getElementById("coupon-box");
    const noCouponBox = document.getElementById("no-coupon-box");
    const rankingBody = document.getElementById("ranking-body");
    const btnRestart = document.getElementById("btn-restart");

    // Função para embaralhar as alternativas aleatoriamente (Fisher-Yates)
    function shuffleOptions(array) {
        const copy = array.slice();
        for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            const temp = copy[i];
            copy[i] = copy[j];
            copy[j] = temp;
        }
        return copy;
    }

    // Normaliza o nome para evitar duplicados com maiúsculas ou acentos
    function normalizeName(name) {
        return name
            .trim()
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "");
    }

    // Criar efeito de grãos de café caindo no fundo
    function createCoffeeRain() {
        const container = document.getElementById("coffee-rain-container");
        if (!container) return;

        container.innerHTML = "";
        const beanCount = 34;

        for (let i = 0; i < beanCount; i++) {
            const bean = document.createElement("div");
            bean.classList.add("falling-bean");

            if (i % 3 === 0) {
                bean.classList.add("blur-bg");
            }

            const leftPos = Math.random() * 100;
            const duration = 6 + Math.random() * 8;
            const delay = Math.random() * 12;
            const width = 28 + Math.random() * 18;
            const height = width * 1.3;

            bean.style.left = leftPos + "%";
            bean.style.width = width + "px";
            bean.style.height = height + "px";
            bean.style.animationDuration = duration + "s";
            bean.style.animationDelay = "-" + delay + "s";

            container.appendChild(bean);
        }
    }

    createCoffeeRain();

    // Troca de telas
    function showScreen(screenName) {
        Object.values(screens).forEach(function (screen) {
            if (screen) screen.classList.remove("active");
        });
        if (screens[screenName]) {
            screens[screenName].classList.add("active");
        }
    }

    // Salvar progresso parcial caso o usuário saia antes de terminar
    function saveProgress() {
        const allProgress = JSON.parse(localStorage.getItem("serenataInProgress")) || {};
        const key = normalizeName(playerName);
        allProgress[key] = {
            name: playerName,
            questionIndex: currentQuestionIndex,
            score: score
        };
        localStorage.setItem("serenataInProgress", JSON.stringify(allProgress));
    }

    function clearProgress(name) {
        const allProgress = JSON.parse(localStorage.getItem("serenataInProgress")) || {};
        const key = normalizeName(name);
        delete allProgress[key];
        localStorage.setItem("serenataInProgress", JSON.stringify(allProgress));
    }

    // Iniciar ou Retomar Jogo
    btnStart.addEventListener("click", function () {
        const rawName = playerNameInput.value.trim();
        if (!rawName) {
            nameError.textContent = "Por favor, digite seu nome para começar.";
            nameError.style.display = "block";
            return;
        }

        const normalized = normalizeName(rawName);
        const ranking = JSON.parse(localStorage.getItem("serenataRanking")) || [];

        // 1. Verifica se essa pessoa JÁ FINALIZOU o jogo antes
        const alreadyPlayed = ranking.some(function (entry) {
            return normalizeName(entry.name) === normalized;
        });

        if (alreadyPlayed) {
            nameError.textContent = "Este nome já participou da avaliação! Cada cliente pode jogar apenas uma vez.";
            nameError.style.display = "block";
            return;
        }

        nameError.style.display = "none";

        // 2. Verifica se a pessoa começou pela metade e não terminou
        const allProgress = JSON.parse(localStorage.getItem("serenataInProgress")) || {};
        if (allProgress[normalized]) {
            playerName = allProgress[normalized].name;
            currentQuestionIndex = allProgress[normalized].questionIndex;
            score = allProgress[normalized].score;
            selectedStars = 0;

            if (currentQuestionIndex >= questions.length) {
                resetStars();
                showScreen("rating");
            } else {
                showScreen("quiz");
                loadQuestion();
            }
            return;
        }

        // 3. Novo participante começando do zero
        playerName = rawName;
        currentQuestionIndex = 0;
        score = 0;
        selectedStars = 0;
        saveProgress();

        showScreen("quiz");
        loadQuestion();
    });

    // Permitir apertar Enter no campo de nome
    playerNameInput.addEventListener("keypress", function (e) {
        if (e.key === "Enter") {
            btnStart.click();
        }
    });

    // Carregar Pergunta com as 4 alternativas em ordem aleatória
    function loadQuestion() {
        clearInterval(timerInterval);
        isAnswering = false;

        const currentQ = questions[currentQuestionIndex];
        questionCounter.textContent = "Pergunta " + (currentQuestionIndex + 1) + " de " + questions.length;
        currentScoreEl.textContent = "Pontos: " + score;
        questionText.textContent = currentQ.question;

        const shuffled = shuffleOptions(currentQ.options);

        optionsContainer.innerHTML = "";
        shuffled.forEach(function (optionObj) {
            const btn = document.createElement("button");
            btn.classList.add("option-btn");
            btn.textContent = optionObj.text;
            btn.dataset.correct = optionObj.isCorrect ? "true" : "false";
            btn.addEventListener("click", function () {
                handleAnswer(optionObj.isCorrect, btn);
            });
            optionsContainer.appendChild(btn);
        });

        startPacmanTimer();
    }

    // Temporizador com animação do Pac-Man (25 segundos)
    function startPacmanTimer() {
        const totalMs = QUESTION_TIME * 1000;
        const startTime = Date.now();

        if (timeLeftEl) timeLeftEl.textContent = QUESTION_TIME;
        if (pacmanEl) pacmanEl.style.left = "0%";
if (eatenTrackEl) eatenTrackEl.style.width = "0%";
timerInterval = setInterval(function () {
const elapsed = Date.now() - startTime;
const progress = Math.min((elapsed / totalMs) * 100, 100);
const secondsLeft = Math.max(Math.ceil((totalMs - elapsed) / 1000), 0);
if (timeLeftEl) timeLeftEl.textContent = secondsLeft;
if (pacmanEl) pacmanEl.style.left = progress + "%";
if (eatenTrackEl) eatenTrackEl.style.width = progress + "%";
if (elapsed >= totalMs) {
clearInterval(timerInterval);
nextStep();
}
}, 50);
}
// Verificar Resposta
function handleAnswer(isCorrect, clickedBtn) {
if (isAnswering) return;
isAnswering = true;
clearInterval(timerInterval);
const allButtons = optionsContainer.querySelectorAll(".option-btn");
allButtons.forEach(function (btn) {
btn.disabled = true;
if (btn.dataset.correct === "true") {
btn.classList.add("correct");
}
});
if (isCorrect) {
score += 10;
currentScoreEl.textContent = "Pontos: " + score;
} else {
clickedBtn.classList.add("wrong");
}
setTimeout(function () {
nextStep();
}, 900);
}
// Avançar para próxima pergunta ou tela de estrelas
function nextStep() {
currentQuestionIndex++;
saveProgress();
if (currentQuestionIndex < questions.length) {
loadQuestion();
} else {
resetStars();
showScreen("rating");
}
}
// Lógica das 5 Estrelas
const ratingLabels = [
"",
"1 estrela - Precisa melhorar",
"2 estrelas - Razoável",
"3 estrelas - Bom",
"4 estrelas - Muito bom!",
"5 estrelas - Experiência incrível!"
];
stars.forEach(function (star) {
star.addEventListener("click", function () {
selectedStars = parseInt(star.getAttribute("data-value"), 10);
updateStarsVisual(selectedStars);
ratingText.textContent = ratingLabels[selectedStars];
btnFinishRating.disabled = false;
});
});
function updateStarsVisual(count) {
stars.forEach(function (s) {
const val = parseInt(s.getAttribute("data-value"), 10);
s.classList.toggle("active", val <= count);
});
}
function resetStars() {
selectedStars = 0;
updateStarsVisual(0);
ratingText.textContent = "Toque nas estrelas para avaliar";
btnFinishRating.disabled = true;
}
// Finalizar e Mostrar Resultado + Ranking
btnFinishRating.addEventListener("click", function () {
clearProgress(playerName);
saveToRanking(playerName, score, selectedStars);
renderResult();
renderRanking();
showScreen("result");
});
function renderResult() {
resultTitle.textContent = "Valeu, " + playerName + "!";
resultScoreText.innerHTML = "Você fez " + score + " pontos e avaliou com " + selectedStars + " ★.";
if (score === 30) {
couponBox.classList.remove("hidden");
noCouponBox.classList.add("hidden");
} else {
couponBox.classList.add("hidden");
noCouponBox.classList.remove("hidden");
}
}
// Salvar no Ranking sem permitir duplicados
function saveToRanking(name, points, starsCount) {
const ranking = JSON.parse(localStorage.getItem("serenataRanking")) || [];
const normalized = normalizeName(name);
const alreadyExists = ranking.some(function (entry) {
return normalizeName(entry.name) === normalized;
});
if (!alreadyExists) {
ranking.push({
name: name,
points: points,
stars: starsCount,
date: new Date().toLocaleDateString("pt-BR")
});
}
ranking.sort(function (a, b) {
return b.points - a.points || b.stars - a.stars;
});
localStorage.setItem("serenataRanking", JSON.stringify(ranking));
}
// Renderizar Tabela do Ranking com colunas perfeitamente alinhadas
function renderRanking() {
const ranking = JSON.parse(localStorage.getItem("serenataRanking")) || [];
rankingBody.innerHTML = "";
if (ranking.length === 0) {
const emptyRow = document.createElement("tr");
const emptyCell = document.createElement("td");
emptyCell.colSpan = 4;
emptyCell.style.textAlign = "center";
emptyCell.style.color = "#8C7A6B";
emptyCell.textContent = "Nenhum participante ainda.";
emptyRow.appendChild(emptyCell);
rankingBody.appendChild(emptyRow);
return;
}
ranking.forEach(function (entry, index) {
const row = document.createElement("tr");
const cellPos = document.createElement("td");
cellPos.textContent = (index + 1) + "º";
const cellName = document.createElement("td");
cellName.textContent = entry.name;
const cellStars = document.createElement("td");
cellStars.textContent = "★".repeat(entry.stars);
const cellPoints = document.createElement("td");
const strongPts = document.createElement("strong");
strongPts.textContent = entry.points + " pts";
cellPoints.appendChild(strongPts);
row.appendChild(cellPos);
row.appendChild(cellName);
row.appendChild(cellStars);
row.appendChild(cellPoints);
rankingBody.appendChild(row);
});
}
// Reiniciar para o próximo cliente
btnRestart.addEventListener("click", function () {
playerNameInput.value = "";
nameError.style.display = "none";
showScreen("start");
});
});