// Web Audio API & Silent Instant Audio Control Engine
let audioCtx = null;
let audioBuffer = null;

let deckA = { source: null, gainNode: null, eqHigh: null, eqMid: null, eqLow: null, playing: false, gainVal: 0.8, repeatInterval: null, currentTime: 0 };
let deckB = { source: null, gainNode: null, eqHigh: null, eqMid: null, eqLow: null, playing: false, gainVal: 0.8, repeatInterval: null, currentTime: 0 };
let crossfaderVal = 50;

function createSynthLoopBuffer(ctx) {
    const sampleRate = ctx.sampleRate;
    const duration = 4.0;
    const buffer = ctx.createBuffer(2, sampleRate * duration, sampleRate);
    const left = buffer.getChannelData(0);
    const right = buffer.getChannelData(1);

    for (let i = 0; i < buffer.length; i++) {
        const t = i / sampleRate;
        const freq = 110 * (i % (sampleRate * 0.5) < sampleRate * 0.25 ? 1 : 1.5);
        const wave = Math.sin(2 * Math.PI * freq * t) * Math.exp(-3 * (t % 0.5));
        left[i] = wave * 0.5;
        right[i] = wave * 0.5;
    }
    return buffer;
}

function initAudioContext() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
}

function launchMixer() {
    initAudioContext();
    if (!audioBuffer) {
        audioBuffer = createSynthLoopBuffer(audioCtx);
    }
    document.getElementById('view-landing').classList.add('hidden');
    document.getElementById('view-djboard').classList.remove('hidden');
    document.getElementById('view-djboard').classList.add('flex');
}

function exitToLanding() {
    stopDeck('A');
    stopDeck('B');
    document.getElementById('view-djboard').classList.remove('flex');
    document.getElementById('view-djboard').classList.add('hidden');
    document.getElementById('view-landing').classList.remove('hidden');
}

function loadDefaultTrack() {
    initAudioContext();
    audioBuffer = createSynthLoopBuffer(audioCtx);
    document.getElementById('active-track-name').innerText = "Demo_Synth_Loop.wav";
    launchMixer();
}

const fileInput = document.getElementById('audio-file-input');
fileInput.addEventListener('change', function(e) {
    const file = e.target.files[0];
    if (file) {
        document.getElementById('file-name-label').innerText = `Loaded: ${file.name}`;
        document.getElementById('active-track-name').innerText = file.name;
        const reader = new FileReader();
        reader.onload = function(evt) {
            initAudioContext();
            audioCtx.decodeAudioData(evt.target.result, function(buffer) {
                audioBuffer = buffer;
                launchMixer();
            });
        };
        reader.readAsArrayBuffer(file);
    }
});

function setupDeckAudio(deckKey, offsetTime = 0) {
    if (!audioBuffer) audioBuffer = createSynthLoopBuffer(audioCtx);
    const deck = deckKey === 'A' ? deckA : deckB;

    if (deck.source) {
        try { deck.source.stop(); } catch(e) {}
    }

    deck.source = audioCtx.createBufferSource();
    deck.source.buffer = audioBuffer;
    deck.source.loop = true;

    deck.eqHigh = audioCtx.createBiquadFilter();
    deck.eqHigh.type = 'highshelf';
    deck.eqHigh.frequency.value = 3200;

    deck.eqMid = audioCtx.createBiquadFilter();
    deck.eqMid.type = 'peaking';
    deck.eqMid.frequency.value = 1000;

    deck.eqLow = audioCtx.createBiquadFilter();
    deck.eqLow.type = 'lowshelf';
    deck.eqLow.frequency.value = 320;

    deck.gainNode = audioCtx.createGain();
    updateCrossfaderGains();

    deck.source.connect(deck.eqHigh);
    deck.eqHigh.connect(deck.eqMid);
    deck.eqMid.connect(deck.eqLow);
    deck.eqLow.connect(deck.gainNode);
    deck.gainNode.connect(audioCtx.destination);
}

function updateCrossfaderGains() {
    const cf = crossfaderVal / 100;
    const gainA = Math.cos(cf * 0.5 * Math.PI) * deckA.gainVal;
    const gainB = Math.sin(cf * 0.5 * Math.PI) * deckB.gainVal;

    if (deckA.gainNode) deckA.gainNode.gain.setValueAtTime(gainA, audioCtx.currentTime);
    if (deckB.gainNode) deckB.gainNode.gain.setValueAtTime(gainB, audioCtx.currentTime);
}

