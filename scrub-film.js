'use strict';

// The second half of the H.264 picture carries the original matte. RGB was
// composited on the page grey before encoding to keep the soft shadow clean.
class MatteCanvas {
  constructor(canvas, sideBySide) {
    this.canvas = canvas;
    this.sideBySide = sideBySide;
    const gl = canvas.getContext('webgl', {
      alpha: true,
      premultipliedAlpha: true,
      preserveDrawingBuffer: true,
      antialias: false,
      depth: false,
      stencil: false
    });
    if (!gl) {
      this.ctx = canvas.getContext('2d');
      this.scratch = document.createElement('canvas');
      return;
    }
    this.gl = gl;
    const program = gl.createProgram();
    const shaders = [
      [
        gl.VERTEX_SHADER,
        'attribute vec2 p; varying vec2 uv; void main(){uv=vec2((p.x+1.)*.5,(1.-p.y)*.5);gl_Position=vec4(p,0.,1.);}'
      ],
      [
        gl.FRAGMENT_SHADER,
        `precision highp float;
        varying vec2 uv;
        uniform sampler2D picture;
        uniform vec4 planes;
        uniform vec2 matteOrigin;
        uniform bool still;
        void main(){
          if(still){vec4 c=texture2D(picture,uv);gl_FragColor=vec4(c.rgb*c.a,c.a);return;}
          vec3 rgb=texture2D(picture,uv*planes.xy).rgb;
          float alpha=texture2D(picture,matteOrigin+uv*planes.zw).r;
          gl_FragColor=vec4(clamp(rgb-vec3((1.-alpha)*225./255.),0.,alpha),alpha);
        }`
      ]
    ];
    for (const [kind, src] of shaders) {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const pos = gl.getAttribLocation(program, 'p');
    gl.enableVertexAttribArray(pos);
    gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
    this.planesUniform = gl.getUniformLocation(program, 'planes');
    this.matteOrigin = gl.getUniformLocation(program, 'matteOrigin');
    const planeX = sideBySide ? .5 : 1, planeY = sideBySide ? 1 : .5;
    gl.uniform4f(this.planesUniform, planeX, planeY, planeX, planeY);
    gl.uniform2f(this.matteOrigin, 1 - planeX, 1 - planeY);
    this.still = gl.getUniformLocation(program, 'still');
    this.staticTextures = new WeakMap();
    this.videoTexture = this.texture();
  }
  texture() {
    const gl = this.gl,
      texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE);
    for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, key, gl.LINEAR);
    return texture;
  }
  async warmStill(source, width) {
    const w = Math.min(width, source.naturalWidth);
    const h = Math.round(w * source.naturalHeight / source.naturalWidth);
    let plane;
    if (window.createImageBitmap) {
      try {
        plane = await createImageBitmap(source, {
          resizeWidth:w, resizeHeight:h, resizeQuality:'high', premultiplyAlpha:'none'
        });
        if (plane.width !== w || plane.height !== h) {
          plane.close();
          plane = null;
        }
      } catch { /* Some engines do not support resizing an ImageBitmap. */ }
    }
    if (!plane) {
      plane = document.createElement('canvas');
      plane.width = w;
      plane.height = h;
      plane.getContext('2d').drawImage(source, 0, 0, w, h);
    }
    if (this.gl) {
      const gl = this.gl,
        texture = this.texture();
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, plane);
      this.staticTextures.set(plane, texture);
      gl.bindTexture(gl.TEXTURE_2D, this.videoTexture);
    }
    return plane;
  }
  draw(source, still, crop, planes) {
    const {gl, canvas} = this;
    let x = 0,
      y = 0,
      w = canvas.width,
      h = canvas.height;
    if (crop && !still) {
      const [left, top, width, height, fullWidth, fullHeight] = crop;
      x = Math.round((left * canvas.width) / fullWidth);
      y = Math.round((top * canvas.height) / fullHeight);
      w = Math.round(((left + width) * canvas.width) / fullWidth) - x;
      h = Math.round(((top + height) * canvas.height) / fullHeight) - y;
    }
    if (gl) {
      if (this.planes !== planes) {
        this.planes = planes;
        if (planes) {
          const [colorWidth, colorHeight, matteWidth, matteHeight] = planes;
          const frameWidth = Math.max(colorWidth, matteWidth);
          const frameHeight = colorHeight + matteHeight;
          gl.uniform4f(this.planesUniform, colorWidth / frameWidth, colorHeight / frameHeight,
            matteWidth / frameWidth, matteHeight / frameHeight);
          gl.uniform2f(this.matteOrigin, 0, colorHeight / frameHeight);
        } else {
          const planeX = this.sideBySide ? .5 : 1;
          const planeY = this.sideBySide ? 1 : .5;
          gl.uniform4f(this.planesUniform, planeX, planeY, planeX, planeY);
          gl.uniform2f(this.matteOrigin, 1 - planeX, 1 - planeY);
        }
      }
      gl.viewport(x, canvas.height - y - h, w, h);
      gl.uniform1i(this.still, still ? 1 : 0);
      const texture = still && this.staticTextures.get(source);
      gl.bindTexture(gl.TEXTURE_2D, texture || this.videoTexture);
      if (!texture) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return;
    }
    const ctx = this.ctx;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (still) {
      ctx.drawImage(source, 0, 0, w, h);
      return;
    }
    const scratch = this.scratch,
      sw = this.sideBySide ? w * 2 : w,
      sh = this.sideBySide ? h : h * 2;
    if (scratch.width !== sw || scratch.height !== sh) {
      scratch.width = sw;
      scratch.height = sh;
    }
    const read = scratch.getContext('2d', {willReadFrequently: true});
    if (planes) {
      const [colorWidth, colorHeight, matteWidth, matteHeight] = planes;
      read.drawImage(source, 0, 0, colorWidth, colorHeight, 0, 0, w, h);
      read.drawImage(source, 0, colorHeight, matteWidth, matteHeight, 0, h, w, h);
    } else read.drawImage(source, 0, 0, sw, sh);
    const color = read.getImageData(0, 0, w, h);
    const mask = read.getImageData(this.sideBySide ? w : 0, this.sideBySide ? 0 : h, w, h).data;
    for (let i = 0; i < mask.length; i += 4) {
      const alpha = mask[i] / 255;
      for (let c = 0; c < 3; c++)
        color.data[i + c] = alpha ? (color.data[i + c] - 225 * (1 - alpha)) / alpha : 0;
      color.data[i + 3] = mask[i];
    }
    ctx.putImageData(color, x, y);
  }
}

