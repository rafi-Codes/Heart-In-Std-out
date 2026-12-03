const LINK_LIFETIME = 24 * 60 * 60 * 1000;
const MAX_LINK_LENGTH = 1800;
const CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz#$%&*+-<>?";
const ROLL_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ#$%&*+-<>?";
const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const RAIN_END = 3000;
const NOTE_END = 8000;
const COUNTER_START = 14000;
const PROPOSAL_START = 19000;
const HEART_DRAW_DURATION = 3000;
const COUNTER_ROLL_DURATION = 2000;
const PROPOSAL_TYPING_DURATION = 3000;

const elements = {
  editor: document.querySelector("#editor"),
  message: document.querySelector("#message"),
  heartText: document.querySelector("#heartText"),
  name: document.querySelector("#name"),
  previewButton: document.querySelector("#previewButton"),
  shareButton: document.querySelector("#shareButton"),
  shareResult: document.querySelector("#shareResult"),
  shareUrl: document.querySelector("#shareUrl"),
  copyButton: document.querySelector("#copyButton"),
  copyStatus: document.querySelector("#copyStatus"),
  formError: document.querySelector("#formError"),
  rain: document.querySelector("#rain"),
  screen: document.querySelector("#screen"),
  idleContent: document.querySelector("#idleContent"),
  rainCaption: document.querySelector("#rainCaption"),
  revealMessage: document.querySelector("#revealMessage"),
  asciiHeart: document.querySelector("#asciiHeart"),
  heartOutlinePath: document.querySelector("#heartOutlinePath"),
  heartSentence: document.querySelector("#heartSentence"),
  heartTextPath: document.querySelector("#heartTextPath"),
  loveCounter: document.querySelector("#loveCounter"),
  counterNumber: document.querySelector("#counterNumber"),
  proposal: document.querySelector("#proposal"),
  proposalLead: document.querySelector("#proposalLead"),
  proposalAccent: document.querySelector("#proposalAccent"),
  proposalTail: document.querySelector("#proposalTail"),
  expiredContent: document.querySelector("#expiredContent"),
  stageLabel: document.querySelector("#stageLabel"),
  previewHint: document.querySelector("#previewHint"),
  replayButton: document.querySelector("#replayButton"),
  expirationNote: document.querySelector(".expiration-note"),
  editorSection: document.querySelector(".editor"),
};

const context = elements.rain.getContext("2d");
let animationFrame = 0;
let sequenceTimers = [];
let rainDrops = [];
let lastRainFrame = 0;
let counterAnimationFrame = 0;
let heartAnimationFrame = 0;
let activeConfig = null;
let playing = false;
let sharedExpiresAt = 0;

function getConfig() {
  return {
    message: elements.message.value.trim(),
    heartText: elements.heartText.value.trim(),
    name: elements.name.value.trim(),
  };
}

function isValidConfig(config) {
  return config
    && typeof config.message === "string"
    && config.message.length > 0
    && config.message.length <= 240
    && typeof config.heartText === "string"
    && config.heartText.length > 0
    && config.heartText.length <= 32
    && typeof config.name === "string"
    && config.name.length <= 40;
}

