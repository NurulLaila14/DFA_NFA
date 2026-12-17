
const machineType = document.getElementById("machineType");
const fsmInput = document.getElementById("fsmInput");
const buildButton = document.getElementById("buildButton");
const diagram = document.getElementById("diagram");
const testString = document.getElementById("testString");
const result = document.getElementById("result");
const simulation = document.getElementById("simulation");

const startButton = document.getElementById("startButton");
const nextButton = document.getElementById("nextButton");
const backButton = document.getElementById("backButton");
const runButton = document.getElementById("runButton");

let machine = null;
let currentStep = 0;
let inputSymbols = [];
let history = [];
let stopped = false;

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

// =====================================
// MEMBACA DEFINISI DFA DAN NFA
// =====================================

function parseFSM() {
    const text = fsmInput.value;
    const type = machineType.value;

    const statesMatch = text.match(/Q\s*=\s*\{([^}]+)\}/);
    const alphabetMatch = text.match(/Σ\s*=\s*\{([^}]+)\}/);
    const startMatch = text.match(/q0\s*=\s*(\w+)/);
    const finalMatch = text.match(/F\s*=\s*\{([^}]*)\}/);

    if (!statesMatch || !alphabetMatch || !startMatch || !finalMatch) {
        throw new Error("Definisi FSM belum lengkap!");
    }

    const states = statesMatch[1].split(",").map(s => s.trim());
    const alphabet = alphabetMatch[1].split(",").map(s => s.trim());
    const start = startMatch[1];
    const finals = finalMatch[1]
        .split(",")
        .map(s => s.trim())
        .filter(Boolean);

    if (new Set(states).size !== states.length ||
        new Set(alphabet).size !== alphabet.length) {
        throw new Error("State dan alfabet tidak boleh duplikat!");
    }

    if (states.some(s => !/^\w+$/.test(s)) ||
        alphabet.some(s => s.length !== 1)) {
        throw new Error("Gunakan nama state sederhana dan simbol satu karakter!");
    }

    if (!states.includes(start)) {
        throw new Error("State awal tidak ditemukan!");
    }

    if (finals.some(s => !states.includes(s))) {
        throw new Error("State akhir tidak ditemukan dalam Q!");
    }

    const transitions = {};
    states.forEach(state => transitions[state] = {});

    const transitionLines = text.split(/\r?\n/).filter(line =>
        line.trim().startsWith("δ")
    );

    transitionLines.forEach(line => {
        const match = line.match(
            /δ\s*\(\s*(\w+)\s*,\s*([^,)]+)\s*\)\s*=\s*(.+?)\s*$/
        );

        if (!match) {
            throw new Error("Format transisi tidak valid: " + line);
        }

        const [, from, symbol, targetText] = match;
        const input = symbol.trim();
        const target = targetText.trim();

        if (!states.includes(from)) {
            throw new Error("State asal tidak terdaftar: " + from);
        }

        if (!alphabet.includes(input)) {
            throw new Error("Simbol tidak terdapat dalam alfabet: " + input);
        }

        if (transitions[from][input] !== undefined) {
            throw new Error("Transisi yang sama ditulis lebih dari sekali!");
        }

        let destinations;

        if (target === "∅" || target === "{}") {
            destinations = [];
        } else if (target.startsWith("{") && target.endsWith("}")) {
            destinations = target.slice(1, -1)
                .split(",")
                .map(s => s.trim())
                .filter(Boolean);
        } else {
            destinations = [target];
        }

        if (destinations.some(s => !states.includes(s))) {
            throw new Error("Tujuan transisi tidak terdaftar dalam Q!");
        }

        if (new Set(destinations).size !== destinations.length) {
            throw new Error("Tujuan transisi tidak boleh duplikat!");
        }

        if (type === "dfa" && destinations.length !== 1) {
            throw new Error("Setiap transisi DFA harus memiliki tepat satu tujuan!");
        }

        transitions[from][input] = destinations;
    });

    if (type === "dfa") {
        states.forEach(state => {
            alphabet.forEach(symbol => {
                if (transitions[state][symbol] === undefined) {
                    throw new Error(
                        `Transisi ${state} dengan simbol ${symbol} belum diisi!`
                    );
                }
            });
        });
    }

    return {
        type,
        states,
        alphabet,
        start,
        finals,
        transitions
    };
}