// Large movies can exceed the browser's per-entry HTTP cache limit. Store
// only complete films selected for this visit and revalidate with Pages' ETag.
async function fetchFullFilm(path, signal) {
  let cache, saved;
  try {
    cache = await caches.open('avora-films-' + new URL('.', document.baseURI).pathname);
    saved = await cache.match(path);
  } catch { /* Storage may be disabled in a private or embedded browser. */ }
  const headers = {};
  if (saved) {
    const ageLimit = Number(saved.headers.get('Cache-Control')?.match(/max-age=(\d+)/i)?.[1] || 0);
    const stored = Date.parse(saved.headers.get('Date') || '');
    if (Date.now() < stored + ageLimit * 1000) return saved;
    const tag = saved.headers.get('ETag');
    if (tag) headers['If-None-Match'] = tag;
  }
  let response;
  try {
    response = await fetch(path, {signal, headers, priority:'low'});
  } catch (error) {
    if (saved && !signal?.aborted) return saved;
    throw error;
  }
  if (saved && (response.status === 304 || response.status >= 500)) return saved;
  if (cache && response.status === 200 && !/no-store/i.test(response.headers.get('Cache-Control') || '')) {
    cache.put(path, response.clone()).catch(() => {});
  }
  return response;
}

// Some hosts omit Content-Length. Keep the inactivity timer alive as bytes arrive.
async function readFilmBlob(response, progress, expectedSize = 0) {
  if (!response.body) return response.blob();
  const total = Number(response.headers.get('Content-Length')) || expectedSize;
  const reader = response.body.getReader();
  const chunks = [];
  let received = 0;
  for (;;) {
    const {done, value} = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.byteLength;
    progress(total ? Math.min(received / total, .99) : 0);
  }
  return new Blob(chunks, {type:response.headers.get('Content-Type') || 'video/mp4'});
}