function encodeConfig(config) {
  const bytes = new TextEncoder().encode(JSON.stringify(config));
  let binary = "";
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function decodeConfig(encoded) {
  const base64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(base64);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

function showError(message) {
  elements.formError.textContent = message;
  elements.formError.hidden = false;
}

function clearError() {
  elements.formError.hidden = true;
  elements.formError.textContent = "";
}

function resizeRain() {
  const bounds = elements.screen.getBoundingClientRect();
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  elements.rain.width = Math.max(1, Math.floor(bounds.width * ratio));
  elements.rain.height = Math.max(1, Math.floor(bounds.height * ratio));
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  rainDrops = Array.from({ length: Math.ceil(bounds.width / 15) }, () => Math.random() * -30);
}

function drawRain(timestamp) {
  if (!playing) return;
  if (timestamp - lastRainFrame < 42) {
    animationFrame = requestAnimationFrame(drawRain);
    return;
  }
  lastRainFrame = timestamp;
  const bounds = elements.screen.getBoundingClientRect();
  context.fillStyle = "rgba(4, 9, 6, 0.13)";
  context.fillRect(0, 0, bounds.width, bounds.height);
  context.font = "11px 'DM Mono', Consolas, monospace";
  context.fillStyle = "#43bd6b";
  rainDrops.forEach((drop, index) => {
    const character = CHARS[Math.floor(Math.random() * CHARS.length)];
    const x = index * 15;
    const y = drop * 15;
    context.globalAlpha = Math.random() * 0.6 + 0.25;
    context.fillText(character, x, y);
    if (y > 0 && Math.random() > 0.975) {
      context.globalAlpha = 0.95;
      context.fillStyle = "#a0ffb8";
      context.fillText(character, x, y - 15);
      context.fillStyle = "#43bd6b";
    }
    drop = y > bounds.height + 30 || Math.random() > 0.993 ? -Math.random() * 15 : drop + (REDUCED_MOTION ? 0.08 : 0.16);
    rainDrops[index] = drop;
  });
  context.globalAlpha = 1;
  animationFrame = requestAnimationFrame(drawRain);
}

function stopRain() {
  playing = false;
  cancelAnimationFrame(animationFrame);
}

function setRainDimmed(dimmed) {
  elements.screen.classList.toggle("rain-dimmed", dimmed);
}

function setStage(stage, label) {
  [
    elements.idleContent,
    elements.rainCaption,
    elements.revealMessage,
    elements.asciiHeart,
    elements.loveCounter,
    elements.proposal,
    elements.expiredContent,
  ].forEach((item) => {
    if (item === elements.asciiHeart) item.setAttribute("hidden", "");
    else item.hidden = true;
  });
  if (stage === elements.asciiHeart) stage.removeAttribute("hidden");
  else stage.hidden = false;
  elements.stageLabel.textContent = label;
}

function makeHeart(text) {
  const phrase = text.trim().replace(/\s+/g, " ");
  elements.heartTextPath.textContent = phrase;
  const pathLength = elements.heartOutlinePath.getTotalLength();
  const phraseLength = elements.heartTextPath.getComputedTextLength();
  const repeats = Math.max(1, Math.round(pathLength / phraseLength));
  elements.heartSentence.removeAttribute("textLength");
  elements.heartSentence.removeAttribute("lengthAdjust");
  elements.heartTextPath.textContent = "";
  return {
    text: Array(repeats).fill(phrase).join(" "),
    pathLength,
  };
}

function drawHeart(heart) {
  cancelAnimationFrame(heartAnimationFrame);
  elements.heartTextPath.textContent = "";
  const characters = Array.from(heart.text);
  const started = performance.now();
  function drawFrame(now) {
    const progress = Math.min((now - started) / HEART_DRAW_DURATION, 1);
    elements.heartTextPath.textContent = characters.slice(0, Math.ceil(characters.length * progress)).join("");
    if (progress < 1) heartAnimationFrame = requestAnimationFrame(drawFrame);
    else {
      elements.heartTextPath.textContent = heart.text;
      elements.heartSentence.setAttribute("textLength", String(heart.pathLength));
      elements.heartSentence.setAttribute("lengthAdjust", "spacing");
      heartAnimationFrame = 0;
    }
  }
  heartAnimationFrame = requestAnimationFrame(drawFrame);
}

function rollCounter() {
  const target = "3000";
  const settleAt = [0.58, 0.7, 0.82, 0.94];
  const started = performance.now();
  let lastScramble = 0;
  elements.counterNumber.classList.remove("is-settled");
  elements.counterNumber.classList.add("is-scrambling");
  function rollFrame(now) {
    const progress = Math.min((now - started) / COUNTER_ROLL_DURATION, 1);
    if (now - lastScramble >= 38 || progress === 1) {
      elements.counterNumber.textContent = target.split("").map((digit, index) =>
        progress >= settleAt[index] ? digit : ROLL_CHARS[Math.floor(Math.random() * ROLL_CHARS.length)]).join("");
      lastScramble = now;
    }
    if (progress < 1) counterAnimationFrame = requestAnimationFrame(rollFrame);
    else {
      elements.counterNumber.textContent = target;
      elements.counterNumber.classList.remove("is-scrambling");
      elements.counterNumber.classList.add("is-settled");
      counterAnimationFrame = 0;
    }
  }
  counterAnimationFrame = requestAnimationFrame(rollFrame);
}

function typeProposal(config) {
  const segments = [
    [elements.proposalLead, Array.from("Will you be my")],
    [elements.proposalAccent, Array.from("recursion without a base case")],
    [elements.proposalTail, Array.from(config.name ? `, ${config.name}?` : "?")],
  ];
  segments.forEach(([element]) => { element.textContent = ""; });
  const totalCharacters = segments.reduce((total, [, characters]) => total + characters.length, 0);
  const segmentPause = 110;
  const initialPause = 180;
  const characterDelay = (PROPOSAL_TYPING_DURATION - initialPause - segmentPause * (segments.length - 1))
    / (totalCharacters - segments.length);
  let segmentIndex = 0;
  let characterIndex = 0;

  function typeNextCharacter() {
    const segment = segments[segmentIndex];
    if (!segment) return;
    const [element, characters] = segment;
    element.textContent += characters[characterIndex];
    characterIndex += 1;
    if (characterIndex < characters.length) {
      schedule(typeNextCharacter, characterDelay);
    } else {
      segmentIndex += 1;
      characterIndex = 0;
      if (segmentIndex < segments.length) schedule(typeNextCharacter, segmentPause);
    }
  }

  schedule(typeNextCharacter, initialPause);
}

function schedule(callback, delay) {
  const timer = window.setTimeout(callback, delay);
  sequenceTimers.push(timer);
}

function startSequence(config) {
  if (sharedExpiresAt && Date.now() >= sharedExpiresAt) {
    showExpiredLink();
    return;
  }
  sequenceTimers.forEach(window.clearTimeout);
  sequenceTimers = [];
  stopRain();
  cancelAnimationFrame(counterAnimationFrame);
  cancelAnimationFrame(heartAnimationFrame);
  activeConfig = config;
  elements.previewButton.disabled = true;
  elements.previewButton.innerHTML = '<span aria-hidden="true">▶</span> Playing your moment';
  elements.replayButton.hidden = true;
  elements.previewHint.textContent = "A little moment is unfolding...";
  setRainDimmed(false);
  resizeRain();
  context.clearRect(0, 0, elements.rain.width, elements.rain.height);
  setStage(elements.rainCaption, "DECODING THE FEELINGS");
  playing = true;
  lastRainFrame = 0;
  animationFrame = requestAnimationFrame(drawRain);

  schedule(() => {
    setRainDimmed(true);
    setStage(elements.revealMessage, "A NOTE FOR YOU");
    elements.revealMessage.textContent = config.message;
  }, RAIN_END);

  schedule(() => {
    setStage(elements.asciiHeart, "HEART.EXE");
    drawHeart(makeHeart(config.heartText));
  }, NOTE_END);

  schedule(() => {
    setStage(elements.loveCounter, "A MESSAGE FOR YOU");
    elements.counterNumber.textContent = "0000";
    rollCounter();
  }, COUNTER_START);

  schedule(() => {
    setStage(elements.proposal, "A QUESTION FOR YOU");
    typeProposal(config);
    elements.previewHint.textContent = "Made with intention. Sent with hope.";
    elements.replayButton.hidden = false;
    elements.replayButton.textContent = "↻  Replay";
    elements.previewButton.disabled = false;
    elements.previewButton.innerHTML = '<span aria-hidden="true">▶</span> Preview the moment';
  }, PROPOSAL_START);
}

function buildShareLink() {
  clearError();
  const config = getConfig();
  if (!isValidConfig(config)) {
    showError("Add a message and heart text before making a share link.");
    return;
  }
  const created = Date.now();
  const url = new URL(window.location.href);
  url.search = new URLSearchParams({ at: String(created), data: encodeConfig(config) }).toString();
  if (url.href.length > MAX_LINK_LENGTH) {
    showError("That message makes the link too long. Try shortening it.");
    return;
  }
  elements.shareUrl.value = url.href;
  elements.shareResult.hidden = false;
  const isLocalUrl = url.protocol === "file:"
    || ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
  elements.copyStatus.textContent = isLocalUrl
    ? "To share this with someone else, host the app at a public URL first."
    : "Anyone with the link can open your animation.";
}

async function copyShareLink() {
  try {
    await navigator.clipboard.writeText(elements.shareUrl.value);
    elements.copyStatus.textContent = "Copied! Send it to someone special.";
  } catch {
    elements.shareUrl.focus();
    elements.shareUrl.select();
    const copied = document.execCommand("copy");
    elements.copyStatus.textContent = copied
      ? "Copied! Send it to someone special."
      : "Select and copy the link above to share it.";
  }
}

function showExpiredLink() {
  sequenceTimers.forEach(window.clearTimeout);
  sequenceTimers = [];
  stopRain();
  setRainDimmed(true);
  cancelAnimationFrame(counterAnimationFrame);
  cancelAnimationFrame(heartAnimationFrame);
  counterAnimationFrame = 0;
  elements.editorSection.hidden = true;
  elements.expirationNote.hidden = true;
  elements.previewHint.textContent = "This share link is no longer active.";
  elements.replayButton.hidden = true;
  elements.previewButton.hidden = true;
  setStage(elements.expiredContent, "SESSION_EXPIRED");
}

function loadSharedLink() {
  const params = new URLSearchParams(window.location.search);
  const encoded = params.get("data");
  const created = Number(params.get("at"));
  if (!encoded && !params.has("at")) return;
  document.body.classList.add("shared-view");
  if (!encoded || !Number.isSafeInteger(created) || created <= 0 || Date.now() > created + LINK_LIFETIME || created > Date.now() + 60_000) {
    showExpiredLink();
    return;
  }
  try {
    const config = decodeConfig(encoded);
    if (!isValidConfig(config)) throw new Error("Invalid shared animation configuration");
    sharedExpiresAt = created + LINK_LIFETIME;
    window.setTimeout(() => {
      if (Date.now() >= sharedExpiresAt) showExpiredLink();
    }, sharedExpiresAt - Date.now());
    elements.editorSection.hidden = true;
    elements.expirationNote.hidden = true;
    elements.previewHint.textContent = "Someone made this little moment just for you.";
    elements.replayButton.textContent = "▶  Play your surprise";
    elements.replayButton.hidden = false;
    elements.editor.addEventListener("submit", (event) => event.preventDefault());
    elements.shareButton.hidden = true;
    activeConfig = config;
    startSequence(config);
  } catch {
    showExpiredLink();
  }
}

elements.editor.addEventListener("submit", (event) => {
  event.preventDefault();
  clearError();
  const config = getConfig();
  if (!isValidConfig(config)) {
    showError("Add a message and heart text to preview your animation.");
    return;
  }
  startSequence(config);
});

elements.shareButton.addEventListener("click", buildShareLink);
elements.copyButton.addEventListener("click", copyShareLink);
elements.replayButton.addEventListener("click", () => {
  if (activeConfig) startSequence(activeConfig);
});
window.addEventListener("resize", () => {
  resizeRain();
  if (!playing) context.clearRect(0, 0, elements.rain.width, elements.rain.height);
});

resizeRain();
loadSharedLink();
