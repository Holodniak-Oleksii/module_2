const Exporter = (() => {
  function _timestamp() {
    return new Date().toISOString().slice(0, 19).replace(/[:]/g, "-");
  }

  function _downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function _escapeCsv(value) {
    const text = value == null ? "" : String(value);
    if (/[;"\n\r]/.test(text)) {
      return `"${text.replace(/"/g, '""')}"`;
    }
    return text;
  }

  function _csvRow(cells) {
    return cells.map(_escapeCsv).join(";");
  }

  function buildReportPayload(reportData) {
    const {
      task,
      params,
      stats,
      trainResult,
      testHistory,
      experiments,
      logs,
    } = reportData;

    return {
      meta: {
        appVersion: CONFIG.version,
        exportedAt: new Date().toISOString(),
        task: task || "Розпізнавання кольорів",
        format: "json",
      },
      parameters: {
        kohNeurons: params.kohNeurons,
        learningRateKohonen: params.learningRateKohonen,
        learningRateGrossberg: params.learningRateGrossberg,
        maxEpochs: params.maxEpochs,
        inputSize: stats.inputSize,
        outputSize: stats.outputSize,
        trained: stats.trained,
      },
      weights: {
        kohonen: trainResult.finalWeightsKoh,
        grossberg: trainResult.finalWeightsGross,
      },
      training: {
        errors: trainResult.errors,
        finalError: trainResult.errors.at(-1) ?? null,
        epochsCompleted: trainResult.errors.length,
      },
      tests: testHistory || [],
      experiments: experiments || [],
      logs: logs || [],
    };
  }

  function buildCsvReport(reportData) {
    const payload = buildReportPayload(reportData);
    const lines = [];

    lines.push(_csvRow(["Розділ", "Поле", "Значення"]));
    lines.push(_csvRow(["Мета", "Версія", payload.meta.appVersion]));
    lines.push(_csvRow(["Мета", "Дата експорту", payload.meta.exportedAt]));
    lines.push(_csvRow(["Мета", "Задача", payload.meta.task]));

    Object.entries(payload.parameters).forEach(([key, value]) => {
      lines.push(_csvRow(["Параметри", key, value]));
    });

    lines.push(
      _csvRow([
        "Навчання",
        "Фінальна MSE",
        payload.training.finalError ?? "",
      ]),
    );
    lines.push(
      _csvRow([
        "Навчання",
        "Епох завершено",
        payload.training.epochsCompleted,
      ]),
    );

    lines.push("");
    lines.push(_csvRow(["Історія тестів"]));
    lines.push(
      _csvRow(["#", "Час", "RGB", "Колір", "Впевненість", "Вхід", "Вихід"]),
    );

    if (payload.tests.length) {
      payload.tests.forEach((row, i) => {
        lines.push(
          _csvRow([
            i + 1,
            row.time,
            row.rgbLabel,
            row.colorName,
            row.confidence,
            row.input || "",
            row.output || "",
          ]),
        );
      });
    } else {
      lines.push(_csvRow(["—", "Немає тестових запитів"]));
    }

    lines.push("");
    lines.push(_csvRow(["Порівняння експериментів"]));
    lines.push(_csvRow(["Мітка", "Фінальна MSE"]));

    if (payload.experiments.length) {
      payload.experiments.forEach((exp) => {
        lines.push(_csvRow([exp.label, exp.finalError ?? ""]));
      });
    } else {
      lines.push(_csvRow(["—", "Немає даних"]));
    }

    return `\uFEFF${lines.join("\r\n")}`;
  }

  function exportJSON(reportData) {
    if (!reportData?.trainResult) {
      Logger.log("Немає даних для експорту — мережа не навчена", "WARN");
      return false;
    }

    const payload = buildReportPayload(reportData);
    payload.meta.format = "json";

    const prefix = CONFIG.paths?.reportFilePrefix ?? "mzp_report";
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    _downloadBlob(blob, `${prefix}_v${CONFIG.version}_${_timestamp()}.json`);
    Logger.log("Звіт JSON успішно завантажено", "INFO");
    return true;
  }

  function exportCSV(reportData) {
    if (!reportData?.trainResult) {
      Logger.log("Немає даних для експорту CSV — мережа не навчена", "WARN");
      return false;
    }

    const prefix = CONFIG.paths?.reportFilePrefix ?? "mzp_report";
    const blob = new Blob([buildCsvReport(reportData)], {
      type: "text/csv;charset=utf-8",
    });
    _downloadBlob(blob, `${prefix}_v${CONFIG.version}_${_timestamp()}.csv`);
    Logger.log("Звіт CSV успішно завантажено", "INFO");
    return true;
  }

  function exportLog() {
    Logger.downloadLog();
  }

  return {
    buildReportPayload,
    buildCsvReport,
    exportJSON,
    exportCSV,
    exportLog,
  };
})();

window.Exporter = Exporter;
