const criteria = [
  {
    id: "appearance", letter: "A", ko: "피부색", en: "Appearance",
    options: ["청색 또는 창백", "몸통 분홍·사지 청색", "전신 분홍"]
  },
  {
    id: "pulse", letter: "P", ko: "맥박", en: "Pulse",
    options: ["없음", "100회/분 미만", "100회/분 이상"]
  },
  {
    id: "grimace", letter: "G", ko: "자극 반응", en: "Grimace",
    options: ["반응 없음", "얼굴 찡그림", "기침·재채기·울음"]
  },
  {
    id: "activity", letter: "A", ko: "근긴장도", en: "Activity",
    options: ["축 늘어짐", "사지 약간 굴곡", "활발한 움직임"]
  },
  {
    id: "respiration", letter: "R", ko: "호흡", en: "Respiration",
    options: ["없음", "느리거나 불규칙", "규칙적 호흡·힘찬 울음"]
  }
];

const emptyScores = () => Object.fromEntries(criteria.map(c => [c.id, null]));
const defaultState = { currentTime: "1", scores: { "1": emptyScores(), "5": emptyScores(), "10": emptyScores() } };
let state = loadState();
let deferredPrompt = null;

const criteriaList = document.getElementById("criteriaList");
const totalScore = document.getElementById("totalScore");
const ringScore = document.getElementById("ringScore");
const scoreRing = document.getElementById("scoreRing");
const progressText = document.getElementById("progressText");
const currentTimeLabel = document.getElementById("currentTimeLabel");
const toast = document.getElementById("toast");
const installBtn = document.getElementById("installBtn");

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem("apgar-state-v1"));
    if (!saved?.scores) return structuredClone(defaultState);
    return saved;
  } catch {
    return structuredClone(defaultState);
  }
}

function saveState() {
  localStorage.setItem("apgar-state-v1", JSON.stringify(state));
  const saveStateEl = document.getElementById("saveState");
  saveStateEl.textContent = "저장됨";
  setTimeout(() => saveStateEl.textContent = "자동 저장", 900);
}

function renderCriteria() {
  criteriaList.innerHTML = criteria.map(item => `
    <article class="criterion-card">
      <div class="criterion-title">
        <span class="criterion-letter">${item.letter}</span>
        <h3>${item.ko}</h3>
        <small>${item.en}</small>
      </div>
      <div class="options" role="group" aria-label="${item.ko} 점수">
        ${item.options.map((label, score) => `
          <button class="option" data-id="${item.id}" data-score="${score}" aria-pressed="false">
            <strong>${score}점</strong><span>${label}</span>
          </button>
        `).join("")}
      </div>
    </article>
  `).join("");

  criteriaList.addEventListener("click", e => {
    const btn = e.target.closest(".option");
    if (!btn) return;
    state.scores[state.currentTime][btn.dataset.id] = Number(btn.dataset.score);
    saveState();
    updateUI();
  });
}

function getResult(time) {
  const values = Object.values(state.scores[time]);
  const selected = values.filter(v => Number.isInteger(v));
  return { selected: selected.length, total: selected.reduce((a,b) => a+b, 0), complete: selected.length === 5 };
}

function updateUI() {
  document.querySelectorAll(".time-tab").forEach(tab => {
    const active = tab.dataset.time === state.currentTime;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  });

  document.querySelectorAll(".option").forEach(btn => {
    const selected = state.scores[state.currentTime][btn.dataset.id] === Number(btn.dataset.score);
    btn.classList.toggle("selected", selected);
    btn.setAttribute("aria-pressed", String(selected));
  });

  const result = getResult(state.currentTime);
  totalScore.textContent = result.total;
  ringScore.textContent = result.total;
  scoreRing.style.background = `conic-gradient(var(--primary) ${result.total * 36}deg, #dce9f8 0deg)`;
  currentTimeLabel.textContent = `${state.currentTime}분`;
  progressText.textContent = result.complete
    ? "평가가 완료되었습니다."
    : `${5 - result.selected}개 항목이 남았습니다.`;

  ["1","5","10"].forEach(time => {
    const r = getResult(time);
    document.getElementById(`summary${time}`).textContent = r.complete ? `${r.total}점` : `${r.selected}/5 선택`;
  });
}

document.querySelectorAll(".time-tab").forEach(tab => {
  tab.addEventListener("click", () => {
    state.currentTime = tab.dataset.time;
    saveState();
    updateUI();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
});

document.querySelectorAll(".summary-item").forEach(item => {
  item.addEventListener("click", () => {
    state.currentTime = item.dataset.summaryTime;
    saveState();
    updateUI();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
});

document.getElementById("resetCurrentBtn").addEventListener("click", () => {
  if (!confirm(`${state.currentTime}분 평가 내용을 초기화할까요?`)) return;
  state.scores[state.currentTime] = emptyScores();
  saveState();
  updateUI();
  showToast(`${state.currentTime}분 평가를 초기화했습니다.`);
});

document.getElementById("resetAllBtn").addEventListener("click", () => {
  if (!confirm("1분·5분·10분 평가를 모두 초기화할까요?")) return;
  state = structuredClone(defaultState);
  saveState();
  updateUI();
  showToast("전체 평가를 초기화했습니다.");
});

document.getElementById("copyBtn").addEventListener("click", async () => {
  const lines = ["APGAR Score 결과"];
  ["1","5","10"].forEach(time => {
    const r = getResult(time);
    lines.push(`${time}분: ${r.complete ? `${r.total}/10점` : "미완료"}`);
  });
  try {
    await navigator.clipboard.writeText(lines.join("\n"));
    showToast("결과를 복사했습니다.");
  } catch {
    showToast("복사할 수 없습니다.");
  }
});

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 1800);
}

window.addEventListener("beforeinstallprompt", e => {
  e.preventDefault();
  deferredPrompt = e;
  installBtn.hidden = false;
});

installBtn.addEventListener("click", async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  installBtn.hidden = true;
});

window.addEventListener("appinstalled", () => {
  installBtn.hidden = true;
  showToast("앱이 설치되었습니다.");
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch(console.error);
  });
}

renderCriteria();
updateUI();
