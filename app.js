// Configure PDF.js colors before the viewer starts.
try {
  const key = "pdfjs.preferences";
  const saved = JSON.parse(localStorage.getItem(key) || "{}");
  localStorage.setItem(key, JSON.stringify({
    ...saved,
    forcePageColors: true,
    pageColorsBackground: "#34363b",
    pageColorsForeground: "#bdc1c8",
  }));
  document.documentElement.classList.add("native-page-colors");
} catch (error) {
  console.warn("PDF.js color preferences unavailable:", error);
}

const viewerReady = new Promise(resolve => {
  document.addEventListener(
    "webviewerloaded",
    () => resolve(window.PDFViewerApplication),
    { once: true }
  );
}).then(async app => {
  await app.initializedPromise;
  return app;
});

function openLocalFile(app, file) {
  app.eventBus.dispatch("fileinputchange", {
    source: window,
    fileInput: { files: [file] },
  });
}

// PDF.js handles drops with a PDF MIME type. Some systems omit the type.
viewerReady.then(app => {
  const container = app.appConfig.mainContainer;
  container.addEventListener("dragover", event => {
    const transfer = event.dataTransfer;
    if (event.defaultPrevented || !transfer) return;
    // The file name is available only on drop.
    if (Array.from(transfer.items).some(item => item.kind === "file" && !item.type)) {
      transfer.dropEffect = "copy";
      event.preventDefault();
    }
  });
  container.addEventListener("drop", event => {
    const file = event.dataTransfer?.files[0];
    if (event.defaultPrevented || !file || file.type || !/\.pdf$/i.test(file.name)) return;
    event.preventDefault();
    openLocalFile(app, file);
  });
});

// Pass files launched from Windows to the upstream viewer.
if ("launchQueue" in window) {
  window.launchQueue.setConsumer(async ({ files }) => {
    if (!files?.length) return;
    const file = await files[0].getFile();
    openLocalFile(await viewerReady, file);
  });
}
