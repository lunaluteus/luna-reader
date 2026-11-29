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

let latestOpen = 0;
const viewerReady = new Promise(resolve => {
  document.addEventListener(
    "webviewerloaded",
    () => resolve(window.PDFViewerApplication),
    { once: true }
  );
}).then(async app => {
  await app.initializedPromise;
  if ("launchQueue" in window) {
    app.eventBus.on("fileinputchange", ({ source, fileInput }) => {
      // A file picked or dropped in the viewer supersedes pending system launches.
      if (source !== window && fileInput?.files?.length) latestOpen += 1;
    });
  }
  return app;
});

function openLocalFile(app, file, source) {
  app.eventBus.dispatch("fileinputchange", {
    source,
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
    openLocalFile(app, file, container);
  });
});

// Pass files launched from Windows to the upstream viewer.
if ("launchQueue" in window) {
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
    const app = await viewerReady;
    if (launch !== latestOpen) return;
    openLocalFile(app, file, window);
  });
}
