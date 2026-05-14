const fs = require("fs");
const path = require("path");
const vm = require("vm");

global.CONFIG = {
  version: "1.1.0",
  paths: { reportFilePrefix: "mzp_report" },
};
global.Logger = {
  log() {},
};
global.window = global;

const exportPath = path.join(__dirname, "../js/export.js");
const exportCode =
  fs.readFileSync(exportPath, "utf8") +
  "\nglobal.__Exporter = Exporter;";
vm.runInThisContext(exportCode, { filename: exportPath });
const Exporter = global.__Exporter;

const sampleData = {
  task: "Розпізнавання кольорів",
  params: {
    kohNeurons: 6,
    learningRateKohonen: 0.3,
    learningRateGrossberg: 0.1,
    maxEpochs: 100,
  },
  stats: {
    inputSize: 3,
    outputSize: 6,
    kohNeurons: 6,
    trained: true,
  },
  trainResult: {
    finalWeightsKoh: [[0.1, 0.2, 0.3]],
    finalWeightsGross: [[1, 0, 0, 0, 0, 0]],
    errors: [0.5, 0.1, 0.05],
  },
  testHistory: [
    {
      time: "12:00:00",
      rgbLabel: "rgb(230, 25, 25)",
      colorName: "червоний",
      confidence: "92.0%",
      input: "0.902, 0.098, 0.098",
      output: "0.9, 0.1, 0.0, 0.0, 0.0, 0.0",
    },
  ],
  experiments: [{ label: "lrK=0.3, lrG=0.1, n=6", finalError: 0.05 }],
  logs: [{ level: "INFO", message: "test" }],
};

const C = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  green: "\x1b[32m",
  red: "\x1b[31m",
  cyan: "\x1b[36m",
  dim: "\x1b[2m",
};

const SUITE = [
  {
    group: "buildReportPayload",
    tests: [
      {
        name: "повертає meta.appVersion",
        run: () =>
          Exporter.buildReportPayload(sampleData).meta.appVersion === "1.1.0",
      },
      {
        name: "містить ваги та історію тестів",
        run: () => {
          const p = Exporter.buildReportPayload(sampleData);
          return (
            p.weights.kohonen.length === 1 &&
            p.tests.length === 1 &&
            p.training.finalError === 0.05
          );
        },
      },
    ],
  },
  {
    group: "buildCsvReport",
    tests: [
      {
        name: "починається з BOM UTF-8",
        run: () => Exporter.buildCsvReport(sampleData).charCodeAt(0) === 0xfeff,
      },
      {
        name: "містить заголовок історії тестів",
        run: () =>
          Exporter.buildCsvReport(sampleData).includes("Історія тестів"),
      },
      {
        name: "містить рядок тесту з rgb",
        run: () =>
          Exporter.buildCsvReport(sampleData).includes("rgb(230, 25, 25)"),
      },
      {
        name: "екранує значення з лапками",
        run: () => {
          const data = {
            ...sampleData,
            experiments: [
              { label: 'lrK=0.3; "special"', finalError: 0.05 },
            ],
          };
          return Exporter.buildCsvReport(data).includes('""special""');
        },
      },
    ],
  },
  {
    group: "export guards",
    tests: [
      {
        name: "exportJSON без trainResult → false",
        run: () => Exporter.exportJSON({}) === false,
      },
      {
        name: "exportCSV без trainResult → false",
        run: () => Exporter.exportCSV(null) === false,
      },
    ],
  },
];

const flatTests = SUITE.flatMap((g) => g.tests.map((t) => ({ ...t, group: g.group })));
const total = flatTests.length;

function progressBar(done, width = 28) {
  const filled = Math.round((done / total) * width);
  const bar = "█".repeat(filled) + "░".repeat(width - filled);
  const pct = Math.round((done / total) * 100);
  return `${C.cyan}[${bar}]${C.reset} ${C.bold}${pct}%${C.reset} (${done}/${total})`;
}

function runSuite() {
  let passed = 0;
  let failed = 0;
  let index = 0;

  console.log("");
  console.log(`${C.bold}Unit tests: Exporter (export.js)${C.reset}`);
  console.log(`${C.dim}Модуль: js/export.js${C.reset}`);
  console.log("");

  for (const { group, tests } of SUITE) {
    console.log(`${C.cyan}▸ ${group}${C.reset}`);
    for (const test of tests) {
      index += 1;
      let ok = false;
      try {
        ok = Boolean(test.run());
      } catch (_) {
        ok = false;
      }

      if (ok) passed += 1;
      else failed += 1;

      const status = ok ? `${C.green}PASS${C.reset}` : `${C.red}FAIL${C.reset}`;
      const counter = `${C.dim}[${String(index).padStart(2, " ")}/${total}]${C.reset}`;
      console.log(`  ${counter} ${status}  ${test.name}`);
      console.log(`  ${progressBar(index)}`);
    }
    console.log("");
  }

  console.log("─".repeat(48));
  if (failed === 0) {
    console.log(`${C.green}${C.bold}✔ Усі тести пройшли${C.reset}  (${passed}/${total})`);
  } else {
    console.log(
      `${C.red}${C.bold}✘ Є помилки${C.reset}  ${C.green}пройшло: ${passed}${C.reset}, ${C.red}завалено: ${failed}${C.reset}`,
    );
  }
  console.log("");
  process.exit(failed > 0 ? 1 : 0);
}

runSuite();