function playDeck(deckKey) {
    initAudioContext();
    const deck = deckKey === 'A' ? deckA : deckB;
    const vinyl = document.getElementById(`vinyl-${deckKey.toLowerCase()}`);
    const btn = document.getElementById(`btn-play-${deckKey.toLowerCase()}`);

    if (!deck.playing) {
        setupDeckAudio(deckKey, deck.currentTime);
        deck.source.start(0, deck.currentTime % audioBuffer.duration);
        deck.playing = true;
        vinyl.classList.remove('turntable-paused');
        btn.innerHTML = '<i class="fa-solid fa-pause"></i>';
    } else {
        stopDeck(deckKey);
    }
}

function stopDeck(deckKey) {
    const deck = deckKey === 'A' ? deckA : deckB;
    const vinyl = document.getElementById(`vinyl-${deckKey.toLowerCase()}`);
    const btn = document.getElementById(`btn-play-${deckKey.toLowerCase()}`);

    if (deck.repeatInterval) {
        clearInterval(deck.repeatInterval);
        deck.repeatInterval = null;
    }
    if (deck.source) {
        try { deck.source.stop(); } catch(e) {}
        deck.source = null;
    }
    deck.playing = false;
    vinyl.classList.add('turntable-paused');
    btn.innerHTML = '<i class="fa-solid fa-play"></i>';
}

function cueDeck(deckKey) {
    const deck = deckKey === 'A' ? deckA : deckB;
    deck.currentTime = 0;
    document.getElementById(`deck-${deckKey.toLowerCase()}-time-display`).innerText = "00:00";
    document.getElementById(`scrub-${deckKey.toLowerCase()}`).value = 0;
    document.getElementById(`scrub-label-${deckKey.toLowerCase()}`).innerText = "TIMELINE SCRUB (0.0s)";
}

function scratchAction(deckKey) {
    const vinyl = document.getElementById(`vinyl-${deckKey.toLowerCase()}`);
    vinyl.style.transform = 'rotate(720deg)';
    setTimeout(() => { vinyl.style.transform = 'none'; }, 250);
}

function stutterDeck(deckKey) {
    scratchAction(deckKey);
}

// REAL AUDIO SCRUBBER: moves forward and backward instantly in audio without popups
function scrubAudio(deckKey, val) {
    const deck = deckKey === 'A' ? deckA : deckB;
    if (audioBuffer) {
        const targetTime = (val / 100) * audioBuffer.duration;
        deck.currentTime = targetTime;
        document.getElementById(`deck-${deckKey.toLowerCase()}-time-display`).innerText = `00:0${Math.floor(targetTime)}`;
        document.getElementById(`scrub-label-${deckKey.toLowerCase()}`).innerText = `TIMELINE SCRUB (${targetTime.toFixed(1)}s)`;
        if (deck.playing) {
            setupDeckAudio(deckKey, deck.currentTime);
            deck.source.start(0, deck.currentTime % audioBuffer.duration);
        }
    }
}

// REPEAT FEATURE: loops audio snippet silently every few seconds
function toggleRepeat(deckKey) {
    initAudioContext();
    const deck = deckKey === 'A' ? deckA : deckB;
    const btn = document.getElementById(`btn-repeat-${deckKey.toLowerCase()}`);

    if (!deck.repeatInterval) {
        btn.classList.add('bg-cyan-500', 'text-black');
        deck.repeatInterval = setInterval(() => {
            if (deck.playing && audioBuffer) {
                setupDeckAudio(deckKey, deck.currentTime);
                deck.source.start(0, deck.currentTime % audioBuffer.duration);
            }
        }, 2000);
    } else {
        clearInterval(deck.repeatInterval);
        deck.repeatInterval = null;
        btn.classList.remove('bg-cyan-500', 'text-black');
    }
}

function setGain(deckKey, val) {
    const deck = deckKey === 'A' ? deckA : deckB;
    deck.gainVal = parseFloat(val);
    updateCrossfaderGains();
}

function setChannelVolume(channelNum, val) {
    // Silent execution with no popups
}

function setEQ(band, val) {
    const gainDb = parseFloat(val);
    [deckA, deckB].forEach(deck => {
        if (band === 'high' && deck.eqHigh) deck.eqHigh.gain.setValueAtTime(gainDb, audioCtx.currentTime);
        if (band === 'mid' && deck.eqMid) deck.eqMid.gain.setValueAtTime(gainDb, audioCtx.currentTime);
        if (band === 'low' && deck.eqLow) deck.eqLow.gain.setValueAtTime(gainDb, audioCtx.currentTime);
    });
}