// =====================================
// MENGGAMBAR DIAGRAM FSM
// =====================================

function drawDiagram(activeStates = []) {
    const states = machine.states;
    const width = Math.max(600, states.length * 160 + 100);
    const height = 320;
    const positions = {};

    states.forEach((state, index) => {
        positions[state] = {
            x: 100 + index * 160,
            y: 150
        };
    });

    let html = `
    <svg viewBox="0 0 ${width} ${height}"
         width="100%"
         xmlns="http://www.w3.org/2000/svg">

        <defs>
            <marker id="arrow"
                markerWidth="10"
                markerHeight="10"
                refX="8"
                refY="4"
                orient="auto">
                <path d="M0,0 L0,8 L9,4 Z" fill="#243b63"/>
            </marker>
        </defs>
    `;

    // Panah state awal
    const initial = positions[machine.start];

    html += `
        <path
            d="M ${initial.x - 80} ${initial.y}
               L ${initial.x - 32} ${initial.y}"
            stroke="#243b63"
            stroke-width="2"
            fill="none"
            marker-end="url(#arrow)"
        />
    `;

    // Mengelompokkan transisi
    const edges = {};

    states.forEach(from => {
        Object.entries(machine.transitions[from]).forEach(
            ([symbol, destinations]) => {
                destinations.forEach(to => {
                    const key = `${from}->${to}`;

                    if (!edges[key]) {
                        edges[key] = {
                            from,
                            to,
                            symbols: []
                        };
                    }

                    edges[key].symbols.push(symbol);
                });
            }
        );
    });

    // Menggambar panah transisi
    Object.values(edges).forEach(edge => {
        const a = positions[edge.from];
        const b = positions[edge.to];
        const label = escapeHTML(edge.symbols.join(", "));

        if (edge.from === edge.to) {
            html += `
                <path
                    d="M ${a.x - 20} ${a.y - 25}
                       C ${a.x - 80} ${a.y - 110},
                         ${a.x + 80} ${a.y - 110},
                         ${a.x + 20} ${a.y - 25}"
                    fill="none"
                    stroke="#243b63"
                    stroke-width="2"
                    marker-end="url(#arrow)"
                />

                <text
                    x="${a.x}"
                    y="${a.y - 85}"
                    text-anchor="middle"
                    font-size="14"
                    fill="#243b63">
                    ${label}
                </text>
            `;
        } else {
            const direction = a.x < b.x ? 1 : -1;
            const startX = a.x + direction * 29;
            const endX = b.x - direction * 29;
            const middleX = (startX + endX) / 2;

            const curve = direction === 1 ? -55 : 55;
            const middleY = a.y + curve;

            html += `
                <path
                    d="M ${startX} ${a.y}
                       Q ${middleX} ${middleY}
                         ${endX} ${b.y}"
                    fill="none"
                    stroke="#243b63"
                    stroke-width="2"
                    marker-end="url(#arrow)"
                />

                <text
                    x="${middleX}"
                    y="${middleY - 8}"
                    text-anchor="middle"
                    font-size="14"
                    fill="#243b63">
                    ${label}
                </text>
            `;
        }
    });

    // Menggambar lingkaran state
    states.forEach(state => {
        const { x, y } = positions[state];

        const isFinal = machine.finals.includes(state);
        const isActive = activeStates.includes(state);

        const stateColor = isActive ? "#16a34a" : "#315caa";
        const stateFill = isActive ? "#d1fae5" : "#ffffff";

        html += `
            <circle
                cx="${x}"
                cy="${y}"
                r="30"
                fill="${stateFill}"
                stroke="${stateColor}"
                stroke-width="3"
            />
        `;

        // Lingkaran kedua untuk state akhir
        if (isFinal) {
            html += `
                <circle
                    cx="${x}"
                    cy="${y}"
                    r="24"
                    fill="none"
                    stroke="${stateColor}"
                    stroke-width="2"
                />
            `;
        }

        html += `
            <text
                x="${x}"
                y="${y + 5}"
                text-anchor="middle"
                font-size="14"
                font-weight="bold"
                fill="#243b63">
                ${escapeHTML(state)}
            </text>
        `;
    });

    html += "</svg>";
    diagram.innerHTML = html;
}

