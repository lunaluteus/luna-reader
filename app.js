// Configure PDF.js colors before the viewer starts.
try {
  const key = "pdfjs.preferences";
  const stored = localStorage.getItem(key);
  let saved = {};
  try {
    saved = JSON.parse(stored || "{}");
  } catch {
    // Start with fresh preferences if the saved JSON is malformed.
  }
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

// Pass files launched from Windows to the upstream viewer.
if ("launchQueue" in window) {
  let latestOpen = 0;
  const ready = new Promise(resolve => {
    document.addEventListener(
      "webviewerloaded",
      () => resolve(window.PDFViewerApplication),
      { once: true }
    );
  }).then(async app => {
    await app.initializedPromise;
    app.eventBus.on("fileinputchange", ({ source, fileInput }) => {
      // A file picked or dropped in the viewer supersedes pending system launches.
      if (source !== window && fileInput?.files?.length) latestOpen += 1;
    });
    return app;
  });

  window.launchQueue.setConsumer(async ({ files }) => {
    if (!files?.length) return;
    const launch = ++latestOpen;
    let file;
    try {
      file = await files[0].getFile();
    } catch (error) {
      if (launch === latestOpen) {
        console.warn("Launched PDF is unavailable:", error);
        window.alert("Could not open the selected PDF. Check that the file is still available and try again.");
      }
      return;
    }
    const app = await ready;
    if (launch !== latestOpen) return;
    app.eventBus.dispatch("fileinputchange", {
      source: window,
      fileInput: { files: [file] },
    });
  });
}
