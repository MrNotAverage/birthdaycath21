/* Pulang, Lagi · one song, one level, straight from the audio element.
   No Web Audio graph sits between the file and the speaker, because that
   detour is what makes the song go silent on some phones. Scrolling never
   touches the song: it plays from the first note to the last at one steady
   volume. Only the listener can pause it or move the volume slider. */
(function () {
  'use strict';

  var audio, elToggle, elSettings, elPanel, elVolume, elNote, elRoot;
  var DEFAULT_VOLUME = 0.8;
  var userVolume = DEFAULT_VOLUME;
  var userPaused = false;
  var ready = false;
  var hasStarted = false;
  var failed = false;
  var waitingForGesture = false;

  function note(text) {
    if (elNote && text) elNote.textContent = text;
  }

  function updateToggle() {
    var playing = hasStarted && !userPaused && !audio.ended && ready && !failed && !waitingForGesture;
    elRoot.classList.toggle('playing', playing);
    elRoot.classList.toggle('paused', !playing);
    elToggle.setAttribute('aria-pressed', playing ? 'true' : 'false');
    elToggle.setAttribute('aria-label', playing ? 'Jeda musik' : 'Putar musik');
    elToggle.setAttribute('aria-disabled', failed ? 'true' : 'false');
  }

  function play() {
    if (!ready || failed) return;
    userPaused = false;
    var p = audio.play();
    if (p && p.then) {
      p.then(function () {
        waitingForGesture = false;
        updateToggle();
      }).catch(function () {
        /* the browser wants a fresh tap before it lets sound through */
        waitingForGesture = true;
        note('Tekan tombol musik di pojok untuk menyalakan lagu.');
        updateToggle();
      });
    }
    updateToggle();
  }

  function pause() {
    userPaused = true;
    try { audio.pause(); } catch (e) { /* noop */ }
    updateToggle();
  }

  function toggle() {
    if (!hasStarted || failed) return;
    if (audio.ended) {
      /* the listener asks for an encore: the song starts over, on purpose */
      try { audio.currentTime = 0; } catch (e) { /* noop */ }
      note('Diputar lagi dari awal.');
      play();
      return;
    }
    if (waitingForGesture) {
      waitingForGesture = false;
      note('Mengiringi, tidak terburu-buru.');
      play();
    } else if (userPaused) {
      play();
    } else {
      pause();
    }
  }

  function start() {
    if (hasStarted || failed) return;
    hasStarted = true;
    userPaused = false;
    waitingForGesture = false;
    audio.volume = Math.max(0, Math.min(1, userVolume));
    try { audio.currentTime = 0; } catch (e) { /* not seekable yet; it starts at the beginning anyway */ }
    note('Mengiringi, tidak terburu-buru.');
    play();
  }

  function reset() {
    hasStarted = false;
    userPaused = false;
    waitingForGesture = false;
    try { audio.pause(); } catch (e) { /* noop */ }
    try { audio.currentTime = 0; } catch (e) { /* noop */ }
    note('Mengiringi, tidak terburu-buru.');
    updateToggle();
  }

  function onEnded() {
    updateToggle();
    note('Lagu selesai. Biar halaman ini pelan-pelan sunyi.');
  }

  function onVolumeInput() {
    userVolume = parseFloat(elVolume.value);
    if (!isFinite(userVolume)) userVolume = DEFAULT_VOLUME;
    audio.volume = Math.max(0, Math.min(1, userVolume));
    try { window.localStorage.setItem('pulang-volume', String(userVolume)); } catch (e) { /* noop */ }
    elVolume.setAttribute('aria-valuetext', Math.round(userVolume * 100) + ' persen');
  }

  function setPanel(open) {
    elPanel.hidden = !open;
    elSettings.setAttribute('aria-expanded', open ? 'true' : 'false');
    elSettings.setAttribute('aria-label', open ? 'Tutup pengaturan volume' : 'Buka pengaturan volume');
  }

  /* If a phone held the first play back, the next touch anywhere lets it through.
     On the toggle itself the following click decides, so one tap is one action. */
  function retryOnGesture(e) {
    if (!waitingForGesture || userPaused || !hasStarted || failed) return;
    if (e && e.target && elToggle && elToggle.contains(e.target)) return;
    waitingForGesture = false;
    note('Mengiringi, tidak terburu-buru.');
    play();
  }

  function init() {
    audio = document.getElementById('song');
    elToggle = document.getElementById('musicToggle');
    elSettings = document.getElementById('musicSettings');
    elPanel = document.getElementById('musicPanel');
    elVolume = document.getElementById('volume');
    elNote = document.getElementById('musicNote');
    elRoot = document.getElementById('music');
    if (!audio || !elToggle) return;

    /* Same-directory paths keep working if the site is opened straight from disk */
    if (!audio.getAttribute('src')) audio.setAttribute('src', 'assets/audio/grow-old.mp3');
    audio.load();

    try {
      var saved = parseFloat(window.localStorage.getItem('pulang-volume'));
      if (isFinite(saved) && saved >= 0 && saved <= 1) userVolume = saved;
    } catch (e) { /* storage blocked */ }
    elVolume.value = String(userVolume);
    elVolume.setAttribute('aria-valuetext', Math.round(userVolume * 100) + ' persen');

    function onError() {
      failed = true;
      ready = false;
      elRoot.classList.add('failed');
      elToggle.setAttribute('aria-label', 'Musik tidak tersedia');
      elToggle.querySelector('.music-label').textContent = 'Musik tidak tersedia';
      elToggle.querySelector('.music-artist').textContent = 'Suratnya tetap bisa dibaca';
      elSettings.disabled = true;
      note('Lagu gagal dimuat. Suratnya tetap bisa dibaca.');
      updateToggle();
    }
    audio.addEventListener('error', onError);
    if (audio.error) onError();
    audio.addEventListener('loadedmetadata', function () {
      ready = true;
      updateToggle();
    });
    audio.addEventListener('canplay', function () {
      if (!ready) { ready = true; updateToggle(); }
    });
    audio.addEventListener('ended', onEnded);
    if (audio.readyState >= 1) ready = true;

    /* the element is the only thing that makes sound */
    audio.volume = Math.max(0, Math.min(1, userVolume));

    elToggle.addEventListener('click', toggle);
    elSettings.addEventListener('click', function () { setPanel(elPanel.hidden); });
    elVolume.addEventListener('input', onVolumeInput);
    document.addEventListener('pointerdown', retryOnGesture, true);
    document.addEventListener('touchend', retryOnGesture, true);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !elPanel.hidden) {
        setPanel(false);
        elSettings.focus();
      }
      retryOnGesture(e);
    });
    document.addEventListener('click', function (e) {
      if (!elPanel.hidden && !elRoot.contains(e.target)) setPanel(false);
    });

    updateToggle();
  }

  window.PulangMusic = {
    init: init,
    start: start,
    reset: reset,
    debug: function () {
      return {
        ready: ready, started: hasStarted, paused: userPaused,
        waiting: waitingForGesture, failed: failed,
        time: audio ? audio.currentTime : null,
        duration: audio ? audio.duration : null,
        ended: audio ? audio.ended : null,
        elementPaused: audio ? audio.paused : null,
        volume: audio ? audio.volume : null,
        muted: audio ? audio.muted : null,
        userVolume: userVolume
      };
    }
  };
})();