// =====================================
// RESET SIMULASI
// =====================================

function resetSimulation() {
    if (!machine) {
        throw new Error("Buat mesin FSM terlebih dahulu!");
    }

    inputSymbols = [...testString.value];
    currentStep = 0;
    history = [[machine.start]];
    stopped = false;

    const invalidSymbol = inputSymbols.find(
        symbol => !machine.alphabet.includes(symbol)
    );

    if (invalidSymbol !== undefined) {
        throw new Error(`Simbol "${invalidSymbol}" tidak ada dalam alfabet!`);
    }

    showSimulation();
}

// =====================================
// MENAMPILKAN PROSES SIMULASI
// =====================================

function showSimulation() {
    const activeStates = history[currentStep] || [];

    drawDiagram(activeStates);

    simulation.innerHTML = `
        <h3>Proses Simulasi</h3>
        <p>String: ${escapeHTML(inputSymbols.join("")) || "(kosong)"}</p>
        <p>Simbol dibaca: ${currentStep} / ${inputSymbols.length}</p>
        <p>State aktif:
            <strong>${activeStates.map(escapeHTML).join(", ") || "Tidak ada"}</strong>
        </p>
        <p>Jalur state:
            ${history.map(states =>
                "{" + states.map(escapeHTML).join(", ") + "}"
            ).join(" → ")}
        </p>
    `;

    if (stopped || activeStates.length === 0) {
        result.innerHTML = "<h3 style='color:red'>REJECTED</h3>";
    } else if (currentStep === inputSymbols.length) {
        const accepted = activeStates.some(state =>
            machine.finals.includes(state)
        );

        result.innerHTML = accepted
            ? "<h3 style='color:green'>ACCEPTED</h3>"
            : "<h3 style='color:red'>REJECTED</h3>";
    } else {
        result.innerHTML = "<p>Simulasi sedang berjalan...</p>";
    }
}

// =====================================
// LANGKAH SELANJUTNYA
// =====================================

function stepForward() {
    if (!machine || stopped || currentStep >= inputSymbols.length) return;

    const currentStates = history[currentStep];
    const symbol = inputSymbols[currentStep];
    const nextStates = new Set();

    currentStates.forEach(state => {
        const destinations = machine.transitions[state][symbol] || [];

        destinations.forEach(destination => {
            nextStates.add(destination);
        });
    });

    currentStep++;
    history = history.slice(0, currentStep);
    history.push([...nextStates]);

    stopped = nextStates.size === 0;

    showSimulation();
}

// =====================================
// TOMBOL BUAT MESIN FSM
// =====================================

buildButton.addEventListener("click", () => {
    try {
        machine = parseFSM();

        currentStep = 0;
        history = [[machine.start]];
        stopped = false;

        drawDiagram([machine.start]);

        result.innerHTML = `
            <strong>Mesin ${machine.type.toUpperCase()} berhasil dibuat!</strong>
        `;

        simulation.innerHTML =
            "Masukkan string dan klik Start / Reset.";

    } catch (error) {
        machine = null;

        diagram.innerHTML = "<p>Diagram belum tersedia.</p>";
        result.innerHTML = escapeHTML(error.message);
        simulation.innerHTML = "Periksa kembali definisi FSM.";
    }
});

// =====================================
// TOMBOL START / RESET
// =====================================

startButton.addEventListener("click", () => {
    try {
        resetSimulation();
    } catch (error) {
        result.innerHTML = escapeHTML(error.message);
    }
});

// =====================================
// TOMBOL STEP FORWARD
// =====================================

nextButton.addEventListener("click", stepForward);

// =====================================
// TOMBOL STEP BACKWARD
// =====================================

backButton.addEventListener("click", () => {
    if (!machine || currentStep <= 0) return;

    currentStep--;
    stopped = false;

    showSimulation();
});

// =====================================
// TOMBOL RUN ALL
// =====================================

runButton.addEventListener("click", () => {
    try {
        resetSimulation();

        while (currentStep < inputSymbols.length && !stopped) {
            stepForward();
        }
    } catch (error) {
        result.innerHTML = escapeHTML(error.message);
    }
});
