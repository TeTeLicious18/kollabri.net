(function () {
  "use strict";

  const name = "kollabri-collaboration-preview";
  let connection;

  function open() {
    if (!connection) {
      connection = new Promise((resolve, reject) => {
        const request = indexedDB.open(name, 1);
        request.onupgradeneeded = () => request.result.createObjectStore("review");
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);
      });
    }
    return connection;
  }

  async function access(nextState, nextVideo) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction("review", nextState ? "readwrite" : "readonly");
      const records = transaction.objectStore("review");
      const savedState = records.get("state");
      const savedVideo = nextState ? null : records.get("video");
      let written = false;

      if (nextState) {
        savedState.onsuccess = () => {
          if ((savedState.result?.version ?? 0) !== nextState.version - 1) return;
          if (nextVideo === null) records.delete("video");
          else if (nextVideo !== undefined) records.put(nextVideo, "video");
          records.put(nextState, "state");
          written = true;
        };
      }

      transaction.onabort = () => reject(transaction.error);
      transaction.oncomplete = () => resolve(nextState ? written : {
        state: savedState.result, video: savedVideo.result ?? null
      });
    });
  }

  window.CollaborationPreviewStorage = {
    read: () => access(),
    write: (state, video) => access(state, video)
  };
})();
