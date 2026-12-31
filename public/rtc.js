// 휴대폰 여러 대를 배경 카메라로 쓰기. 영상은 와이파이 안에서 기기끼리 직접 오가고(WebRTC), 서버는 처음 연결할 때 인사만 전한다.
(function () {
  const ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };
  const rid = () => [...crypto.getRandomValues(new Uint8Array(6))].map(b => b.toString(16).padStart(2, '0')).join('');
  const changed = () => dispatchEvent(new Event('praise-peer'));

  // 서버와의 통로: 받는 쪽은 계속 열어 두고, 끊기면 다시 연다
  function line(code, key, info, on) {
    const url = `/api/rooms/${code}/rtc`, head = { 'X-Cam-Key': key }; let ctl = null, last = 0, timer = 0, off = false;
    async function open() {
      if (off) return; ctl?.abort(); clearTimeout(timer); const c = ctl = new AbortController(); last = Date.now();
      try {
        const r = await fetch(`${url}?${new URLSearchParams(info())}`, { headers: head, signal: c.signal, cache: 'no-store' }); if (!r.ok) { on.fail?.(r.status); throw 0; }
        on.up?.(); const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '';
        for (;;) {
          const { done, value } = await rd.read(); if (done) break; last = Date.now(); buf += dec.decode(value, { stream: true });
          for (let i; (i = buf.indexOf('\n\n')) >= 0; buf = buf.slice(i + 2)) { const m = buf.slice(0, i).match(/^event: (\w+)\ndata: (.*)$/s); if (m) try { on[m[1]]?.(JSON.parse(m[2])); } catch (e) { console.error(e); } }
        }
      } catch {}
      if (c === ctl && !off) { on.down?.(); timer = setTimeout(open, 2000); }
    }
    const t = setInterval(() => { if (Date.now() - last > 40000) open(); }, 4000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - last > 16000) open(); }); addEventListener('online', open); open();
    return { reopen: open, close() { off = true; clearInterval(t); clearTimeout(timer); ctl?.abort(); }, post: b => fetch(url, { method: 'POST', headers: head, body: JSON.stringify(b)}).catch(() => {}) };
  }
  // 연결 후보를 모아서 한 번에 보낸다. 같은 와이파이면 바로 끝나고, 길어도 1.5초만 기다린다
  const gathered = pc => new Promise(ok => { if (pc.iceGatheringState === 'complete') return ok(); const t = setTimeout(ok, 1500); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }); });
  function watch(pc, up, dead) {
    let t = 0, end = false; const die = () => { if (end) return; end = true; clearTimeout(t); dead(); };
    pc.addEventListener('connectionstatechange', () => { const s = pc.connectionState; if (s === 'connected') { clearTimeout(t); t = 0; up(); } else if (s === 'failed' || s === 'closed') die(); else if (s === 'disconnected' && !t) t = setTimeout(die, 3000); });
    setTimeout(() => { if (!['connected', 'disconnected'].includes(pc.connectionState)) die(); }, 12000);
  }

  /* 받는 쪽: 자막 화면(작은 미리보기)과 회중 화면(원본 화질) */
  const got = new Map(), flips = new Map(); let list = [], eyeLine = null, myId = ''; // flips: 휴대폰이 잠깐 끊겨도 반전 상태를 기억한다
  const mirror = v => { v.style.transform = flips.get(v.dataset.peer) ? 'scaleX(-1)' : ''; return v; };
  function eye(code, key, low) {
    if (eyeLine) return; const me = myId = rid();
    eyeLine = line(code, key, () => ({ peer: me, kind: 'eye', low: low ? 1 : 0 }), {
      peers: d => { list = d.cams; for (const c of list) flips.set(c.id, !!c.flip); for (const v of document.querySelectorAll('video[data-peer]')) mirror(v); changed(); },
      rtc: async ({ from, data }) => {
        if (!data?.offer) return; const pc = new RTCPeerConnection(ICE); let stream = null;
        pc.addEventListener('track', e => { stream = e.streams[0] || new MediaStream([e.track]); try { e.receiver.jitterBufferTarget = 0; e.receiver.playoutDelayHint = 0; /* 쌓아 두지 않고 받는 대로 보여 준다 */ } catch {} });
        watch(pc, () => { const old = got.get(from); if (old?.pc === pc) return; got.set(from, { pc, stream }); changed(); if (old) setTimeout(() => old.pc.close(), 1000); },
          () => { pc.close(); if (got.get(from)?.pc === pc) { got.delete(from); changed(); } });
        await pc.setRemoteDescription({ type: 'offer', sdp: data.offer }); await pc.setLocalDescription(await pc.createAnswer()); await gathered(pc);
        eyeLine.post({ from: me, to: from, data: { answer: pc.localDescription.sdp, sid: data.sid } });
      }
    });
  }
  // 영상이 멈추면(휴대폰 잠금, 창 닫기) 멈춘 장면을 내보내지 않는다. 다시 움직이면 저절로 돌아온다
  setInterval(async () => {
    for (const [id, o] of got) try {
      let n = 0; for (const s of (await o.pc.getStats()).values()) if (s.type === 'inbound-rtp') n = s.packetsReceived || 0;
      o.idle = n === o.n ? (o.idle || 0) + 1 : 0; o.n = n; const c = list.find(x => x.id === id); if (c) o.still = c.still;
      const stale = c && o.still ? false : o.idle >= (c ? 3 : 2); // 맥 창은 화면이 안 바뀌면 원래 잠잠하다
      if (stale !== !!o.stale) { o.stale = stale; changed(); }
    } catch {}
  }, 1000);
  const alive = id => { const o = got.get(id); return o && !o.stale ? o : null; };
  // 서버와 끊겨도 영상이 이어지고 있으면 목록에 남긴다
  const cams = () => { const seen = new Set(list.map(c => c.id)); return [...list, ...[...got.keys()].filter(id => !seen.has(id) && alive(id)).map(id => ({ id, n: 0, name: '' }))].map(c => ({ ...c, live: !!alive(c.id) })); };

  async function kick(id) {
    const r = await eyeLine?.post({ from: myId, kick: id }); if (!r?.ok) return false;
    list = list.filter(c => c.id !== id); const o = got.get(id); got.delete(id); o?.pc.close(); changed(); return true;
  }

  /* 보내는 쪽: 휴대폰 */
  function sender(code, key, id, name, on, still) {
    const out = new Map(); let track = null, eyes = [], ln, no = +(sessionStorage.getItem('praise.camno.' + id) || 0);
    let air = false, stat = null, fresh = true; // fresh: 사람이 직접 켠 첫 연결
    // 방송 중인 카메라에 와이파이를 몰아주고, 나머지는 줄인다. 해상도는 지키고 필요하면 프레임을 줄인다
    const plan = low => { const h = track?.getSettings().height || 1080, w = track?.getSettings().width || 1920, side = Math.min(h, w); return low ? (air ? { scaleResolutionDownBy: Math.max(1, side / 720), maxBitrate: 2e6, maxFramerate: 30 } : { scaleResolutionDownBy: Math.max(1, side / 270), maxBitrate: 5e5, maxFramerate: 15 }) : { scaleResolutionDownBy: 1, maxBitrate: air ? 12e6 : 3e6, maxFramerate: 30 }; };
    async function tune(o) { try { const p = o.tx.getParameters(); if (!p.encodings?.length) return; Object.assign(p.encodings[0], plan(o.low)); p.degradationPreference = 'maintain-resolution'; await o.tx.setParameters(p); } catch { try { const p = o.tx.getParameters(); Object.assign(p.encodings[0], plan(o.low)); await o.tx.setParameters(p); } catch {} } }
    const tuneAll = () => { for (const o of out.values()) if (o.pc.connectionState === 'connected') tune(o); };
    // 회중 화면으로 실제 나가는 화질을 잰다
    const meter = setInterval(async () => {
      const o = [...out.values()].filter(x => x.pc.connectionState === 'connected').sort((a, b) => a.low - b.low)[0]; if (!o) { if (stat) { stat = null; on.quality?.(null); } return; }
      try { const all = [...(await o.pc.getStats()).values()], rtt = all.find(s => s.type === 'remote-inbound-rtp')?.roundTripTime ?? all.find(s => s.type === 'candidate-pair' && s.nominated)?.currentRoundTripTime; for (const s of all) if (s.type === 'outbound-rtp') { const dt = (s.timestamp - (o.t || 0)) / 1000, mb = o.t ? (s.bytesSent - o.b) * 8 / dt / 1e6 : 0; o.t = s.timestamp; o.b = s.bytesSent; if (mb) on.quality?.(stat = { w: s.frameWidth, h: s.frameHeight, fps: Math.round(s.framesPerSecond || 0), mb, rtt: rtt == null ? null : Math.round(rtt * 1000), why: s.qualityLimitationReason || '', low: o.low }); } } catch {}
    }, 2000);
    const tell = () => on.links([...out.values()].filter(o => o.pc.connectionState === 'connected').length, eyes.length);
    async function call(e) {
      if (!track || out.has(e.id)) return; const pc = new RTCPeerConnection(ICE), sid = rid(), o = { pc, sid, low: !!e.low }; out.set(e.id, o);
      const tr = pc.addTransceiver(track, { direction: 'sendonly', streams: [new MediaStream([track])], sendEncodings: [plan(e.low)] }); o.tx = tr.sender;
      try { const c = RTCRtpSender.getCapabilities('video').codecs, h = c.filter(x => /h264/i.test(x.mimeType)).sort((a, b) => /id=64/.test(b.sdpFmtpLine) - /id=64/.test(a.sdpFmtpLine)); // 같은 용량에 더 선명한 방식부터
        if (h.length) tr.setCodecPreferences([...h, ...c.filter(x => !h.includes(x))]); } catch {}
      watch(pc, () => { tune(o); tell(); }, () => { pc.close(); if (out.get(e.id) === o) out.delete(e.id); tell(); setTimeout(dial, 1000); });
      await pc.setLocalDescription(await pc.createOffer()); await gathered(pc); if (out.get(e.id) === o) ln.post({ from: id, to: e.id, data: { offer: pc.localDescription.sdp, sid } });
    }
    const dial = () => { for (const e of eyes) call(e).catch(() => {}); };
    ln = line(code, key, () => ({ peer: id, kind: 'cam', name: name(), n: no, still: still ? 1 : 0, flip: on.flip?.() ? 1 : 0, fresh: fresh ? 1 : 0 }), {
      up: () => { fresh = false; on.line(true); }, down: () => on.line(false), fail: s => s === 410 ? on.kick?.() : on.fail(s), kick: () => on.kick?.(),
      peers: d => { eyes = d.eyes; const mine = d.cams.find(c => c.id === id); if (mine) { no = mine.n; try { sessionStorage.setItem('praise.camno.' + id, no); } catch {} } on.me(mine, d.air === 'p:' + id); if (air !== (d.air === 'p:' + id)) { air = !air; tuneAll(); } dial(); tell(); },
      rtc: ({ from, data }) => { const o = out.get(from); if (o && data?.answer && data.sid === o.sid && o.pc.signalingState === 'have-local-offer') o.pc.setRemoteDescription({ type: 'answer', sdp: data.answer }).catch(() => {}); }
    });
    addEventListener('pagehide', () => { for (const o of out.values()) o.pc.close(); }); addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
    return { use(t) { track = t; for (const o of out.values()) o.tx.replaceTrack(t).then(() => tune(o)).catch(() => {}); dial(); }, rename: () => ln.post({ from: id, name: name() }), flip: () => ln.post({ from: id, flip: !!on.flip?.() }), stop() { track = null; clearInterval(meter); ln.close(); for (const o of out.values()) o.pc.close(); out.clear(); } };
  }
  window.RTC = { eye, cams, mirror, kick, sender, rid, get on() { return !!eyeLine; }, stream: id => alive(id)?.stream || null, can: !!window.RTCPeerConnection };
})();
