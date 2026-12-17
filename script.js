const machineType = document.getElementById("machineType");
const fsmInput = document.getElementById("fsmInput");
const buildButton = document.getElementById("buildButton");
const diagram = document.getElementById("diagram");
const testString = document.getElementById("testString");
const result = document.getElementById("result");
const simulation = document.getElementById("simulation");

let machine = null;

function parseFSM() {
    const text = fsmInput.value;

    const statesMatch = text.match(/Q\s*=\s*\{([^}]+)\}/);
    const alphabetMatch = text.match(/Σ\s*=\s*\{([^}]+)\}/);
    const startMatch = text.match(/q0\s*=\s*(\w+)/);
    const finalMatch = text.match(/F\s*=\s*\{([^}]+)\}/);

    if (!statesMatch || !alphabetMatch || !startMatch || !finalMatch) {
        throw new Error("Format definisi FSM belum lengkap!");
    }

    const states = statesMatch[1].split(",").map(s => s.trim());
    const alphabet = alphabetMatch[1].split(",").map(s => s.trim());
    const start = startMatch[1].trim();
    const finals = finalMatch[1].split(",").map(s => s.trim());

    const transitions = {};

    const lines = text.split("\n");

    lines.forEach(line => {
        const match = line.match(
            /δ\(\s*(\w+)\s*,\s*([01])\s*\)\s*=\s*(\w+)/
        );

        if (match) {
            const [, from, symbol, to] = match;

            if (!transitions[from]) {
                transitions[from] = {};
            }

            transitions[from][symbol] = to;
        }
    });

    if (!states.includes(start) ||
        finals.some(state => !states.includes(state))) {
        throw new Error("State awal atau state akhir tidak valid!");
    }

    return {
        states,
        alphabet,
        start,
        finals,
        transitions
    };
}

function drawDiagram() {
    const states = machine.states;
    const transitions = machine.transitions;

    let html = `
        <svg viewBox="0 0 600 220"
             width="100%"
             style="max-width:600px">
    `;

    const positions = {};

    states.forEach((state, index) => {
        positions[state] = {
            x: 120 + index * 350,
            y: 110
        };
    });

    // Panah state awal
    const startPosition = positions[machine.start];

    html += `
        <path d="M ${startPosition.x - 90} ${startPosition.y}
                 L ${startPosition.x - 38} ${startPosition.y}"
              stroke="#243b63" stroke-width="2"
              fill="none" marker-end="url(#arrow)"/>
    `;

    // Definisi panah
    html += `
        <defs>
            <marker id="arrow" markerWidth="8" markerHeight="8"
                refX="7" refY="3" orient="auto">
                <path d="M0,0 L0,6 L7,3 Z" fill="#243b63"/>
            </marker>
        </defs>
    `;

    // Transisi antar state
    Object.entries(transitions).forEach(([from, symbols]) => {
        Object.entries(symbols).forEach(([symbol, to]) => {
            const a = positions[from];
            const b = positions[to];

            if (!a || !b) return;

            if (from === to) {
                html += `
                    <path d="M ${a.x - 15} ${a.y - 25}
                             Q ${a.x} ${a.y - 85}
                               ${a.x + 15} ${a.y - 25}"
                          fill="none" stroke="#243b63"
                          stroke-width="2"
                          marker-end="url(#arrow)"/>
                    <text x="${a.x}" y="${a.y - 65}"
                          text-anchor="middle"
                          fill="#243b63">${symbol}</text>
                `;
            } else {
                html += `
                    <path d="M ${a.x + 30} ${a.y}
                             L ${b.x - 30} ${b.y}"
                          fill="none" stroke="#243b63"
                          stroke-width="2"
                          marker-end="url(#arrow)"/>
                    <text x="${(a.x + b.x) / 2}"
                          y="${a.y - 12}"
                          text-anchor="middle"
                          fill="#243b63">${symbol}</text>
                `;
            }
        });
    });

    // Gambar state
    states.forEach(state => {
        const {x, y} = positions[state];
        const isFinal = machine.finals.includes(state);

        html += `
            <circle cx="${x}" cy="${y}" r="30"
                fill="#ffffff" stroke="#315caa"
                stroke-width="2"/>
        `;

        if (isFinal) {
            html += `
                <circle cx="${x}" cy="${y}" r="24"
                    fill="none" stroke="#315caa"
                    stroke-width="2"/>
            `;
        }

        html += `
            <text x="${x}" y="${y + 5}"
                text-anchor="middle"
                font-size="14"
                fill="#243b63">${state}</text>
        `;
    });

    html += "</svg>";

    diagram.innerHTML = html;
}

buildButton.addEventListener("click", () => {
    try {
        machine = parseFSM();
        drawDiagram();

        result.innerHTML =
            "<strong>Mesin FSM berhasil dibuat!</strong>";

        simulation.innerHTML =
            "Silakan masukkan string untuk diuji.";

    } catch (error) {
        diagram.innerHTML = "<p>Diagram belum tersedia.</p>";
        result.innerHTML = error.message;
    }
});

let currentStep = 0;
let currentState = null;
let inputSymbols = [];

function simulateDFA() {
    if (!machine) {
        alert("Buat mesin FSM terlebih dahulu!");
        return;
    }

    const input = testString.value.trim();

    inputSymbols = input.split("");
    currentStep = 0;
    currentState = machine.start;

    showSimulation();
}

function showSimulation() {
    let state = machine.start;
    let history = [state];

    for (let i = 0; i < currentStep; i++) {
        const symbol = inputSymbols[i];

        state = machine.transitions[state]?.[symbol];

        if (!state) {
            break;
        }

        history.push(state);
    }

    currentState = state;

    let html = `<h3>Proses Simulasi</h3>`;
    html += `<p>String: ${inputSymbols.join("")}</p>`;
    html += `<p>Posisi: ${currentStep} / ${inputSymbols.length}</p>`;
    html += `<p>Jalur State: ${history.join(" → ")}</p>`;

    if (currentStep === inputSymbols.length) {
        const accepted = machine.finals.includes(currentState);

        result.innerHTML = accepted
            ? "<h3 style='color:green'>ACCEPTED</h3>"
            : "<h3 style='color:red'>REJECTED</h3>";

    } else {
        result.innerHTML = "<p>Simulasi sedang berjalan...</p>";
    }

    simulation.innerHTML = html;
}

document.getElementById("startButton").addEventListener("click", simulateDFA);

document.getElementById("nextButton").addEventListener("click", () => {
    if (!machine || currentStep >= inputSymbols.length) return;

    currentStep++;
    showSimulation();
});

document.getElementById("backButton").addEventListener("click", () => {
    if (!machine || currentStep <= 0) return;

    currentStep--;
    showSimulation();
});

document.getElementById("runButton").addEventListener("click", () => {
    if (!machine) return;

    simulateDFA();

    currentStep = inputSymbols.length;
    showSimulation();
});