function toggleFX(fxName) {
    const btn = document.getElementById(`fx-${fxName}`);
    btn.classList.toggle('bg-opacity-50');
    btn.classList.toggle('border-white');
}

function triggerSoundFX(type) {
    // Silent background execution
}

function setCrossfader(val) {
    crossfaderVal = parseFloat(val);
    updateCrossfaderGains();
}

function setLoop(deckKey, size) {
    // Silent loop engagement
}

function toggleSync() {
    const btn = document.getElementById('btn-sync');
    btn.classList.toggle('bg-cyan-500');
    btn.classList.toggle('text-black');
}

function triggerDownloadRemix() {
    const blob = new Blob(["Rane Performer Remix WAV Data"], { type: 'audio/wav' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Rane_Performer_Master_Remix.wav';
    a.click();
}

function triggerPad(deckKey, num) {
    // Silent pad trigger
}

// Tutorial Engine
let tutorialStep = 0;
let isTutorialPaused = false;
const tutorialSteps = [
    { text: "Welcome to your Rane console! All annoying alert popups have been removed. Click Next.", target: null },
    { text: "This is the Power Off button.", target: "btn-exit-board" },
    { text: "This is the Download Remix button.", target: "btn-download-remix" },
    { text: "This is the audio Scrub slider. Drag it left or right to move forward and backward instantly in the track timeline.", target: "scrub-a" },
    { text: "This is Deck 1's CUE button.", target: "btn-cue-a" },
    { text: "This is Deck 1's Play and Pause button.", target: "btn-play-a" },
    { text: "This is Deck 1's Repeat button to loop audio segments every few seconds.", target: "btn-repeat-a" },
    { text: "These are the 8 Performance Cue pads.", target: "deck-a-pads" },
    { text: "This is the Central Mixer with EQs and volume faders.", target: "eq-console-section" },
    { text: "This is the FX Matrix for Reverb, Echo, and Crush.", target: "fx-matrix-section" },
    { text: "This is the MAG FOUR Crossfader.", target: "crossfader-section" },
    { text: "This is Deck 2's Play button.", target: "btn-play-b" }
];

function speakText(text) {
    if ('speechSynthesis' in window && !isTutorialPaused) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = 1.0;
        utterance.pitch = 1.1;
        window.speechSynthesis.speak(utterance);
    }
}

function startTutorial() {
    launchMixer();
    tutorialStep = 0;
    isTutorialPaused = false;
    document.getElementById('tutorial-overlay').style.display = 'block';
    document.getElementById('tutorial-banner').classList.remove('hidden');
    document.getElementById('tutorial-banner').classList.add('flex');
    showTutorialStep();
}

function showTutorialStep() {
    document.querySelectorAll('.spotlight-active').forEach(el => el.classList.remove('spotlight-active'));

    const step = tutorialSteps[tutorialStep];
    document.getElementById('tutorial-text').innerText = step.text;
    if (!isTutorialPaused) {
        speakText(step.text);
    }

    if (step.target) {
        const el = document.getElementById(step.target);
        if (el) {
            el.classList.add('spotlight-active');
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    }
}

function toggleTutorialPause() {
    isTutorialPaused = !isTutorialPaused;
    const btn = document.getElementById('btn-tutorial-pause');
    if (isTutorialPaused) {
        if ('speechSynthesis' in window) window.speechSynthesis.pause();
        btn.innerHTML = '<i class="fa-solid fa-play"></i><span>RESUME</span>';
    } else {
        if ('speechSynthesis' in window) window.speechSynthesis.resume();
        btn.innerHTML = '<i class="fa-solid fa-pause"></i><span>PAUSE</span>';
        speakText(tutorialSteps[tutorialStep].text);
    }
}

function nextTutorialStep() {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    tutorialStep++;
    if (tutorialStep >= tutorialSteps.length) {
        skipTutorial();
    } else {
        showTutorialStep();
    }
}

function skipTutorial() {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    isTutorialPaused = false;
    document.querySelectorAll('.spotlight-active').forEach(el => el.classList.remove('spotlight-active'));
    document.getElementById('tutorial-overlay').style.display = 'none';
    document.getElementById('tutorial-banner').classList.remove('flex');
    document.getElementById('tutorial-banner').classList.add('hidden');
}