(function () {
  if (window.__k1cCamFitLoaded) return;
  window.__k1cCamFitLoaded = true;

  function fitWebrtcIframes() {
    var frames = document.querySelectorAll("iframe");
    for (var i = 0; i < frames.length; i++) {
      try {
        var ifr = frames[i];
        var doc = ifr.contentDocument || (ifr.contentWindow && ifr.contentWindow.document);
        if (!doc) continue;
        var vid = doc.getElementById("remoteVideos") || doc.querySelector("video");
        if (vid) {
          doc.documentElement.style.cssText = "margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:#000;";
          if (doc.body) {
            doc.body.style.cssText = "margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:#000;";
          }
          vid.style.cssText = "display:block;margin:0 auto;width:100%;height:100%;object-fit:contain;background:#000;";
          vid.controls = false;
        }
      } catch (e) {}
    }
  }

  setInterval(fitWebrtcIframes, 800);
})();