// Short, independently decodable groups allow a change of direction without
// rewinding a playing movie. Groups can be read from memory or requested by range.
class ScrubFilm {
  constructor(
    canvas,
    {path, matte, draw, offset = () => 0, stillPaths = {}, fallback, preferImageFallback = false, codecFallbacks = []}
  ) {
    Object.assign(this, {canvas, path, draw, offset, stillPaths, fallback, preferImageFallback, codecFallbacks, matteLayout: matte});
    if (!matte) this.context = canvas.getContext('2d');
    this.frames = new Map();
    this.stills = new Map();
    this.masters = new Map();
    this.direction = 1;
  }
  paths() {
    return [this.path + '.mp4', this.path + '.json', ...Object.values(this.stillPaths)];
  }
  setRasterWidth(width) {
    if (this.rasterWidth === width) return;
    this.rasterWidth = width;
    this.shown = null;
    for (const [index, image] of this.masters) this.prepareStill(index, image).catch(() => {});
  }
  async prepareStill(index, image) {
    const width = this.rasterWidth;
    this.masters.set(index, image);
    this.matte ??= new MatteCanvas(this.canvas, this.matteLayout === 'side');
    const plane = await this.matte.warmStill(image, width);
    const discard = this.rasterWidth === width ? this.stills.get(index) : plane;
    if (discard) {
      if (this.matte.gl) this.matte.gl.deleteTexture(this.matte.staticTextures.get(discard));
      discard.close?.();
    }
    if (this.rasterWidth === width) {
      this.stills.set(index, plane);
      if (this.shown?.index === index) this.shown = null;
      schedule();
    }
  }
  warmStills() {
    return this.loadingStills ??= Promise.allSettled(
      Object.entries(this.stillPaths).map(async ([index, path]) => {
        const image = new Image();
        const url = await mediaSource(path);
        try {
          image.src = url;
          await image.decode();
          await this.prepareStill(+index, image);
        } finally {
          if (url !== path) URL.revokeObjectURL(url);
        }
      })
    );
  }
  loadOnline(preload = {}) {
    return this.loading ??= this.prepare(true, preload).then(schedule, () => {
      this.failed = true;
      schedule();
    });
  }
  async preloadMovie({signal, progress = () => {}, firstPlayback, early}) {
    const matchingEarly = early?.path === this.remoteVideo ? early : null;
    if (firstPlayback && this.meta.partEnds) {
      try {
        await this.preloadMovieParts(this.meta.partEnds, matchingEarly?.part);
        return;
      } catch { /* The original motion file supports the same frame index. */ }
    }
    const response = firstPlayback
      ? (await matchingEarly?.response ?? await fetch(this.remoteVideo, {priority:'high', signal}))
      : await fetchFullFilm(this.remoteVideo, signal);
    if (!response?.ok) throw new Error('Unavailable film ' + this.remoteVideo);
    const minimum = this.starts.at(-1);
    const size = Number(response.headers.get('Content-Length')) || (firstPlayback ? minimum : 0);
    if (!response.body || !size || response.headers.has('Content-Encoding')) {
      const blob = await readFilmBlob(response, progress, minimum);
      if (blob.size < minimum) throw new Error('Incomplete film');
      this.bytes = new Uint8Array(await blob.arrayBuffer());
      this.groups.clear();
      return;
    }
    const download = {bytes:new Uint8Array(size), received:0, bufferedIndex:-1};
    const reader = response.body.getReader();
    this.download = download;
    let nextGroup = 0;
    try {
      for (;;) {
        const {done, value} = await reader.read();
        if (done) break;
        download.bytes.set(value, download.received);
        download.received += value.length;
        progress(download.received / size);
        if (firstPlayback) {
          nextGroup = this.updateBufferedFrames(download, nextGroup);
        }
      }
      if (download.received !== size || size < this.starts.at(-1)) throw new Error('Incomplete film');
      this.bytes = download.bytes;
      this.groups.clear();
    } finally {
      this.download = null;
    }
  }
  updateBufferedFrames(download, nextGroup) {
    const {keys, sizes} = this.meta;
    const previousGroup = nextGroup;
    while (nextGroup < keys.length) {
      const end = keys[nextGroup + 1] ?? sizes.length;
      if (download.received < this.starts[end]) break;
      download.bufferedIndex = end - 1;
      if (nextGroup === 0 && this.config && !this.wanted) this.decodeGroup(0);
      nextGroup++;
    }
    if (nextGroup !== previousGroup) schedule();
    return nextGroup;
  }
  async preloadMovieParts(ends, firstResponse) {
    const bytes = new Uint8Array(ends.at(-1));
    const download = {bytes, received:0, bufferedIndex:-1};
    const offsets = [0, ...ends.slice(0, -1)];
    const received = offsets.slice();
    const controller = new AbortController();
    let deadline;
    const keepAlive = () => {
      clearTimeout(deadline);
      deadline = setTimeout(() => controller.abort(), 30000);
    };
    keepAlive();
    this.download = download;
    let nextPart = 0;
    let nextGroup = 0;
    try {
      let nextRequest = 0;
      const readPart = async part => {
        const end = ends[part];
        const response = (part === 0 && firstResponse ? await firstResponse : null) ||
          await fetch(this.path + '-' + part + '.bin', {signal:controller.signal, priority:part < 2 ? 'high' : 'auto'});
        if (!response.ok || !response.body) throw new Error('Unavailable film part');
        const reader = response.body.getReader();
        const cancel = () => reader.cancel().catch(() => {});
        controller.signal.addEventListener('abort', cancel, {once:true});
        try {
          while (!controller.signal.aborted) {
            const {done, value} = await reader.read();
            if (done) break;
            if (received[part] + value.length > end) throw new Error('Oversized film part');
            keepAlive();
            bytes.set(value, received[part]);
            received[part] += value.length;
            // Later slices can finish first. Decode only the contiguous prefix.
            while (nextPart < ends.length && received[nextPart] === ends[nextPart]) nextPart++;
            download.received = nextPart === ends.length ? bytes.length : received[nextPart];
            nextGroup = this.updateBufferedFrames(download, nextGroup);
          }
          if (received[part] !== end) throw new Error('Incomplete film part');
        } finally {
          controller.signal.removeEventListener('abort', cancel);
          await cancel();
        }
      };
      // Keep the first decodable prefix ahead of later requests on constrained connections.
      const worker = async () => {
        while (nextRequest < ends.length && !controller.signal.aborted) await readPart(nextRequest++);
      };
      const idleTimeout = new Promise((_, reject) => {
        controller.signal.addEventListener('abort', () => reject(new Error('Film download stalled')), {once:true});
      });
      await Promise.race([Promise.all(Array.from({length:Math.min(3, ends.length)}, worker)), idleTimeout]);
      if (nextPart !== ends.length) throw new Error('Incomplete film');
      this.bytes = bytes;
      this.groups.clear();
    } catch (error) {
      // A failed tail must not discard the angles already available for reversal.
      if (nextGroup) this.warmedRange = {begin:0, end:download.bufferedIndex + 1, data:{bytes, base:0}};
      throw error;
    } finally {
      clearTimeout(deadline);
      controller.abort();
      this.download = null;
    }
  }
  async loadSeekKeys(manifest) {
    const indices = manifest.keys.filter((_, i) => i % 3 === 0 || i === manifest.keys.length - 1);
    const response = await fetch(this.path + '-keys.bin', {priority:'high'});
    if (!response.ok) return;
    // The first orbit pose can be used as soon as its packet arrives.
    const packets = this.seekPackets = new Map();
    const bytes = new Uint8Array(indices.reduce((sum, i) => sum + manifest.sizes[i], 0));
    let received = 0, offset = 0, next = 0;
    const accept = chunk => {
      bytes.set(chunk, received);
      received += chunk.length;
      const previous = next;
      while (next < indices.length) {
        const i = indices[next], end = offset + manifest.sizes[i];
        if (end > received) break;
        packets.set(i, bytes.subarray(offset, end));
        offset = end;
        next++;
      }
      if (next !== previous) schedule();
    };
    if (!response.body) { accept(new Uint8Array(await response.arrayBuffer())); return; }
    const reader = response.body.getReader();
    for (;;) {
      if (this.bytes) { await reader.cancel(); return; }
      const {done, value} = await reader.read();
      if (done) return;
      accept(value);
    }
  }
  paintSeekKey(folder, index, count) {
    if (!this.seekPackets || !this.config) return;
    const shown = this.shown?.index;
    const first = this.offset(folder);
    let nearest;
    for (const key of this.seekPackets.keys()) {
      if (key < first || key >= first + count) continue;
      // All folders in this film share the same index. A key past the
      // requested pose can turn an orbit-to-morph handoff into a reversal.
      if (shown == null ? key > index : (key - shown) * (index - key) < 0) continue;
      if (nearest == null || Math.abs(index - key) < Math.abs(index - nearest)) nearest = key;
    }
    if (nearest == null || nearest === shown) return;
    if (this.seekFrame?.index === nearest) {
      this.paint(this.seekFrame.frame, folder, nearest);
      return;
    }
    if (this.seekBusy) return;
    try {
      if (!this.seekDecoder) {
        const decoder = this.seekDecoder = new VideoDecoder({
          output:frame => {
            if (decoder !== this.seekDecoder) { frame.close(); return; }
            this.seekFrame?.frame.close();
            this.seekFrame = {frame, index:Math.round(frame.timestamp * this.fps / 1e6)};
            schedule();
          },
          error:() => { if (this.seekDecoder === decoder) this.seekPackets = null; }
        });
        decoder.configure(this.config);
      }
      const decoder = this.seekDecoder;
      this.seekBusy = true;
      decoder.decode(new EncodedVideoChunk({type:'key', timestamp:Math.round(nearest * 1e6 / this.fps),
        data:this.seekPackets.get(nearest)}));
      decoder.flush().catch(() => {}).finally(() => {
        if (this.seekDecoder === decoder) { this.seekBusy = false; schedule(); }
      });
    } catch {
      this.seekPackets = null;
      this.releaseSeekDecoder();
    }
  }
  async prepare(online = false, preload) {
    const manifestPath = this.path + '.json';
    const early = preload?.early;
    const indexRequest = online && early?.path === this.path + '.mp4' ? early.index : null;
    const fetchIndex = () => fetch(manifestPath, {signal:preload?.signal});
    const [blob, manifest] = await Promise.all([
      online ? null : cachedMedia(this.path + '.mp4'),
      online ? (indexRequest ? indexRequest.then(response => response?.ok ? response : fetchIndex()) : fetchIndex()).then(response => {
        if (!response.ok) throw new Error('Missing film index ' + manifestPath);
        return response;
      }) : cachedMedia(manifestPath)
    ]);
    if ((!online && !blob) || !manifest) throw new Error('Missing film ' + this.path);
    this.blob = blob;
    const m = JSON.parse(await manifest.text());
    const [num, den] = m.fps.split('/').map(Number);
    this.fps = num / den;
    this.starts = [m.offset];
    for (const size of m.sizes) this.starts.push(this.starts.at(-1) + size);
    if (online) {
      this.remoteVideo = this.path + '.mp4';
      this.groups = new Map();
      this.segmented = !!m.segmented;
    }
    if (!online || preload?.blocking) await this.warmStills();
    try {
      const description = Uint8Array.from((m.description ?? m.avcc).match(/../g), (v) => parseInt(v, 16));
      const config = {
        codec: m.codec ?? ('avc1.' + m.avcc.slice(2, 8)),
        description,
        codedWidth: m.width,
        codedHeight: m.height,
        optimizeForLatency: true
      };
      const support = await window.VideoDecoder?.isConfigSupported(config).catch(() => null);
      if (!support?.supported) {
        const nextCodec = this.codecFallbacks[this.codecFallbacks.indexOf(this.path) + 1];
        if (online && nextCodec) {
          this.path = nextCodec;
          return this.prepare(online, preload);
        }
      }
      if (preload?.blocking) {
        try { await this.preloadMovie(preload); }
        catch { /* Keep range and still-image playback available after an interrupted download. */ }
      }
      if (!support?.supported) throw new Error('native seek');
      if (this.blob) {
        this.bytes = new Uint8Array(await this.blob.arrayBuffer());
        if (online) this.blob = null;
      }
      this.meta = m;
      this.config = config;
      this.firstPlayback = preload?.firstPlayback;
      if (online && preload && !preload.blocking && !preload.rangeOnly) {
        if (preload.seekKeys) this.loadSeekKeys(m).catch(() => {});
        this.preloadMovie(preload).catch(() => {}).finally(() => {
          if (this.bytes) { this.releaseSeekDecoder(); this.seekPackets = null; this.warmedRange = null; }
          this.downloadFinished = true;
          preload.onDownloaded?.();
          schedule();
        });
      }
    } catch {
      if (this.preferImageFallback) {
        this.meta = m;
        this.fallback.warm();
        this.failed = true;
        return;
      }
      try {
        if (preload?.streamOnApproach) await this.preloadMovie(preload).catch(() => {});
        await this.nativeVideo();
      } catch {
        this.failed = true;
      }
    }
    this.meta = m;
  }
  async nativeVideo() {
    if (this.video) return;
    const v = (this.video = document.createElement('video'));
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    await new Promise((resolve, reject) => {
      v.onloadeddata = resolve;
      v.onerror = reject;
      const local = this.blob ?? (this.bytes && new Blob([this.bytes], {type:'video/mp4'}));
      v.src = local ? URL.createObjectURL(local) : this.remoteVideo;
      if (local && this.remoteVideo) {
        // The object URL owns the compressed movie during native seeking.
        this.bytes = null;
        this.blob = null;
      }
    });
    this.nativeIndex = 0;
    v.onseeked = () => {
      this.nativeIndex = this.seekingIndex;
      this.seekingIndex = null;
      schedule();
    };
  }
  releaseSeekDecoder() {
    if (this.seekDecoder && this.seekDecoder.state !== 'closed') this.seekDecoder.close();
    this.seekDecoder = null;
    this.seekFrame?.frame.close();
    this.seekFrame = null;
    this.seekBusy = false;
  }
  release() {
    this.releaseSeekDecoder();
    this.groupRequest?.controller.abort();
    this.groupRequest = null;
    if (this.decoder && this.decoder.state !== 'closed') this.decoder.close();
    this.decoder = null;
    this.decoding = null;
    for (const frame of this.frames.values()) frame.close();
    this.frames.clear();
  }
  warmExit() {
    if (this.bytes || !this.segmented || !this.config || this.exitWarm) return;
    const begin = this.meta.keys.at(-1);
    if (this.groups.has(begin)) return;
    this.exitWarm = {
      begin,
      data:this.readGroup(begin, this.meta.sizes.length, undefined, true, 'low').catch(() => null)
    };
  }
  async readGroup(begin, end, signal, cache = true, priority = 'auto') {
    const start = this.starts[begin], limit = this.starts[end];
    // Static GOPs are independently cacheable on Pages. Their bytes are the
    // original MP4 packets; if a segment is missing, read the same MP4 range.
    if (cache && this.segmented) {
      try {
        const part = await fetch(this.path + '-gop/' + begin + '.bin', {signal, priority});
        if (part.ok) {
          const bytes = new Uint8Array(await part.arrayBuffer());
          if (bytes.length === limit - start) {
            const data = {bytes, base:start};
            this.groups.set(begin, data);
            return data;
          }
        }
      } catch (error) { if (signal?.aborted) throw error; }
    }
    const response = await fetch(this.remoteVideo, {signal, priority, headers:{Range:`bytes=${start}-${limit - 1}`}});
    if (!response.ok) throw new Error('Unavailable film group ' + this.remoteVideo);
    if (!cache && response.status === 200) {
      await response.body?.cancel();
      return null; // Warming an entry must not wait for an entire movie.
    }
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (response.status === 200 && bytes.length >= limit) {
      this.bytes = bytes; // A static host can elect to serve the entire file.
      this.groups.clear();
      return {bytes, base:0};
    }
    if (response.status !== 206 || bytes.length !== limit - start ||
        !response.headers.get('Content-Range')?.startsWith(`bytes ${start}-${limit - 1}/`))
      throw new Error('Unexpected film byte range ' + this.remoteVideo);
    const data = {bytes, base:start};
    if (cache) {
      this.groups.set(begin, data);
      if (!this.segmented && this.groups.size > 8) this.groups.delete(this.groups.keys().next().value);
    }
    return data;
  }
  async warmRange(first, last, signal) {
    if (!this.config || this.bytes || this.failed) return;
    const {keys, sizes} = this.meta;
    const begin = keys.findLast(key => key <= first);
    const end = keys.find(key => key > last) ?? sizes.length;
    const data = await this.readGroup(begin, end, signal, false);
    if (data && !this.bytes) this.warmedRange = {begin, end, data};
  }
  decodeGroup(index, speculative = false) {
    const m = this.meta;
    const group = m.keys.findLastIndex((k) => k <= index);
    const begin = m.keys[group],
      end = m.keys[group + 1] ?? m.sizes.length;
    const streamed = this.download?.received >= this.starts[end] ? {bytes:this.download.bytes, base:0} : null;
    const warm = this.warmedRange;
    const warmed = warm && begin >= warm.begin && end <= warm.end ? warm.data : null;
    const saved = this.groups?.get(begin) ?? warmed ?? streamed;
    // The motion stream arrives in decode order. Don't duplicate its in-flight
    // packets with per-GOP range requests on the same connection.
    if (this.firstPlayback && !this.bytes && !saved && !this.downloadFinished) return;
    if (this.decoding != null) {
      const pending = this.groupRequest;
      const distantSeek = this.segmented && this.shown && Math.abs(begin - this.decoding) > 2 * (end - begin);
      if (speculative || this.decoding === begin || !pending ||
          (!this.bytes && !saved && !pending.speculative && !distantSeek)) return;
      // A requested pose takes precedence over a neighbour being warmed. A
      // return to an already buffered group can also interrupt a network wait.
      pending.controller.abort();
      this.groupRequest = null;
    }
    // Keep both neighbours available for an immediate change of direction.
    for (const [i, frame] of this.frames) {
      if (i < begin - (end - begin) || i >= end + (end - begin)) {
        frame.close();
        this.frames.delete(i);
      }
    }
    if (!this.decoder) {
      const decoder = (this.decoder = new VideoDecoder({
        output: (f) => {
          if (this.decoder !== decoder) {
            f.close();
            return;
          }
          const i = Math.round((f.timestamp * this.fps) / 1e6);
          this.frames.get(i)?.close();
          this.frames.set(i, f);
          schedule();
        },
        error: () => this.useNative(decoder)
      }));
      decoder.configure(this.config);
    }
    const decoder = this.decoder;
    this.decoding = begin;
    const feed = ({bytes, base}) => {
      if (this.decoder !== decoder) return;
      for (let i = begin; i < end; i++) {
        decoder.decode(new EncodedVideoChunk({
          type: i === begin ? 'key' : 'delta',
          timestamp: Math.round((i * 1e6) / this.fps),
          data: bytes.subarray(this.starts[i] - base, this.starts[i + 1] - base)
        }));
      }
      return decoder.flush().then(() => {
        if (this.decoder !== decoder) return;
        this.decoding = null;
        schedule();
      });
    };
    if (this.bytes || saved) {
      try {
        feed(saved ?? {bytes:this.bytes, base:0})?.catch(() => this.useNative(decoder));
      } catch {
        this.useNative(decoder);
      }
    } else {
      const pending = {controller:new AbortController(), speculative};
      this.groupRequest = pending;
      const read = () => this.readGroup(begin, end, pending.controller.signal, true, speculative ? 'low' : 'auto');
      const request = this.exitWarm?.begin === begin ? this.exitWarm.data.then(data => data ?? read()) : read();
      request.then(data => {
        if (this.groupRequest !== pending) return;
        this.groupRequest = null;
        return feed(data);
      }).catch(() => {
        if (!pending.controller.signal.aborted) this.useNative(decoder);
      });
    }
  }
  useNative(decoder) {
    if (this.decoder !== decoder) return;
    this.release();
    this.config = null;
    if (this.preferImageFallback) {
      this.fallback.warm();
      this.failed = true;
      schedule();
      return;
    }
    this.nativeVideo()
      .then(schedule)
      .catch(() => {
        this.failed = true;
        schedule();
      });
  }
  paint(source, folder, index, still = false, meta = this.meta) {
    if (this.matteLayout) this.matte ??= new MatteCanvas(this.canvas, this.matteLayout === 'side');
    if (this.rasterWidth) {
      const fullWidth = still
        ? source.width
        : (meta.crop?.[4] ?? meta.planes?.[0] ?? meta.width / (this.matte?.sideBySide ? 2 : 1));
      const fullHeight = still
        ? source.height
        : (meta.crop?.[5] ?? meta.planes?.[1] ?? meta.height / (this.matte && !this.matte.sideBySide ? 2 : 1));
      const w = Math.min(this.rasterWidth, fullWidth),
        ratio = fullHeight / fullWidth;
      if (this.canvas.width !== w || this.canvas.height !== Math.round(w * ratio)) {
        this.canvas.width = w;
        this.canvas.height = Math.round(w * ratio);
      }
    }
    if (this.matte) this.matte.draw(source, still, meta?.crop, meta?.planes);
    else if (this.draw) this.draw(this.context, source);
    else this.context.drawImage(source, 0, 0, this.canvas.width, this.canvas.height);
    this.shown = {folder, position: index + 1 - this.offset(folder), index};
  }
  frameBetween(index, shown) {
    if (this.frames.has(index)) return index;
    if (shown == null) return;
    let nearest = shown;
    for (const frame of this.frames.keys()) {
      if ((frame > nearest && frame <= index) || (frame < nearest && frame >= index)) nearest = frame;
    }
    if (nearest !== shown) return nearest;
  }
  set(folder, pose, total, paint = true) {
    this.used = true;
    const position = Math.max(1, Math.min(total, Math.round(pose)));
    if (!this.meta || this.failed) return this.setImage(folder, position, total, paint);
    // Seek directly to the scroll pose, retaining the last picture during decode.
    const index = position - 1 + this.offset(folder);
    if (this.wanted && index !== this.wanted.index) this.direction = Math.sign(index - this.wanted.index);
    this.wanted = {folder, position, index};
    const still = this.stills.get(index);
    if (still) {
      if (paint && (this.shown?.index !== index || this.shown.frame)) this.paint(still, folder, index, true);
      if (this.config && this.decoding == null) {
        for (const next of [index - 1, index + 1]) {
          if (next >= 0 && next < this.meta.sizes.length && !this.frames.has(next)) {
            this.decodeGroup(next, true);
            break;
          }
        }
      }
    } else if (this.config) {
      const frame = this.frames.get(index);
      if (!frame) this.decodeGroup(index);
      const warm = this.warmedRange;
      const buffered = warm && index >= warm.begin && index < warm.end;
      if (!frame && !buffered && !this.bytes && this.remoteVideo && (!this.shown || this.shown.frame) && !this.download?.received)
        this.setImage(folder, position, total, paint);
      if (paint && (this.shown?.index !== index || this.shown.frame)) {
        if (frame) this.paint(frame, folder, index);
        else if (this.shown?.folder === folder) {
          const next = this.frameBetween(index, this.shown.index);
          if (next != null) this.paint(this.frames.get(next), folder, next);
        }
      }
      if (paint && !frame && !this.bytes && this.shown?.index !== index) this.paintSeekKey(folder, index, total);
      if (frame && this.decoding == null) {
        const keys = this.meta.keys;
        const group = keys.findLastIndex((key) => key <= index);
        const ahead = this.direction > 0 ? keys[group + 1] : keys[group] - 1;
        if (ahead >= 0 && !this.frames.has(ahead)) this.decodeGroup(ahead, true);
      }
    } else if (this.video?.readyState >= 2) {
      const v = this.video;
      if (
        this.seekingIndex == null &&
        this.nativeIndex != null &&
        paint &&
        (this.shown?.index !== this.nativeIndex || this.shown.frame)
      ) {
        const actual = this.nativeIndex;
        if (actual === index || (this.shown && (actual - this.shown.index) * (index - actual) >= 0))
          this.paint(v, folder, actual);
      }
      if (this.seekingIndex == null && this.nativeIndex !== index) {
        this.seekingIndex = index;
        v.currentTime = (index + 0.15) / this.fps;
      }
    }
    return !!this.shown;
  }
  setImage(folder, position, total, paint) {
    this.wanted = {folder, position, index:position - 1 + this.offset(folder)};
    if (this.fallback === false || (this.preferImageFallback && !this.failed)) return this.shown?.folder === folder;
    // A missing film/index can still display the authored WebP/JPEG sequence.
    if (!this.images)
      this.images = new FrameSequence(document.createElement('canvas'), schedule, {
        source: mediaSource,
        ...this.fallback,
        draw: () => {}
      });
    this.images.set(folder, position, total, paint);
    const shown = this.images.shown;
    if (paint && shown && this.shown?.frame !== shown.frame) {
      const {image, companion} = shown.frame;
      if (this.draw) this.draw(this.context, image, companion);
      else this.paint(image, shown.folder, shown.position - 1 + this.offset(shown.folder), true);
      this.shown = {...shown, index:shown.position - 1 + this.offset(shown.folder)};
    }
    return this.shown?.folder === folder;
  }
  endRender() {
    this.images?.endRender();
    if (!this.used && this.wanted) {
      this.wanted = null;
      this.shown = null;
      this.release();
    }
    this.used = false;
  }
}
