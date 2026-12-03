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

// Pass files launched from Windows to the upstream viewer.
if ("launchQueue" in window) {
  const ready = new Promise(resolve => {
    document.addEventListener(
      "webviewerloaded",
      () => resolve(window.PDFViewerApplication),
      { once: true }
    );
  });

  let latestLaunch = 0;
  window.launchQueue.setConsumer(async ({ files }) => {
    if (!files?.length) return;
    const launch = ++latestLaunch;
    let file;
    try {
      file = await files[0].getFile();
    } catch (error) {
      if (launch === latestLaunch) {
        console.warn("Launched PDF is unavailable:", error);
        window.alert("Could not open the selected PDF. Check that the file is still available and try again.");
      }
      return;
    }
    const app = await ready;
    await app.initializedPromise;
    if (launch !== latestLaunch) return;
    app.eventBus.dispatch("fileinputchange", {
      source: window,
      fileInput: { files: [file] },
    });
  });
}
