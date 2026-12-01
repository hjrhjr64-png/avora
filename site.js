'use strict';

const $ = selector => document.querySelector(selector);
const all = selector => Array.from(document.querySelectorAll(selector));
const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
const range = (n, start, end) => clamp((n - start) / (end - start));
const ease = x => x * x * (3 - 2 * x);
const scrollEase = x => ease(x) + 2 * (x * (1 - x)) ** 2;
// CSS ease: cubic-bezier(.25,.1,.25,1). Solve x before evaluating y.
function surfaceEase(x) {
  if (x === 0 || x === 1) return x;
  let lower = 0, upper = 1;
  for (let i = 0; i < 14; i++) {
    const u = (lower + upper) / 2;
    const curveX = u * (.75 + u * (u - .75));
    if (curveX < x) lower = u;
    else upper = u;
  }
  const u = (lower + upper) / 2;
  return u * (.3 + u * (2.4 - 1.7 * u));
}
const wheelScrollDuration = 1.6;
const slideTransitionDuration = 1.05;
const referenceCoverDistance = .9;
const referenceFade = progress => 1 - range(progress, .3, 1);
const linear = x => x;
const revealEase = scrollEase;
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const step = (n, a, b, curve = ease) => motion.matches ? Number(n >= (a + b) / 2) : curve(range(n, a, b));
const surface = (n, a, b) => step(n, a, b, surfaceEase);
const referenceTravel = (n, a, b) => step(n, a, b, linear);
const reveal = (n, a, b) => step(n, a, b, revealEase);
const design = 'assets/design/';
const models = 'assets/models/';
const touchViewport = matchMedia('(pointer:coarse)');
const compactMedia = matchMedia('(max-width:600px)').matches;
const adaptiveLayout = matchMedia('(max-width:1024px) and (orientation:portrait)');
const landscapePlans = matchMedia('(orientation:landscape) and (pointer:coarse) and (max-width:1023px) and (max-height:600px)');
const isPortraitTablet = () => adaptiveLayout.matches && width > 600;
const usesPlanRail = () => adaptiveLayout.matches || landscapePlans.matches;
const mediaProfile = compactMedia ? 'mobile' : 'desktop';
const highDensity = !compactMedia && Math.min(innerWidth*.938,innerHeight*5/3)*devicePixelRatio > 1900;
const detailProfile = highDensity ? 'retina' : mediaProfile;
const scrubPath = (name, profile = mediaProfile) => 'assets/scrub/' + name + '-' + profile;
const packagedMedia = window.avoraPackagedMedia;
const deviceShortSide = Math.min(screen.width, screen.height);
const tabletDevice = !packagedMedia && !compactMedia && deviceShortSide > 600 && deviceShortSide <= 1024 &&
  matchMedia('(any-pointer:coarse)').matches;
// A phone first opened sideways keeps its original landscape media selection.
const landscapeHandset = !packagedMedia && !compactMedia && deviceShortSide <= 600 && touchViewport.matches;
const contactDefault = scrubPath('contact', tabletDevice ? 'tablet' : mediaProfile) + '.mp4';
let contactVideo = contactDefault;
document.addEventListener('pointerdown', event => {
  document.documentElement.classList.toggle('touch-input', event.pointerType === 'touch' || event.pointerType === 'pen');
}, true);
document.addEventListener('keydown', event => {
  if (!event.metaKey && !event.ctrlKey && !event.altKey) document.documentElement.classList.remove('touch-input');
}, true);
const facadePoster = packagedMedia
  ? (compactMedia ? 'assets/scrub/facade-mobile.webp' : models + 'facade-poses/0001.webp')
  : models + (compactMedia ? 'facade-native-mobile.webp' : 'facade-native.webp');
const facadeFolder = models + 'facade-poses';
const wallFolder = models + 'wall-detail';
let loadingMedia = true;
let panoramaCover, panoramaWidth, visibleStageHeight;

async function cachedMedia(path) {
  return packagedMedia?.(path);
}

async function mediaSource(path) {
  const blob = await cachedMedia(path);
  return blob ? URL.createObjectURL(blob) : path;
}
let overlapSpan, interiorEnd;
const facadesStop = 15.2;
const facadeMaskEnd = 17.04;
const interiorArrival = 18.05;
const interiorFirstStop = 18.18;
const interiorExitStart = 23.82;
const wallTitleStop = 25.12;
const wallTitleExitStart = 25.23;
const wallTitleExitEnd = 25.62;
const heroCopyFade = t => step(t, 0, .63);
let buildEntry;
const buildStart = 32.28;
const filmArrival = 36.12;
const filmSlideStart = 36.72;
const formArrival = 38.04;
const chapters = [
  ['home', 0], ['plans', 7.1], ['facades', facadesStop],
  ['interiors', interiorFirstStop], ['wall-system', wallTitleStop],
  ['how-we-build', buildStart], ['contact', 38.3]
];
const END = 38.75;
const story = $('#story');
const viewport = $('.viewport');
const menu = $('#menu');
const enquiryDialog = $('#enquiry-dialog');
const mast = $('#mast');
const mastBar = mast.querySelector('.bar');
const brand = $('.brand');
const intro = $('.hero-copy');
const pullback = $('#pullback');
const heroGround = $('.hero-ground img');
const villageCanvas = $('#village-frames');
const villageStill = $('.village-still img');
const modelFrame = $('.model-frame');
const forestFilm = $('#forest-film');
const contactStill = $('.contact-still');
const contactPoster = compactMedia
  ? scrubPath('contact') + (devicePixelRatio * innerWidth > 1088 ? '-hd' : '') + '.webp'
  : devicePixelRatio * Math.max(innerWidth * .71, innerHeight * 16 / 9) > 1920
    ? scrubPath('contact') + '-hd.webp'
    : scrubPath('contact') + '.jpg';
const interiorFrame = $('.interior-frame');
const interiorTrack = $('#interior-images');
const interiorCard = $('.interior-card');
const buildCard = $('.process-card');
const buildFrame = $('#build-images');
const buildTrack = $('#build-track');
const buildSlider = $('#build-slider');
const buildCount = $('#build-count');
const buildCopy = $('#build-copy');
const contactForm = $('#enquiry-form');
const filmWindow = $('.contact-film-window');
let width, height, portrait, unit, barHeight, compactLogo, heroCopyHeight;
let current = 0, raf = 0;
let pageScroll, pageScrollFrame;
let openingRendered = false;
let focusOnArrival = null;
const letterHeights = [108, 106, 108, 104, 108];
const letterWidths = [130, 124, 153, 118, 131];
const smallLeft = [0, .1641, .3658, .616, .8129];

function letters(container) {
  return letterWidths.map((_, index) => {
    const img = new Image();
    img.src = design + 'letter-' + (index + 1) + '.svg';
    img.alt = '';
    img.style.setProperty('--reveal-order', Math.abs(index - 2));
    container.append(img);
    return img;
  });
}
const logo = letters(brand);
const textRevealOverlay = $('#preloader');
const heroText = [
  [$('.opening-copy .eyebrow'), 0],
  [$('.opening-copy h1'), 80],
  [$('.opening-copy .subtitle'), 220]
];
const headerText = all('.bar > .micro');
const titleFades = new Map();
const wordFadeDuration = 600;
const wordFadeStagger = 80;
function fadeWord(word, delay, fill) {
  return word.animate([{opacity:0}, {opacity:1}], {
    duration:wordFadeDuration, delay, easing:'ease-out', fill
  });
}
const footerText = all('#footer :is(nav a, .socials a, .footer-info > *)');
const pendingText = new Map();

function splitRevealWords(node) {
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  const textNodes = [];
  while (walker.nextNode()) textNodes.push(walker.currentNode);
  const words = [];
  // Keep the original spaces and nested markup, including responsive text breaks.
  for (const textNode of textNodes) {
    const fragment = document.createDocumentFragment();
    for (const part of textNode.data.split(/(\s+)/)) {
      if (!part) continue;
      if (!/\S/.test(part)) {
        fragment.append(part);
        continue;
      }
      const word = document.createElement('span');
      word.className = 'reveal-word';
      word.textContent = part;
      fragment.append(word);
      words.push(word);
    }
    textNode.replaceWith(fragment);
  }
  return words;
}

function prepareTextReveal(node) {
  pendingText.set(node, splitRevealWords(node));
  node.classList.add('reveal-pending');
}

function playTextReveal(node, {delay = 0, immediate = false} = {}) {
  const words = pendingText.get(node);
  if (!words || (textRevealOverlay.open && !textRevealOverlay.classList.contains('departing'))) return;
  pendingText.delete(node);
  node.classList.remove('reveal-pending');
  if (immediate || motion.matches || node.matches(':focus-visible')) return;
  if (node.closest('.opening-copy')) {
    words.forEach((word, i) => fadeWord(word, delay + i * wordFadeStagger, 'backwards'));
    return;
  }
  const small = node.matches('.micro, #footer :is(nav a, .socials a)');
  const from = small
    ? {opacity:0, transform:'translateY(.6em)', filter:'blur(3px)'}
    : {opacity:0, transform:'translateY(24px)', filter:'blur(10px)'};
  const to = {opacity:1, transform:'translateY(0)', filter:'blur(0px)'};
  words.forEach((word, i) => word.animate([from, to], {
    duration:small ? 520 : 800,
    delay:delay + i * (small ? 35 : 45),
    easing:'cubic-bezier(.215,.61,.355,1)',
    fill:'backwards'
  }));
}

if (Element.prototype.animate) {
  [...heroText.map(([node]) => node), ...headerText].forEach(prepareTextReveal);
  for (const [name, selector] of Object.entries({
    'shape-title':'#shape-title h2', 'wall-title':'#wall-title h2',
    'build-title':'#build-title h2', facades:'.mask-title h2'
  })) {
    const animations = splitRevealWords($(selector)).map((word, i) => {
      const animation = fadeWord(word, i * wordFadeStagger, 'both');
      animation.pause();
      animation.currentTime = 0;
      return animation;
    });
    titleFades.set(name, {animations, duration:wordFadeDuration + (animations.length - 1) * wordFadeStagger, progress:0});
  }
  if (window.IntersectionObserver) footerText.forEach(prepareTextReveal);
}

function prepareLinkHover(control) {
  control.classList.add('rolling-link');
  const icon = control.querySelector('img');
  if (icon) {
    const label = document.createElement('span');
    label.className = 'menu-label';
    label.setAttribute('aria-hidden', 'true');
    const letter = document.createElement('span');
    letter.className = 'menu-letter';
    const copy = icon.cloneNode();
    copy.className = 'menu-icon-copy';
    icon.replaceWith(label);
    letter.append(icon, copy);
    label.append(letter);
    return;
  }

  const groups = [];
  const walker = document.createTreeWalker(control, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const text = walker.currentNode;
    const parts = text.data.match(/^(\s*)(\S(?:[\s\S]*\S)?)(\s*)$/);
    if (parts && !text.parentElement.closest('small')) {
      groups.push({text, parts, characters:Array.from(parts[2]), desktop:!!text.parentElement.closest('.desktop-word')});
    }
  }
  const length = groups.reduce((total, group) => total + group.characters.length, 0);
  const shortLength = groups.reduce((total, group) => total + (group.desktop ? 0 : group.characters.length), 0);
  let index = 0;
  for (const {text, parts, characters} of groups) {
    const label = document.createElement('span');
    label.className = 'menu-label';
    const source = document.createElement('span');
    source.className = 'menu-label-source';
    source.textContent = parts[2];
    if (control.closest('.numbered')) source.setAttribute('aria-hidden', 'true');
    const visual = document.createElement('span');
    visual.setAttribute('aria-hidden', 'true');
    for (const character of characters) {
      const letter = document.createElement('span');
      letter.className = 'menu-letter';
      letter.dataset.letter = character;
      letter.style.setProperty('--letter-delay', Math.abs(index - (length - 1) / 2) * 35 + 'ms');
      letter.style.setProperty('--short-letter-delay', Math.abs(index - (shortLength - 1) / 2) * 35 + 'ms');
      visual.append(letter);
      index++;
    }
    label.append(source, visual);
    text.replaceWith(parts[1], label, parts[3]);
  }
}
all([
  '.bar > .micro', '#menu :is(.numbered a, .menu-bottom a, .menu-top .micro, #close-menu)',
  '#footer :is(nav a, .socials a, .email, #privacy-link)'
].join(',')).forEach(prepareLinkHover);

function startTextReveals() {
  const skipOpening = mast.classList.contains('skip-intro');
  if (!skipOpening) {
    for (const [node, delay] of heroText) playTextReveal(node, {delay:1720 + delay});
  }
  for (const node of headerText) playTextReveal(node, {delay:1780, immediate:skipOpening});
  schedule();
  if (!footerText.some(node => pendingText.has(node))) return;
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const row = footerText.indexOf(entry.target);
      playTextReveal(entry.target, {delay:Math.min(row, 5) * 35});
      observer.unobserve(entry.target);
    }
  }, {rootMargin:'0px 0px -40px 0px'});
  footerText.forEach(node => observer.observe(node));
}

function makeCards(items, container, html, className) {
  return items.map((item, index) => {
    const el = document.createElement('article');
    el.className = className + (index % 2 ? ' right' : '');
    el.innerHTML = html(item, index);
    container.append(el);
    return el;
  });
}
const orderedPlans = [2, 3, 4, 6, 0, 1];
const planTrack = $('#plans-cards');
const planCards = makeCards(orderedPlans.map(i => catalog.plans[i]), planTrack, (p, i) =>
  '<div class="plan-intro" style="--description-width:' + p.descriptionWidth + '"><h3>' + p.name + '</h3><p>' + p.body + '</p></div>' +
  '<div class="plan-stats"><div><span class="micro">Interior area</span><b>' + p.m2 + ' <small>m²</small></b></div><div><span class="micro">No. of rooms</span><b>' + p.rooms + '</b></div></div>' +
  '<div class="drawing" style="--drawing-width:' + p.drawingWidth + '"><img alt="Floor plan: ' + p.name + '" data-src="' + design + 'plan-' + (orderedPlans[i] + 1) + '.svg"><span class="micro">' + p.caption + '</span></div>', 'plan-card');
let selectedPlan = -1, planStride = 0, planTrackWidth = 0, planFinalInset = 0, plansOpen = false;
const wallCards = makeCards(catalog.wall, $('#wall-cards'), item =>
  '<div class="wall-sample"><img alt="" data-src="' + design + 'wall-card-' + item.image +
  (packagedMedia ? '.png' : '.webp') + '"></div>' +
  '<div class="wall-copy"><h3>' + item.name.split('\n').map(line => '<span>' + line + '</span>').join('\n') + '</h3><p>' + item.body + '</p></div>', 'wall-card');
const photoOnPhone = path => path.replace(design, 'assets/scrub/mobile/').replace(/\.png$/, '.webp');
function responsivePhoto(element, path, baseWidth, detailWidth, sizes) {
  const detail = path.replace(/\.[^.]+$/, '-hd.webp');
  element.dataset.srcset = path + ' ' + baseWidth + 'w, ' + detail + ' ' + detailWidth + 'w';
  element.sizes = sizes;
}
for (const card of wallCards) {
  const img = card.querySelector('img');
  responsivePhoto(img, compactMedia ? photoOnPhone(img.dataset.src) : img.dataset.src, compactMedia ? 900 : 1448,
    compactMedia ? 1350 : 2172, '(max-width:600px) 100vw, 33vw');
}
const stagePhoneSize = 'max(100vw,84svh)';
const stageSize = '(max-aspect-ratio:4/5) ' + stagePhoneSize +
  ', (max-width:1024px) and (orientation:portrait) ' + stagePhoneSize + ', max(70vw,125svh)';
function makeSlides(group, parent, name) {
  return group.map((item, index) => {
    const img = new Image();
    img.alt = item.name;
    img.className = 'slide-image';
    const asset = item.image ?? name + '-' + (index + 1);
    const interiorPhoto = name === 'interior';
    const path = img.dataset.src = design + asset + '.webp';
    if (interiorPhoto && !tabletDevice) responsivePhoto(img, path, 1900, 3840, 'max(100vw,178svh)');
    else if (interiorPhoto) img.decoding = 'async';
    else if (compactMedia) responsivePhoto(img, photoOnPhone(path), 900, 1440, stagePhoneSize);
    else responsivePhoto(img, path, 1343, 3200, stageSize);
    if (interiorPhoto || index === 0) {
      const picture = document.createElement('picture');
      const portraitPhoto = [design + 'portrait/' + asset + '.webp', 1321, 1982, 'max(100vw,86svh)'];
      const sources = interiorPhoto
        ? [[600, ...portraitPhoto], [1024, ...(index === 0
          ? [design + 'interior-tablet.webp', 1496, 2244, 'max(100vw,63svh)'] : portraitPhoto)]]
        : [[600, photoOnPhone(path), 900, 1440, stagePhoneSize],
          [1024, design + 'build-tablet.webp', 1496, 2244, 'max(100vw,64svh)']];
      for (const [limit, path, baseWidth, detailWidth, sizes] of sources) {
        const source = document.createElement('source');
        source.media = '(max-width:' + limit + 'px) and (orientation:portrait)';
        responsivePhoto(source, path, baseWidth, detailWidth, sizes);
        picture.append(source);
      }
      picture.append(img);
      parent.append(picture);
    } else parent.append(img);
    return img;
  });
}
const interiors = makeSlides(catalog.interiors, interiorTrack, 'interior');
const stages = makeSlides(catalog.stages, buildTrack, 'stage');
const buildLast = stages.length - 1;
const buildInterval = (36 - buildStart) / buildLast;
const buildTime = index => buildStart + index * buildInterval;
function buildPosition(t) {
  const position = clamp((t - buildStart) / buildInterval, 0, buildLast);
  const nearest = Math.round(position);
  return motion.matches || Math.abs(scrollAt(t) - slideY(buildGallery, nearest)) <= .51 ? nearest : position;
}
const buildAt = t => Math.round(buildPosition(t));
buildSlider.setAttribute('aria-valuemax', stages.length);
buildCount.querySelector('span').textContent = stages.length;
function loadImage(img) {
  if (img.hasAttribute('src') || !img.dataset.src) return;
  if (img.parentElement?.localName === 'picture') {
    for (const source of img.parentElement.querySelectorAll('source[data-srcset]'))
      source.srcset = source.dataset.srcset;
  }
  if (img.dataset.srcset) img.srcset = img.dataset.srcset;
  const useCompactAsset = compactMedia && !img.dataset.src.endsWith('.svg') && !interiorTrack.contains(img);
  img.src = useCompactAsset ? photoOnPhone(img.dataset.src) : img.dataset.src;
}
function loadCard(card) { card.querySelectorAll('[data-src]').forEach(loadImage); }

let steppingGallery = null;
function zoomGallery(images, copy, onChange) {
  const timing = {duration:800, easing:'ease-in-out'};
  let active = -1, target = -1, incoming, photoAnimation, copyAnimation, frame, generation = 0;
  function showBase() {
    images.forEach((image, index) => image.classList.toggle('zoom-base', index === active));
  }
  function commit(index, revealCopy = false) {
    active = index;
    images.forEach((image, i) => image.setAttribute('aria-hidden', String(i !== index)));
    onChange(index, revealCopy);
  }
  function cancel() {
    generation++;
    target = -1;
    cancelAnimationFrame(frame);
    showBase();
    incoming?.classList.remove('zoom-incoming');
    photoAnimation?.cancel();
    copyAnimation?.cancel();
    incoming = photoAnimation = copyAnimation = null;
  }
  function set(index, animate, sequential) {
    animate = animate && !motion.matches;
    // Rapid, distinct gestures can put scroll position several slides ahead.
    // Finish the visible transition and then take the next adjacent step.
    if (sequential && animate && active >= 0) {
      if (target >= 0) return;
      index = active + Math.sign(index - active);
    }
    if (animate && index === target) return;
    if (target < 0 && index === active) return;
    cancel();
    if (index === active) return;
    images.slice(Math.max(0, index - 2), index + 3).forEach(loadImage);
    if (active < 0 || !animate || !copy.animate) {
      commit(index);
      showBase();
      return;
    }
    target = index;
    const request = generation;
    const image = images[index];
    function play() {
      if (request !== generation) return;
      incoming = image;
      image.classList.add('zoom-incoming');
      photoAnimation = image.animate([
        {opacity:0,transform:'scale(1.12)'}, {opacity:1,transform:'scale(1)'}
      ], {...timing, fill:'both'});
      copyAnimation = copy.animate([{opacity:1}, {opacity:0}], {...timing, duration:timing.duration / 2, fill:'forwards'});
      function synchronize() {
        if (request !== generation) return;
        const progress = photoAnimation.effect.getComputedTiming().progress;
        if (active !== index && (progress >= .5 || photoAnimation.playState === 'finished')) {
          copyAnimation.cancel();
          copyAnimation = null;
          commit(index, true);
        }
        if (photoAnimation.playState === 'finished') {
          cancel();
          schedule();
        }
        else frame = requestAnimationFrame(synchronize);
      }
      frame = requestAnimationFrame(synchronize);
    }
    if (image.complete && image.naturalWidth && !(tabletDevice && images === interiors)) play();
    else image.decode().then(play, () => { if (request === generation) cancel(); });
  }
  return {set, reset() {
    if (target >= 0) cancel();
    active = -1;
  }};
}

const sampleFrame = (frame, samples = 2) => 1 + (frame - 1) * samples;
const facadeSamples = 4;
function interleavedAsset(folder, index, samples = 2, extension = 'webp') {
  const base = 1 + Math.floor((index - 1) / samples);
  const offset = (index - 1) % samples;
  if (!offset) return sequenceAsset(folder, base, extension);
  const intermediate = folder + '-intermediate';
  if (offset * 2 === samples) return sequenceAsset(intermediate, base, extension);
  return intermediate + '/' + String(base).padStart(4, '0') + '-q' + offset + '.' + extension;
}
const panoramaPixels = Math.max(innerWidth, innerHeight * 16 / 9) * devicePixelRatio;
const landscapePanorama = !packagedMedia && !compactMedia && (landscapeHandset || panoramaPixels <= 1920)
  ? scrubPath('village', '1080') : scrubPath('village');
const villagePath = tabletDevice || (compactMedia && adaptiveLayout.matches) ? 'assets/film/panorama-phone'
  : adaptiveLayout.matches ? 'assets/film/panorama' : landscapePanorama;
const villageFolder = adaptiveLayout.matches ? 'assets/film/panorama-frames' : 'assets/film/panorama-frames-1440';
const villagePoster = !adaptiveLayout.matches && panoramaPixels > 2560
  ? 'assets/film/panorama-frames-1440/0001-hd.webp'
  : sequenceAsset(villageFolder, 1, packagedMedia ? 'jpg' : 'webp');
const panoramaMaster = !packagedMedia && !compactMedia && !tabletDevice && !landscapeHandset && !adaptiveLayout.matches
  ? scrubPath('village', 'desktop') : villagePath;
const village = new ScrubFilm(villageCanvas,{path:panoramaMaster,
  fallback:{asset:(folder,index) => sequenceAsset(folder,index,'jpg')}});
// Both streams have the same pose numbers and camera path. The
// smaller one covers movement while the original master is still downloading.
const openingPath = panoramaPixels <= 1920 && panoramaMaster === scrubPath('village','desktop')
  ? scrubPath('village','1080') : panoramaMaster;
const villageMotion = packagedMedia ? null : new ScrubFilm(villageCanvas, {path:openingPath + '-motion', fallback:false});
const panoramaFront = 1.82;
const panoramaTurnEnd = 3.74;
// The rounded frame index reaches the last view near the end of the turn.
const panoramaLiftStart = panoramaTurnEnd - .06;
const panoramaExit = 3.82;
const panoramaTurnRate = packagedMedia ? 2.2 : .62;
let panoramaPlayer = village;
let storyWarmed = false;
let laterMediaWarmed = false;
function showVillage(pose, paint = true) {
  let player = village;
  if (villageMotion && !villageMotion.failed && (villageMotion.video || villageMotion.config) &&
      (!villageMotion.downloadFinished || villageMotion.bytes || villageMotion.video)) {
    player = villageMotion;
    if (tabletDevice && village.video?.readyState >= 2) player = village;
    if (village.bytes && village.config) {
      if (panoramaPlayer === village) player = village;
      else if (tabletDevice || Math.abs(timeAt(scrollY) - current) < .002) {
        // Change streams at rest, once the master can paint the same angle.
        village.set(villageFolder, pose, 121, false);
        if (village.frames.has(Math.round(pose) - 1)) player = village;
      }
    }
  }
  if (player !== panoramaPlayer) player.shown = null;
  panoramaPlayer = player;
  return player.set(villageFolder, pose, 121, paint);
}
const orbitFolder = models + 'orbit';
const morphFolder = models + 'morph';
const morphStart = 150, morphMiddle = 330, morphEnd = 510;
const nativeHouse = !packagedMedia;
// The full 4K master also serves desktop displays at DPR 1.
const desktopMaster = !compactMedia && !tabletDevice && !landscapeHandset && !landscapePlans.matches && !adaptiveLayout.matches;
const onlineDetail = desktopMaster ? 'retina' : detailProfile;
const houseUsesRanges = nativeHouse && onlineDetail === 'retina' && !tabletDevice && !landscapeHandset;
// Older iPads can decode still images without WebCodecs. Buffer compressed
// bytes, then let FrameSequence decode only the handful of visible neighbours.
function tabletStills(name, extension, sample) {
  const folder = scrubPath(name, 'ipad-stills');
  let bytes, offsets, loading;
  return {
    asset:(scene, index) => sequenceAsset(folder, sample(scene, index), extension),
    warm() {
      loading ??= fetch(folder + '.bin').then(async response => {
        if (!response.ok) throw new Error('Unavailable still sequence');
        const buffer = await response.arrayBuffer();
        const indexBytes = new DataView(buffer).getUint32(0, true);
        const table = new Uint32Array(buffer, 0, indexBytes / 4);
        if (table[table.length - 1] !== buffer.byteLength) throw new Error('Incomplete still sequence');
        bytes = new Blob([buffer]);
        offsets = table.slice();
      }).catch(() => {});
    },
    source(path) {
      if (!bytes) return path;
      const index = Number(path.slice(path.lastIndexOf('/') + 1, path.lastIndexOf('.'))) - 1;
      const frame = bytes.slice(offsets[index], offsets[index + 1], 'image/' + (extension === 'jpg' ? 'jpeg' : 'webp'));
      return URL.createObjectURL(frame);
    }
  };
}
const houseCanvas = $('#house-sequence');
function createHouseFilm(profile, codecFallbacks) {
  return new ScrubFilm(houseCanvas, {
    path:scrubPath(nativeHouse ? 'house-dense' : 'house', profile), matte:'below',
    preferImageFallback:tabletDevice, codecFallbacks,
    offset:folder => folder === morphFolder ? morphStart : 0,
    fallback:tabletDevice ? tabletStills('house','webp',(folder,index) => {
      const pose = index - 1 + (folder === morphFolder ? morphStart : 0);
      return 1 + Math.round(pose / 3);
    }) : packagedMedia ? {asset:(folder,index) => {
      if (folder === orbitFolder) return sequenceAsset(compactMedia ? folder : folder+'-detail',index);
      return interleavedAsset(compactMedia ? folder : folder+'-detail',index);
    }} : false
  });
}
const house = createHouseFilm(
  tabletDevice ? 'ipad' : landscapeHandset ? 'tablet' : nativeHouse ? onlineDetail : detailProfile,
  houseUsesRanges ? [scrubPath('house-dense','hevc'), scrubPath('house-dense','compatible')] : undefined
);
// The compact track has the same 511 authored poses and works across desktop
// decoders. One renderer owns the canvas for both sets of source frames.
const houseMotion = houseUsesRanges && window.VideoDecoder ? createHouseFilm('motion') : null;
let houseMotionVisible = false;
let storyWarmRequested = false;
let openingWarmDeadline;

const field = $('.facade-field');
const facadeCanvas = $('.facade-turn');
const facadePreview = new Image();
let facadeLayout, maskClipPosition;
const handsetFacadeDetail = Math.min(innerWidth, deviceShortSide) * .938 * devicePixelRatio > 1900 ? 'retina' : 'desktop';
const standardFacadeDetail = tabletDevice ? 'desktop' : landscapeHandset ? handsetFacadeDetail : onlineDetail;
const facadeUsesRanges = !packagedMedia && standardFacadeDetail === 'retina';
function createFacadeFilm(profile) {
  return new ScrubFilm(facadeCanvas, {
    path:scrubPath(packagedMedia ? 'facades' : 'facades-dense',profile), draw:drawFacade, preferImageFallback:tabletDevice,
    fallback:tabletDevice ? tabletStills('facades','jpg',(_,index) => 1 + Math.round((index - 1) / facadeSamples))
      : packagedMedia ? {asset:(folder,index) => interleavedAsset(folder,index,facadeSamples),
      companionAsset:(_,index) => sequenceAsset(models+'facade-center',index)} : false
  });
}
const facadeMaster = createFacadeFilm(packagedMedia ? detailProfile : standardFacadeDetail);
const facadeMotion = facadeUsesRanges && window.VideoDecoder ? createFacadeFilm('first') : null;
let facadePose = facadeMotion || facadeMaster;
function loadFacadeMotion() {
  if (!facadeMotion) return facadeMaster.loadOnline({seekKeys:true});
  if (facadeMotion.loading) return facadeMotion.loading;
  const loadMaster = () => {
    facadeMaster.loadOnline();
    if (storyWarmed) warmStoryMasters();
  };
  return facadeMotion.loadOnline({firstPlayback:true, early:earlyFacadeOpening, onDownloaded:loadMaster})
    .then(() => { if (!facadeMotion.config) loadMaster(); });
}
const facadeTiles = Array.from({length:9}, (_, i) => {
  const tile = document.createElement('div');
  const col = i % 3, row = Math.floor(i / 3);
  // Complete 608×342 tiles in the original 1920×1080 nine-finish atlas.
  tile.style.backgroundPosition = (48 + col * 608) / (1920 - 608) * 100 + '% ' +
    (54 + row * 342) / (1080 - 342) * 100 + '%';
  field.append(tile);
  return tile;
});
facadeTiles[4].hidden = true;
// The authored holds under the four texts contain byte-identical frames.
const wallHolds = [[40, 54], [95, 108], [149, 162], [203, 216]];
// Each handoff starts once the incoming layer is visibly inside the viewport.
const wallCardStarts = [32, 73, 128, 184];
const wallSample = frame => sampleFrame(frame);
const hdWall = !compactMedia && parseFloat(getComputedStyle($('#wall-sequence')).width) * devicePixelRatio > 768;
const wallImages = {
  source:mediaSource,
  asset:(folder, index) => sequenceAsset(hdWall ? folder + '-hd' : folder, index),
  sourceFrame:index => {
    const hold = wallHolds.find(([first, last]) => index >= wallSample(first) && index <= wallSample(last));
    return hold ? wallSample(hold[0]) : index;
  }
};
const wall = new ScrubFilm($('#wall-sequence'),{
  path:scrubPath('wall',hdWall?'retina':mediaProfile),
  matte:compactMedia?'below':'side',
  stillPaths:compactMedia || hdWall
    ? {[wallSample(wallHolds[0][0]) - 1]:wallImages.asset(wallFolder, wallSample(wallHolds[0][0]))}
    : {},
  fallback:wallImages
});
const frameSequences = [village, wall];
if (villageMotion) frameSequences.push(villageMotion);

const wallLayerStack = $('#wall-layers');
const preferWallPng = !packagedMedia && new URLSearchParams(location.search).get('wall') !== 'video';
// Positions and bounding widths from the same orthographic render, in percent.
const wallLayerFiles = [
  ['01-interior-finish', 50.0, 33.3125, 58.125],
  ['02-gypsum-board', 50.0, 36.7344, 58.125],
  ['03-air-barrier', 50.0, 40.2656, 58.0208],
  ['04-timber-insulation', 50.0, 43.0625, 58.125],
  ['05-osb-sheathing', 50.0, 49.6406, 58.125],
  ['06-weather-membrane', 50.0, 52.6406, 58.0208],
  ['07-ventilation-battens', 50.0, 55.9688, 54.7917],
  ['08-facade-cladding', 50.0, 59.375, 58.125]
];
const wallLayerEnds = [3, 5, 6, 8];
const wallLayerLifts = [502, 243, 186, 0];
let wallLayerFailure = false;
const wallLayers = preferWallPng ? wallLayerFiles.map(([file, x, y, width], index) => {
  const image = new Image();
  image.className = 'wall-layer';
  image.alt = '';
  image.decoding = 'async';
  if (index < wallLayerEnds[0]) image.fetchPriority = 'high';
  image.style.left = x + '%';
  image.style.top = y + '%';
  image.style.width = width + '%';
  image.style.zIndex = wallLayerFiles.length - index;
  wallLayerStack.append(image);
  const shadow = index ? image.cloneNode() : null;
  if (shadow) {
    shadow.classList.add('wall-cast-shadow');
    shadow.fetchPriority = 'auto';
    wallLayerStack.append(shadow);
  }
  return {image, shadow, file, progress:-1, ready:false};
}) : [];
const usesWallPng = () => preferWallPng && !wallLayerFailure;
function loadWallLayers(groups) {
  const loads = wallLayers.slice(0, wallLayerEnds[groups - 1]).map(layer => {
    if (layer.loading) return layer.loading;
    const {image, shadow, file} = layer;
    const path = design + 'wall-layers-separated/' + file;
    image.src = path + '.webp';
    let shadowReady;
    if (shadow) {
      shadow.src = path + '-shadow.webp';
      shadowReady = shadow.decode().catch(() => {
        shadow.remove();
        layer.shadow = null;
      });
    }
    return layer.loading = Promise.all([image.decode(), shadowReady]).then(() => {
      layer.ready = true;
      schedule();
    }, () => {
      wallLayerFailure = true;
      schedule();
    });
  });
  return Promise.all(loads);
}


// WebKit can ignore the source rectangle when drawImage crops a VideoFrame.
const facadeAtlas = document.createElement('canvas');
function drawFacade(ctx, image, center) {
  const {centerY, pitchX, pitchY, scale} = facadeLayout;
  if (image.displayWidth) {
    if (facadeAtlas.width !== image.displayWidth || facadeAtlas.height !== image.displayHeight) {
      facadeAtlas.width = image.displayWidth;
      facadeAtlas.height = image.displayHeight;
    }
    facadeAtlas.getContext('2d').drawImage(image, 0, 0);
    image = facadeAtlas;
  }
  const sourceScale = (image.videoWidth || image.naturalWidth || image.width) / 1920;
  ctx.clearRect(0,0,width,height);
  if (facadeLayout.centers) {
    facadeLayout.centers.forEach(([x, y], i) => {
      const col = i % 3, row = Math.floor(i / 3);
      // Trim the transparent side gutters to keep packed H.264 tiles from overlapping their neighbours.
      ctx.drawImage(image, (48 + col * 608 + 104) * sourceScale, (54 + row * 342) * sourceScale,
        400 * sourceScale, 342 * sourceScale, x - 200 * scale, y - 171 * scale, 400 * scale, 342 * scale);
    });
    return;
  }
  // At least one axis is packed edge to edge at rest. Draw contiguous
  // atlas strips together wherever the responsive layout has no gap.
  const columns = Math.abs(pitchX - 608 * scale) < .001 ? 3 : 1;
  const rows = Math.abs(pitchY - 342 * scale) < .001 ? 3 : 1;
  const tileWidth = columns * 608, tileHeight = rows * 342;
  for (let row = 0; row < 3; row += rows) {
    for (let col = 0; col < 3; col += columns) {
      ctx.drawImage(image, (48 + col * 608) * sourceScale, (54 + row * 342) * sourceScale,
        tileWidth * sourceScale, tileHeight * sourceScale,
        width / 2 + (col - 1) * pitchX - 304 * scale,
        centerY + (row - 1) * pitchY - 171 * scale, tileWidth * scale, tileHeight * scale);
    }
  }
  if (center) {
    const x=width/2-304*scale, y=centerY-171*scale;
    ctx.clearRect(x,y,608*scale,342*scale);
    ctx.drawImage(center,x,y,608*scale,342*scale);
  }
}

const scenes = Object.fromEntries(all('.scene').map(s => [s.id || s.classList[1], s]));
$('.hero-house').addEventListener('animationend', () => scenes.hero.classList.remove('first-visit'), {once:true});
function visible(name, show) {
  const node = scenes[name];
  const visibility = show ? 'visible' : 'hidden';
  if (node.style.visibility !== visibility) {
    node.classList.toggle('live', show);
    node.style.visibility = visibility;
    node.inert = !show;
    node.setAttribute('aria-hidden', String(!show));
  }
  return show;
}
let contactSource;
function prepareContactStill() {
  if (!contactStill.hasAttribute('src')) contactStill.src = contactPoster;
}
function prepareContactFilm(preload) {
  if (tabletDevice) {
    // Keep Safari's native range loading and its single inline video element across dialog moves.
    if (!forestFilm.hasAttribute('src')) {
      forestFilm.muted = true;
      forestFilm.playsInline = true;
      forestFilm.preload = 'auto';
      forestFilm.src = contactVideo;
      forestFilm.load();
    }
    return Promise.resolve(forestFilm.src);
  }
  if (!contactSource) {
    contactSource = (async () => {
      await selectContactEncode();
      let url = await mediaSource(contactVideo).catch(() => contactVideo);
      if (preload && !packagedMedia) {
        try {
          const response = await fetchFullFilm(url, preload.signal);
          if (!response.ok) throw new Error('Contact film unavailable');
          const blob = await readFilmBlob(response, preload.progress);
          if (forestFilm.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) return forestFilm.src;
          url = URL.createObjectURL(blob);
        } catch { /* The video element can retry the ordinary media URL. */ }
      }
      forestFilm.muted = true;
      forestFilm.playsInline = true;
      forestFilm.preload = 'auto';
      forestFilm.src = url;
      forestFilm.load();
      schedule();
      return url;
    })();
  }
  if (!preload && !packagedMedia && !forestFilm.hasAttribute('src')) {
    // An early enquiry can stream immediately while the full copy is warming.
    forestFilm.src = contactVideo;
    forestFilm.load();
  }
  return contactSource;
}
forestFilm.addEventListener('canplay', schedule);
forestFilm.addEventListener('pause', schedule);
forestFilm.addEventListener('error', () => {
  const fallback = tabletDevice ? scrubPath('contact','mobile') + '.mp4' : contactDefault;
  if (forestFilm.getAttribute('src') !== fallback) {
    contactVideo = fallback;
    forestFilm.src = fallback;
    forestFilm.load();
    schedule();
  }
});
const contactPlay = $('.contact-play');
function playContact(video) {
  video.dataset.starting = 'true';
  video.play().then(() => { contactPlay.hidden = true; }, error => {
    if (tabletDevice && error.name === 'NotAllowedError') contactPlay.hidden = false;
  }).finally(() => delete video.dataset.starting);
}
contactPlay.addEventListener('click', () => playContact(forestFilm));
function loopVideo(video, play) {
  if (play && video.hasAttribute('src') && !motion.matches && !document.hidden) {
    if (video.paused && !video.dataset.starting && contactPlay.hidden) playContact(video);
  } else if (!video.paused) video.pause();
}
const footer = $('#footer');
const themeColor = $('meta[name="theme-color"]');
const pageTheme = themeColor?.content;
const footerTheme = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim();
let footerThemeActive = false;
let mastScrollEdge = null, scrollDirection = 0;
let mastScrollAnimations = [];
let mastUsesVisualScroll = false;
function measureMastMotion() {
  for (const animation of mastScrollAnimations) animation.cancel();
  mastScrollAnimations = [];
  if (mastUsesVisualScroll || !adaptiveLayout.matches || width > 600 || motion.matches ||
      !window.ScrollTimeline || !CSS.supports('animation-range', '0px 300px')) return;

  const timeline = new ScrollTimeline({source:document.scrollingElement});
  const options = {timeline, rangeStart:'0px', rangeEnd:clamp(height * .42, 220, 440) + 'px',
    fill:'both', easing:'cubic-bezier(.333333,0,.666667,1)'};
  const u = width / 390;
  const large = 22 * u;
  const widths = letterWidths.map(w => large * w / 108);
  const gap = (width - 20 * u - widths.reduce((a,b) => a + b, 0)) / 4;
  const pose = (x,y,scale) => 'translate3d(' + x + 'px,' + y + 'px,0) scale(' + scale + ')';
  let left = 10 * u;
  logo.forEach((img,i) => {
    const h = large * letterHeights[i] / 108;
    img.style.height = h + 'px';
    const from = pose(left, 18 * u + (large - h) / 2, 1);
    const to = pose(compactLogo.x + compactLogo.width * smallLeft[i], compactLogo.y, compactLogo.height / large);
    mastScrollAnimations.push(img.animate([{transform:from},{transform:to}], options));
    left += widths[i] + gap;
  });
  mastScrollAnimations.push(mastBar.animate([
    {transform:'translateY(' + 51.106 * u + 'px)'}, {transform:'translateY(0px)'}
  ], options));
}
function header(t, target, y) {
  const assemblyDistance = clamp(height * .42, 220, 440);
  const visualY = scrollAt(t);
  const usesVisualScroll = Math.min(visualY, y) < assemblyDistance && Math.abs(y - visualY) > .5;
  if (mastUsesVisualScroll !== usesVisualScroll) {
    mastUsesVisualScroll = usesVisualScroll;
    measureMastMotion();
  }
  const fraction = motion.matches ? Number(y > 0) : clamp(visualY / assemblyDistance);
  const openingProgress = ease(fraction);
  if (mastScrollEdge === null) mastScrollEdge = y;
  else if (Math.abs(y - mastScrollEdge) >= 16 || openingProgress < 1) {
    scrollDirection = Math.sign(y - mastScrollEdge);
    mastScrollEdge = y;
  }
  const enteringFooter = target >= END - .002;
  const footerBounds = enteringFooter ? footer.getBoundingClientRect() : null;
  const footerTop = footerBounds?.top ?? Infinity;
  const onDark = footerTop <= barHeight / 2;
  const viewHeight = footerBounds ? stageHeight() : 0;
  const visibleFooter = footerBounds ? Math.min(viewHeight, footerBounds.bottom) - Math.max(0, footerTop) : 0;
  const footerInView = visibleFooter > 1;
  const footerReady = footerInView && t >= formArrival && visibleFooter >= .98 * viewHeight;
  const progress = openingProgress;
  if (footerThemeActive !== footerInView) {
    footerThemeActive = footerInView;
    document.documentElement.classList.toggle('footer-theme', footerInView);
    if (themeColor) themeColor.content = footerInView ? footerTheme : pageTheme;
  }
  mast.classList.toggle('on-dark', onDark);
  const bar = barHeight;
  const adapted = adaptiveLayout.matches;
  const phone = width <= 600;
  const headerUnit = width / (phone ? 390 : 768);
  const edge = adapted ? (phone ? 10 : 17.5) * headerUnit : width <= 600 ? 10 : width * 20 / 1920;
  const large = adapted ? (phone ? 22 : 40.5) * headerUnit : portrait ? Math.min(width * .061, 72) : Math.min(width * .05625, height * .16);
  const top = adapted ? (phone ? 18 : 25.5) * headerUnit : portrait ? 18 : edge;
  const compact = compactLogo.height;
  const compactWidth = compactLogo.width;
  mast.classList.toggle('is-compact', progress === 1);
  const fullWidths = letterWidths.map(w => large * w / 108);
  const gap = (width - 2 * edge - fullWidths.reduce((a, b) => a + b, 0)) / 4;
  let left = edge;
  const openingBarTop = adapted ? (phone ? 51.106 : 80) * headerUnit : top + large + (portrait ? 12 : edge);
  mastBar.style.setProperty('--mast-progress', progress);
  mastBar.style.setProperty('--rule-opacity', 1 - ease(range(fraction, 0, .65)));
  if (!mastScrollAnimations.length) {
    mastBar.style.transform = 'translateY(' + openingBarTop * (1 - openingProgress) + 'px)';
    const scale = 1 + (compact / large - 1) * openingProgress;
    logo.forEach((img, i) => {
      const x = left + (compactLogo.x + compactWidth * smallLeft[i] - left) * openingProgress;
      const openingHeight = large * letterHeights[i] / 108;
      const openingY = top + (large - openingHeight) / 2;
      const yy = openingY + (compactLogo.y - openingY) * openingProgress;
      img.style.transform = 'translate3d(' + x + 'px,' + yy + 'px,0) scale(' + scale + ')';
      img.style.height = openingHeight + 'px';
      left += fullWidths[i] + gap;
    });
  }
  const movingDown = scrollDirection > 0;
  mast.classList.toggle('away', progress === 1 && !footerReady && (movingDown || footerInView));
  return openingBarTop + bar;
}
function setTitleFadeProgress(fade, progress) {
  if (progress !== fade.progress) {
    for (const animation of fade.animations) animation.currentTime = progress * fade.duration;
    fade.progress = progress;
  }
}
function title(name, t, a, b, c, d) {
  if (!visible(name, t >= a && t < d)) return;
  const exitOpacity = 1 - step(t, c, d);
  const fade = titleFades.get(name);
  if (!fade || motion.matches) {
    scenes[name].style.opacity = step(t, a, b) * exitOpacity;
    return;
  }
  scenes[name].style.opacity = exitOpacity;
  setTitleFadeProgress(fade, range(t, a, b));
}
function portraitOpeningScale() {
  return (width <= 600 ? 755 / 390 : 1505 / 768) * width / 1920;
}
function portraitRoofOffset() {
  return width <= 600 ? 1.03 * height - 258.32 * width / 390 : height - 442 * width / 768;
}
function houseTransform(scale, y) {
  return 'translate3d(' + (width - 1920 * scale) / 2 + 'px,' + y + 'px,0) scale(' + scale + ')';
}
let openingHouseAnimation;
let openingRewinding = false;
const phoneCopyCenter = () => height * .445 + 8.92 * width / 390;
const copyTravel = () => clamp(width * .036, 28, 78);
const copyTransform = center => 'translate3d(-50%,calc(' + center + 'px - 50%),0)';
let openingCopyAnimations = [];
function measureOpeningMotion() {
  for (const animation of openingCopyAnimations) animation.cancel();
  openingCopyAnimations = [];
  openingHouseAnimation?.cancel();
  openingHouseAnimation = null;
  if (openingRewinding || !touchViewport.matches || motion.matches ||
      !window.ScrollTimeline || !CSS.supports('animation-range', '0px 300px')) return;
  const timeline = new ScrollTimeline({source:document.scrollingElement});
  if (!adaptiveLayout.matches) return;
  openingHouseAnimation = pullback.animate([
    {transform:houseTransform(portraitOpeningScale(), portraitRoofOffset())},
    {transform:houseTransform(panoramaWidth / 1920, (height - panoramaWidth * 9 / 16) / 2)}
  ], {timeline, rangeStart:'0px',
    rangeEnd:scrollAt(panoramaFront) + 'px', fill:'both', easing:'cubic-bezier(.333333,.083333,.666667,.883333)'});
  if (width > 600) return;
  const center = phoneCopyCenter();
  const timing = {timeline, rangeStart:'0px', fill:'both', easing:'cubic-bezier(.333333,0,.666667,1)'};
  openingCopyAnimations = [
    intro.animate([{transform:copyTransform(center)}, {transform:copyTransform(center + copyTravel())}],
      {...timing, rangeEnd:scrollAt(.5) + 'px'}),
    intro.animate([{opacity:1}, {opacity:0}], {...timing, rangeEnd:scrollAt(.63) + 'px'})
  ];
}
function heroAndVillage(t, openingHeaderBottom) {
  const liftStart = motion.matches ? panoramaExit : panoramaLiftStart;
  const exitEnd = liftStart + overlapSpan;
  // On touch the forward animation uses the compositor scroll timeline. A fast
  // rewind must instead follow the visible house while physical scroll is ahead.
  if (adaptiveLayout.matches && touchViewport.matches) {
    const rewinding = !motion.matches && t <= panoramaFront && timeAt(scrollY) < t - .002;
    if (rewinding !== openingRewinding) {
      openingRewinding = rewinding;
      measureOpeningMotion();
    }
  }
  if (scenes.hero.classList.contains('first-visit')) {
    const arrival = step(t, 0, panoramaFront);
    scenes.hero.style.setProperty('--hero-arrival', arrival);
    scenes.hero.style.setProperty('--hero-rise', 62 * (1 - arrival) + '%');
    if (t >= panoramaFront) scenes.hero.classList.remove('first-visit');
  }
  const beforeTurn = t < panoramaFront;
  const flight = motion.matches ? step(t, 2.02, panoramaTurnEnd)
    : step(t, panoramaFront, panoramaTurnEnd, x => x * (.4 + x * (2.2 - 1.6 * x)));
  // Paint the first video pose while the front elevation still occupies the screen.
  const waitingForIndex = beforeTurn && villageMotion && !villageMotion.meta && !villageMotion.failed;
  const prepared = !waitingForIndex && t < exitEnd && showVillage(1 + 120 * flight);
  const showPanorama = !beforeTurn && prepared;
  if (t >= exitEnd && t < 5.12) showVillage(121,false);
  const mobile = width <= 600;
  const fullWidth = panoramaWidth;
  // The toolbar changes the visible height mid-swipe. Keep the opening
  // and the first panorama pose on the same stable vertical center.
  const openingHeight = adaptiveLayout.matches ? height : visibleStageHeight;
  if (visible('hero', !showPanorama && t < 2.1)) {
    const progress = motion.matches ? Number(t > .9)
      : step(t, 0, panoramaFront, x => x * (.25 + x * (2.15 - 1.4 * x)));
    const openingWidth = portrait ? width * (mobile ? 1.17 : 1.12) : width;
    // The reference shows 496px of the facade below the roof in a 1920×1080 frame.
    const roofY = portrait ? openingHeight * (mobile ? 1.01 : 1) - openingWidth * 496 / 1920
                           : Math.max(visibleStageHeight * 584 / 1080, visibleStageHeight - openingWidth * 496 / 1920);
    const openingScale = adaptiveLayout.matches ? portraitOpeningScale() : (openingWidth / 1920) * (1688 / 960);
    const fullScale = fullWidth / 1920;
    const scale = openingScale + (fullScale - openingScale) * progress;
    const roofOffset = adaptiveLayout.matches
      ? portraitRoofOffset()
      : roofY - 276 * openingScale;
    const fullTop = (openingHeight - fullWidth * 9 / 16) / 2;
    const y = roofOffset + (fullTop - roofOffset) * progress;
    if (!openingHouseAnimation) {
      const transform = houseTransform(scale, y);
      pullback.style.transform = transform;
      if (!adaptiveLayout.matches) heroGround.style.transform = transform;
    }
    const fade = heroCopyFade(t);
    if (fade < .25 && mast.classList.contains('skip-intro')) {
      for (const [node, delay] of heroText) playTextReveal(node, {delay});
    }
    if (!openingCopyAnimations.length) {
      const openingRoof = roofOffset + 274 * openingScale;
      const copyCenter = adaptiveLayout.matches
        ? mobile ? phoneCopyCenter() : openingHeight / 2 - 64 * width / 768
        : Math.min((openingHeaderBottom + roofY) / 2,
        openingRoof - (heroCopyHeight || intro.offsetHeight) / 2 - Math.max(18, width * .018));
      const descent = motion.matches ? 0 : step(t, 0, .5) * copyTravel();
      intro.style.transform = copyTransform(copyCenter + descent);
      intro.style.opacity = 1 - fade;
    }
  }
  if (visible('panorama', showPanorama)) {
    if (fullWidth < panoramaCover) {
      const scale = fullWidth / panoramaCover;
      const fill = surface(t, 2.32, 3.28);
      const zoom = scale + (1 - scale) * fill;
      const offset = (openingHeight - visibleStageHeight) * (1 - fill) / 2;
      villageCanvas.style.transform = 'translate3d(-50%,calc(-50% + ' + offset + 'px),0) scale(' + zoom + ')';
    }
    if (adaptiveLayout.matches) scenes.panorama.style.setProperty('--still',step(t,panoramaTurnEnd,panoramaExit));
    slideSceneUp(scenes.panorama, referenceTravel(t, liftStart, exitEnd));
  }
  title('shape-title', t, panoramaExit + .55 * overlapSpan, panoramaExit + overlapSpan, 5.22, 5.86);
}
// A single monotone pose axis spans both clips. Pose 150 is also the
// first morph pose. Cards and the section exit follow the same clock.
function housePoseAt(t) {
  return 1 + 149 * referenceTravel(t,5.23,6.78)
    + 180 * (step(t,8.15,9.47) + step(t,10.39,11.79));
}
const firstPlan = 7.08;
// Keep the first and last authored card centers after removing one variation.
const cardPitch = 5.58 / (planCards.length - 1);
const planSpan = (planCards.length - 1) * cardPitch;
let planUnit, planHeight, widePlanSpacing;

// Reading stops refer to fully revealed poses on the original timeline.
const titleReadingTimes = [5.08, facadeMaskEnd, wallTitleStop];
let titleReadingStops = [];

// Plan spacing controls the gap, while the vertical cards travel at page speed.
function sceneScrollAt(time) {
  return time * unit + clamp(time - firstPlan, 0, planSpan) * (planUnit - unit);
}

function scrollAt(time) {
  let y = sceneScrollAt(time);
  for (const stop of titleReadingStops) {
    if (time <= stop.time) break;
    y += height / 2;
  }
  return y;
}

function timeAt(y) {
  for (const stop of titleReadingStops) {
    if (y < stop.y) break;
    if (y <= stop.y + height / 2) return stop.time;
    y -= height / 2;
  }
  const planDistance = clamp(y - firstPlan * unit, 0, planSpan * planUnit);
  return (y - planDistance) / unit + planDistance / planUnit;
}
// Page scroll is the single timeline for the rail, the morph and the descent.
// A horizontal gesture seeks along that same timeline without scrolling into another chapter.
const planGallery = {at:t => Math.round(planPosition(t)), last:planCards.length - 1, time:index => firstPlan + index * cardPitch};
const planPoses = orderedPlans.map(i => ({45:morphEnd,75:morphStart,125:morphMiddle})[catalog.plans[i].m2]);
function planPosition(t) {
  const raw = clamp((t - firstPlan) / cardPitch,0,planGallery.last);
  return motion.matches ? Math.round(raw) : raw;
}
function seekPlan(position) {
  const bounded = clamp(position,0,planGallery.last);
  seekPage(scrollAt(planGallery.time(bounded)));
}
let planDrag = null;
planTrack.addEventListener('pointerdown', event => {
  if (!plansOpen || !event.isPrimary || event.button !== 0) return;
  planDrag = {id:event.pointerId,x:event.clientX,y:event.clientY,start:planPosition(current),horizontal:false};
});
planTrack.addEventListener('pointermove', event => {
  if (!planDrag || event.pointerId !== planDrag.id || !planStride) return;
  const dx = planDrag.x - event.clientX, dy = planDrag.y - event.clientY;
  if (!planDrag.horizontal) {
    if (Math.max(Math.abs(dx),Math.abs(dy)) < 6) return;
    if (Math.abs(dy) > Math.abs(dx)) { planDrag = null; return; }
    planDrag.horizontal = true;
    planTrack.setPointerCapture(event.pointerId);
  }
  seekPlan(planDrag.start + dx / planStride);
});
planTrack.addEventListener('pointerup', event => {
  if (!planDrag || event.pointerId !== planDrag.id) return;
  if (planDrag.horizontal) {
    const dx = planDrag.x - event.clientX;
    const fraction = dx / planStride;
    const move = Math.abs(dx) >= 30 && Math.abs(fraction) < .5 ? Math.sign(dx) : fraction;
    selectGallery(planGallery,Math.round(planDrag.start + move));
  }
  planDrag = null;
});
planTrack.addEventListener('pointercancel', () => { planDrag = null; });
planTrack.addEventListener('wheel', event => {
  if (!plansOpen || event.ctrlKey || event.metaKey || !event.cancelable) return;
  const horizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY);
  if (!horizontal && !event.shiftKey) return;
  const delta = (horizontal ? event.deltaX : event.deltaY) * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? width : 1);
  event.preventDefault();
  seekPlan((timeAt(scrollY) - firstPlan) / cardPitch + delta / planStride);
}, {passive:false});
planTrack.addEventListener('keydown', event => {
  if (!plansOpen) return;
  const index = selectedSlide?.gallery === planGallery ? selectedSlide.slide : selectedPlan;
  const next = {ArrowLeft:index - 1, ArrowRight:index + 1, Home:0, End:planGallery.last};
  if (!Object.hasOwn(next,event.key)) return;
  event.preventDefault();
  event.stopPropagation();
  selectGallery(planGallery,next[event.key]);
});
const portraitPlanUnit = () => width <= 600 ? Math.min(width / 390, height / 844) : Math.min(width / 768, height / 1194);
// Fit the longest roof once so the camera does not counter-animate the morph.
const portraitModelWidth = () => (width <= 600 ? 390 : 822) * portraitPlanUnit();
const portraitPlanCenter = () => height - (width <= 600 ? 662 : 934) * portraitPlanUnit();
function renderPlanRail(t) {
  const adapted = adaptiveLayout.matches;
  const start = adapted ? 5.55 : 6.65;
  const open = t >= start && t < (adapted ? 13.86 : 13.32);
  planTrack.hidden = !open;
  planTrack.tabIndex = open ? 0 : -1;
  if (open) {
    if (!plansOpen) planCards.forEach(loadCard);
    if (!plansOpen || planTrackWidth !== width) {
      if (adapted) {
        const first = planCards[0].getBoundingClientRect();
        planStride = planCards[1].getBoundingClientRect().left - first.left;
        planFinalInset = (width - first.width) / 2 - (first.left - planTrack.getBoundingClientRect().left + planTrack.scrollLeft);
      } else {
        planStride = planCards[1].offsetLeft - planCards[0].offsetLeft;
      }
      planTrackWidth = width;
    }
    const position = planPosition(t), index = Math.round(position);
    const centering = adapted ? planFinalInset * clamp(position - planGallery.last + 1) : 0;
    planTrack.scrollLeft = position * planStride - centering;
    if (!plansOpen || index !== selectedPlan) {
      selectedPlan = index;
      const plan = catalog.plans[orderedPlans[index]];
      planTrack.setAttribute('aria-valuenow',index + 1);
      planTrack.setAttribute('aria-valuetext',plan.name + ', ' + plan.m2 + ' m², ' + plan.rooms + ' rooms');
    }
    if (adapted) {
      const entry = (1 - surface(t,start,6.26)) * 102;
      const exit = surface(t,12.85,13.82);
      planTrack.style.transform = 'translateY(' + (entry + 106 * exit) + '%)';
      planTrack.style.opacity = 1 - exit;
      planTrack.inert = exit === 1;
    } else {
      const exposure = surface(t,start,firstPlan) * (1 - surface(t,12.84,13.32));
      planTrack.style.transform = 'translateY(' + ((1 - exposure) * 102) + '%)';
    }
  }
  plansOpen = open;
}
let lastHouseAdvance = 0;
function paintHousePose(index, now, snap, settled) {
  const folder = index < morphStart ? orbitFolder : morphFolder;
  const position = index < morphStart ? index + 1 : index - morphStart + 1;
  const total = index < morphStart ? morphStart : sampleFrame(181);
  const motionReady = houseMotion?.config && (!houseMotion.downloadFinished || houseMotion.bytes);
  if (!motionReady || (house.bytes && !houseMotionVisible)) {
    houseMotionVisible = false;
    house.set(folder, position, total);
    return;
  }

  const shown = house.shown?.index;
  if (settled && shown === index && !houseMotionVisible) {
    house.used = true;
    return;
  }
  const masterReady = house.bytes || (!houseMotionVisible && house.frames.has(index));
  if (house.config && (masterReady || (settled && shown === index))) {
    // Use an exact master frame at rest, or continue in full resolution when its data is ready.
    if (masterReady || now - lastHouseAdvance >= 160) {
      house.set(folder, position, total, false);
      const master = house.frames.get(index);
      if (master) {
        house.paint(master, folder, index);
        houseMotionVisible = false;
        return;
      }
    } else schedule();
  }

  houseMotion.set(folder, position, total, false);
  house.wanted = houseMotion.wanted;
  house.used = true;
  const next = houseMotion.frameBetween(index, snap ? undefined : shown);
  if (next == null || next === shown) return;
  house.paint(houseMotion.frames.get(next), next < morphStart ? orbitFolder : morphFolder, next, false, houseMotion.meta);
  houseMotionVisible = true;
}

function showHousePose(target, follow = true) {
  const index = target < morphStart ? target - 1 : target;
  const painted = house.shown?.index;
  const now = performance.now();
  const snap = motion.matches || focusOnArrival || (tabletDevice && house.failed) || !follow;
  let next = index;
  if (!snap && painted != null && index >= morphStart) {
    // Advance from the frame actually displayed, including while decoding trails a quick gesture.
    if (painted < morphStart) {
      next = morphStart;
    } else {
      let distance = index - painted;
      if ((index - morphMiddle) * (painted - morphMiddle) < 0) distance = morphMiddle - painted;
      const bufferedEnd = houseMotionVisible && distance > 0 && houseMotion?.download
        ? houseMotion.download.bufferedIndex : Infinity;
      const lead = Math.max(0, bufferedEnd - painted);
      const elapsed = now - lastHouseAdvance;
      // Spend a small buffer over several paints so the turn keeps moving while the next group arrives.
      const speed = .22 + .78 * range(lead, 12, 48);
      const interval = 16 + 36 * (1 - range(lead, 8, 28));
      if (lead > 0 && elapsed < interval && lead < 28) {
        house.used = houseMotion.used = true;
        schedule();
        return;
      }
      const budget = clamp(Math.round(elapsed * .22 * speed), 1, lead < 28 ? 2 : 6);
      next = painted + clamp(distance, -budget, Math.min(budget, lead));
    }
  }
  paintHousePose(next, now, snap, next === index);
  const shown = house.shown?.index;
  if (shown != null && shown !== painted) {
    lastHouseAdvance = now;
    if (shown !== index) schedule();
  }
}
function houseAndPlans(t) {
  const active = visible('geometry', t >= 5.12 && t < interiorArrival);
  if (t > (tabletDevice ? 3.2 : 4.4) && t < 5.12) {
    // Only the entrance pose is needed while the panorama is still on screen.
    showHousePose(1, false);
  }
  if (!active) {
    plansOpen = false;
    return;
  }
  const arrival = reveal(t, 5.12, 6.03);
  modelFrame.style.translate = arrival < 1 ? '0 ' + (1 - arrival) * height * .7 + 'px' : '';
  if (usesPlanRail()) renderPlanRail(t);
  else planCards.forEach((card, i) => {
    const center = firstPlan + i * cardPitch;
    const offset = t - center;
    const distance = Math.abs(offset);
    // In motion the viewport itself clips entry and exit. The broad window
    // only culls cards that are already fully outside it at every supported size.
    const show = motion.matches ? i === Math.round((t - firstPlan) / cardPitch) : distance < 2;
    card.style.display = show ? '' : 'none';
    if (!show) return;
    loadCard(card);
    const travel = motion.matches ? 0 : scrollAt(t) - scrollAt(center);
    // Fade only the short portion that is actually crossing a screen edge.
    const top = height * .52 - travel - planHeight / 2;
    const visibleShare = clamp(Math.min(height - top, top + planHeight) / planHeight);
    card.style.opacity = motion.matches ? 1 : 1 - widePlanSpacing * (1 - ease(clamp(visibleShare / .28)));
    card.style.transform = portrait
      ? 'translate(-50%,' + (-travel) + 'px)'
      : 'translateY(calc(' + (height * .52 - travel) + 'px - 50%))';
  });
  if (t >= 13.86) {
    if (landscapePlans.matches) {
      modelFrame.style.width = '';
      modelFrame.style.left = '';
    }
    showHousePose(morphEnd, false);
    return;
  }
  modelFrame.style.visibility = '';
  house.canvas.style.transform = '';
  if (!adaptiveLayout.matches) modelFrame.style.top = '';
  let pose = Math.round(housePoseAt(t));
  if (usesPlanRail()) {
    const position = planPosition(t), index = Math.floor(position);
    const from = planPoses[index], to = planPoses[Math.min(index + 1,planGallery.last)];
    if (t >= 6.78) pose = Math.round(from + (to - from) * (position - index));
  }
  if (adaptiveLayout.matches) {
    const from = portraitPlanCenter();
    const settle = surface(t,12.85,13.52);
    modelFrame.style.top = (from + (height / 2 - from) * settle) + 'px';
    modelFrame.style.width = portraitModelWidth() + 'px';
  }
  if (landscapePlans.matches) {
    const leave = surface(t,13.04,13.82);
    modelFrame.style.left = (26 + 24 * leave) + '%';
    modelFrame.style.width = (50 + 50 * leave) + '%';
  }

  showHousePose(pose);
}
// Integrate a short acceleration into one constant rate through the mask.
function turnProgress(t, start, end) {
  if (motion.matches) return 0;
  const ramp = .26;
  const elapsed = clamp(t - start, 0, end - start);
  const distance = elapsed < ramp ? elapsed * elapsed / (2 * ramp) : elapsed - ramp / 2;
  return distance / (end - start - ramp / 2);
}
function modelDisplayWidth() {
  if (adaptiveLayout.matches) return portraitModelWidth() * 32 / 27;
  return portrait ? width * 1.1 : Math.min(width, height * 16 / 9) * 1.111;
}
// Join the two existing sizes through their authored middle pose. Both
// halves have the same nonzero speed at the join, with zero speed at rest.
function apertureProgress(t, start, middle, end, share) {
  const first = middle - start, last = end - middle;
  const speed = 1.5 * Math.min(share / first, (1 - share) / last);
  if (t < middle) {
    const x = range(t, start, middle);
    return share * ease(x) + speed * first * x * x * (x - 1);
  }
  const x = range(t, middle, end);
  return share + (1 - share) * ease(x) + speed * last * x * (1 - x) ** 2;
}
function facade(t) {
  const adapted = adaptiveLayout.matches;
  const maskEnd = facadeMaskEnd;
  const maskStart = adapted ? Math.min(15.62, maskEnd - overlapSpan) : maskEnd - overlapSpan;
  const lastPose = sampleFrame(150, facadeSamples);
  const folder = facadeFolder;
  if (t > 12.6 && t < 13.86) facadePose.set(folder, 1, lastPose, false);
  if (t >= interiorArrival && t < interiorArrival+1) facadePose.set(folder,lastPose,lastPose,false);
  if (!visible('facades', t >= 13.86 && t < interiorArrival)) return;

  const turnStart = 15.10;
  const pull = reveal(t, 13.86, turnStart);
  const turn = turnProgress(t, turnStart, maskEnd);
  const pose = Math.round(sampleFrame(1 + 149 * turn, facadeSamples));

  // Keep the outgoing 45 m² image throughout the pullback. The center turn
  // continues from the same morph scene at this final scale.
  const openingWidth = modelDisplayWidth();
  const morphScale = openingWidth * 9 / 16 / 1280;
  const startScale = morphScale * 1014 / 300;
  const phone = width <= 600;
  const u = Math.min(width / (phone ? 390 : 768), height / (phone ? 844 : 1194));
  const endScale = adapted ? (phone ? 96 : 182) / 301 * u : Math.min(width / 1920, height / 1080);
  const scale = startScale * Math.pow(endScale / startScale, pull);
  const openingY = adapted ? height / 2 : height * (portrait ? .36 : .5);
  const centerY = openingY + (height / 2 + (adapted ? 0 : 27 * endScale) - openingY) * pull;

  // At entry, every neighbour is outside the actual viewport. At rest the
  // three rows and columns use the available width and height independently.
  const startX = Math.max(608 * startScale, width / 2 + 304 * startScale);
  const startY = Math.max(342 * startScale, Math.max(openingY, height - openingY) + 171 * startScale);
  const spacing = 1 - (1 - pull) ** 2;
  const pitchX = startX + (width * 608 / 1920 - startX) * spacing;
  const pitchY = startY + (height * 342 / 1080 - startY) * spacing;
  // Project the same nine atlas cells onto the authored portrait positions.
  // Offsets use the centre home as origin throughout the pullback and turn.
  const centers = adapted ? facadeTiles.map((_, i) => {
    const col = i % 3 - 1, row = Math.floor(i / 3) - 1;
    const x = phone ? col * (row ? 111 : 138) : col * 244;
    const y = phone ? row * (col ? 198 : 334) : row * 347;
    return [width / 2 + col * startX * (1 - spacing) + x * u * spacing,
      centerY + row * startY * (1 - spacing) + y * u * spacing];
  }) : null;
  facadeLayout = {centerY, pitchX, pitchY, scale, centers};
  // The CSS tiles may still be loading after a direct or reverse entry.
  // The movie's first frame contains that same grid at the pullback scale.
  const posterReady = packagedMedia || (facadePreview.complete && facadePreview.naturalWidth > 0);
  const useAtlas = pose > 1 || (adapted && (pull === 1 || !posterReady));
  if (pose === 1 && (!useAtlas || pull < 1)) facadePose.shown = null;
  if (facadeMotion && facadePose === facadeMotion) {
    if (facadeMotion.failed || (facadeMotion.downloadFinished && !facadeMotion.bytes)) {
      facadePose = facadeMaster;
    } else if (facadeMaster.bytes && facadeMaster.config) {
      facadeMaster.set(folder, pose, lastPose, false);
      if (facadeMaster.frames.has(pose - 1)) facadePose = facadeMaster;
    }
  }
  const ready = facadePose.set(folder, pose, lastPose, useAtlas);
  const havePose = ready && (pose > 1 || facadePose.shown?.position === 1);
  const keepAtlas = adapted && !posterReady && !facadeCanvas.hidden;
  const rotating = useAtlas && (havePose || keepAtlas);
  const posterCenter = !rotating && posterReady &&
    !(house.shown?.folder === morphFolder && house.shown.position === sampleFrame(181));
  facadeTiles[4].hidden = !posterCenter;
  if (adapted) modelFrame.style.width = portraitModelWidth() + 'px';
  if (!rotating) {
    modelFrame.style.top = centerY + 'px';
    house.canvas.style.transform = 'scale(' + scale / startScale + ')';
    facadeTiles.forEach((tile, i) => {
      const x = (centers ? centers[i][0] : width / 2 + (i % 3 - 1) * pitchX) - 304 * scale;
      const y = (centers ? centers[i][1] : centerY + (Math.floor(i / 3) - 1) * pitchY) - 171 * scale;
      tile.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')';
    });
  }
  if (field.hidden !== rotating) {
    field.hidden = rotating;
    facadeCanvas.hidden = !rotating;
  }
  modelFrame.style.visibility = rotating || posterCenter ? 'hidden' : '';
  const middle = adapted ? 16.08 : 16.60;
  const windowScale = adapted ? u : Math.min(width / 1920, height / 1080);
  const windowW = (adapted ? (phone ? 295 : 561) : 775) * windowScale;
  const windowH = (adapted ? (phone ? 180 : 342) : 472) * windowScale;
  const share = (windowW / width + windowH / height) / 2;
  const progress = apertureProgress(t, maskStart, middle, maskEnd, share);
  const first = motion.matches ? step(t, maskStart, adapted ? middle : maskEnd) : range(progress, 0, share);
  const last = motion.matches ? (adapted ? step(t, 16.20, maskEnd) : first) : range(progress, share, 1);
  const maskOpacity = ease(first);
  // Start once the title window has room for the words and finish as it fills the viewport.
  const textProgress = motion.matches ? first : range(progress, .85 * share, 1);
  const fade = titleFades.get('facades');
  if (fade && !motion.matches) setTitleFadeProgress(fade, textProgress);
  const copyOpacity = fade && !motion.matches ? 1 : textProgress;
  if (adapted) {
    const w = windowW * first + (width - windowW) * last;
    const h = windowH * first + (height - windowH) * last;
    const panel = $('.mask-title');
    const radius = 140 * u * (1-last);
    panel.style.clipPath = 'inset(' + (height-h)/2 + 'px ' + (width-w)/2 + 'px round ' + radius + 'px)';
    panel.style.opacity = maskOpacity;
    panel.style.setProperty('--title-lift',last);
    panel.firstElementChild.style.transform = 'none';
    panel.firstElementChild.style.opacity = copyOpacity;
    $('.mask-shade').style.opacity = .4 * maskOpacity;
    return;
  }
  // Desktop storyboard: the rounded title window reaches its authored pose
  // before expanding to fill the screen. Both phases follow scroll in reverse.
  $('.mask-shade').style.opacity = .4 * maskOpacity + .18 * ease(last);
  const maskTitle = $('.mask-title');
  const clipPosition = motion.matches ? first : progress;
  if (clipPosition !== maskClipPosition) {
    const left = (width - windowW * first) * (1 - last) / 2;
    const top = (height - windowH * first) * (1 - last) / 2;
    const radius = 140 * windowScale * (1 - last);
    maskTitle.style.clipPath = 'inset(' + top + 'px ' + left + 'px round ' + radius + 'px)';
    maskClipPosition = clipPosition;
  }
  maskTitle.style.opacity = maskOpacity;
  const heading = maskTitle.firstElementChild;
  heading.style.transform = 'none';
  heading.style.opacity = copyOpacity * (1 - .72 * step(t, facadeMaskEnd, interiorArrival));
}
const playingCardLines = new Map();

function measureCardLines(node) {
  const text = node.firstChild;
  if (!(text instanceof Text) || !text.data.trim()) return;
  const range = document.createRange();
  const starts = [0];
  let lineTop;
  for (const word of text.data.matchAll(/\S+/g)) {
    range.setStart(text, word.index);
    range.setEnd(text, word.index + word[0].length);
    const top = range.getBoundingClientRect().top;
    if (lineTop != null && Math.abs(top - lineTop) > 1) starts.push(word.index);
    lineTop = top;
  }
  return {node, text, lines:starts.map((start, i) => text.data.slice(start, starts[i + 1]))};
}

function revealCardLines(fields, startDelay = 0) {
  for (const node of fields) playingCardLines.get(node)?.();
  if (motion.matches || !Element.prototype.animate) return;
  // Read every natural line before inserting the masks. Restore the original
  // text at rest so later typography or viewport changes can wrap it normally.
  const measured = fields.map(measureCardLines).filter(Boolean);
  let delay = startDelay;
  for (const {node, text, lines} of measured) {
    const masks = lines.map(line => {
      const mask = document.createElement('span');
      const copy = document.createElement('span');
      mask.className = 'card-line-mask';
      copy.className = 'card-line';
      copy.textContent = line;
      mask.append(copy);
      return mask;
    });
    node.replaceChildren(...masks);
    const animations = masks.map(mask => {
      const animation = mask.firstChild.animate([{transform:'translateY(120%)'}, {transform:'translateY(0)'}],
        {duration:570, delay, easing:'cubic-bezier(.22,1,.36,1)', fill:'backwards'});
      delay += 72;
      return animation;
    });
    function finish() {
      if (playingCardLines.get(node) !== finish) return;
      playingCardLines.delete(node);
      if (node.firstChild === masks[0]) node.replaceChildren(text);
      for (const animation of animations) animation.cancel();
    }
    playingCardLines.set(node, finish);
    Promise.allSettled(animations.map(animation => animation.finished)).then(finish);
  }
}
function finishCardLines() {
  for (const finish of playingCardLines.values()) finish();
}
motion.addEventListener('change', finishCardLines);
const interiorCopy = $('.interior-copy');
const interiorTitle = $('#interior-title');
const interiorBody = $('#interior-description');
const interiorNumber = $('#interior-count strong');
const interiorSlider = $('#interior-slider');
const interiorLast = interiors.length - 1;
const interiorThumbFraction = () => adaptiveLayout.matches && width <= 600 ? 28.333 / 75 : isPortraitTablet() ? 58.333 / 145 : 7 / 18;
const interiorTextFields = [interiorTitle, interiorBody];
let interiorCopyShown = false;
let selectedSlide = null;
$('#interior-count span').textContent = ' — ' + interiors.length;
interiorSlider.setAttribute('aria-valuemax', interiors.length);
const interiorZoom = zoomGallery(interiors, interiorCopy, (index, revealCopy) => {
  for (const node of interiorTextFields) playingCardLines.get(node)?.();
  const {name, body} = catalog.interiors[index];
  interiorTitle.textContent = name;
  interiorBody.textContent = body;
  interiorNumber.textContent = index + 1;
  interiorSlider.setAttribute('aria-valuenow', index + 1);
  interiorSlider.setAttribute('aria-valuetext', (index + 1) + ' of ' + interiors.length + ', ' + name);
  interiorSlider.style.setProperty('--interior-progress', index / interiorLast);
  if (revealCopy) revealCardLines(interiorTextFields);
});

function slideSceneUp(scene, progress, leftPercent = 0) {
  scene.style.transform = 'translate3d(' + leftPercent + '%, ' + -progress * 101 + '%, 0)';
  scene.style.opacity = motion.matches ? 1 : referenceFade(progress);
}

function interior(t) {
  if (t > 14.5 && t <= facadeMaskEnd) interiors.slice(0, 3).forEach(loadImage);
  if (t >= interiorEnd && t < interiorEnd + 2 && scrollDirection < 0) interiors.slice(-3).forEach(loadImage);
  if (!visible('interiors', t > facadeMaskEnd && t < interiorEnd)) {
    interiorCopyShown = false;
    interiorZoom.reset();
    return;
  }
  const entrance = range(t, facadeMaskEnd, interiorArrival);
  const enter = reveal(t, facadeMaskEnd, interiorArrival);
  const exit = referenceTravel(t, interiorExitStart, interiorEnd);
  slideSceneUp(scenes.interiors, exit, (1 - enter) * 100);
  const copyVisible = !textRevealOverlay.open && entrance >= (motion.matches ? .5 : .67);
  interiorZoom.set(interiorGallery.at(t), copyVisible, steppingGallery === interiorGallery);
  interiorCopy.style.visibility = copyVisible ? 'visible' : 'hidden';
  if (copyVisible && !interiorCopyShown) revealCardLines(interiorTextFields);
  interiorCopyShown = copyVisible;
  interiorCard.style.opacity = reveal(entrance, .47, .77);
  interiorCard.style.setProperty('--divider-reveal', reveal(entrance, .61, .89));
  interiorCard.style.setProperty('--controls-reveal', reveal(entrance, .72, 1));
  interiorCard.inert = t < interiorArrival || exit > .35;
}
const wallStart = 25.48;
const wallRate = 215 / 3.9;
const wallFirstFrame = wallHolds[0][0];
const wallStops = [];
let wallEntranceFrame, wallFirstArrival, wallFadeStart, wallEnd;
let wallEntranceLoad;
function prepareWallEntrance(signal) {
  return wallEntranceLoad ??= wall.loadOnline({rangeOnly:true}).then(async () => {
    const first = Math.round(wallSample(wallEntranceFrame)) - 1;
    const last = wallSample(wallHolds[0][1] + 2) - 1;
    await Promise.allSettled([wall.warmRange(first, last, signal), wall.warmStills()]);
    if (wall.config && !wall.wanted && !signal?.aborted) wall.decodeGroup(first, true);
    schedule();
  });
}
function wallFrameAt(t) {
  if (t < wallFirstArrival) {
    const progress = range(t, wallStart, wallFirstArrival);
    const ramp = .30;
    const edge = Math.min(progress, 1 - progress);
    const distance = edge < ramp ? edge * edge / (2 * ramp) : edge - ramp / 2;
    const fraction = distance / (1 - ramp);
    return wallEntranceFrame + (wallFirstFrame - wallEntranceFrame) * (progress <= .5 ? fraction : 1 - fraction);
  }
  const next = wallStops.findIndex(stop => stop > t);
  if (next < 0) return wallHolds.at(-1)[0];
  const start = wallStops[next - 1], end = wallStops[next];
  // The repeated source frames look identical. Use the available scroll
  // distance for the moving part between two readable poses.
  const from = wallHolds[next - 1][1];
  const to = wallHolds[next][0];
  return from + (to - from) * ease(range(t, start, end));
}
const wallTextFields = wallCards.map(card => Array.from(card.querySelectorAll('h3 > span, .wall-copy > p')));
const wallCardFadeOut = 220;
scenes.wall.style.setProperty('--wall-card-fade-out', wallCardFadeOut + 'ms');
wallCards.forEach(card => card.setAttribute('aria-hidden', 'true'));
let activeWallCard = -1;
function showWallCard(index) {
  if (activeWallCard === index) return;
  const previous = wallCards[activeWallCard];
  if (previous) {
    previous.classList.remove('wall-card-visible');
    previous.setAttribute('aria-hidden', 'true');
  }
  activeWallCard = index;
  if (index < 0) return;
  const wait = previous && !motion.matches ? wallCardFadeOut : 0;
  const card = wallCards[index];
  card.style.setProperty('--wall-card-wait', wait + 'ms');
  card.classList.add('wall-card-visible');
  card.setAttribute('aria-hidden', 'false');
  revealCardLines(wallTextFields[index], wait);
}
function paintWallLayers(t, opacity) {
  const upcoming = wallStops.findIndex(stop => t < stop);
  const group = upcoming < 0 ? wallStops.length - 1 : upcoming;
  const currentGroupReady = wallLayers.slice(0, wallLayerEnds[group]).every(layer => layer.ready);
  loadWallLayers(Math.min(group + (currentGroupReady ? 2 : 1), wallStops.length));
  wallLayerStack.style.opacity = opacity;
  let readyGroups = 0;
  for (const [i, end] of wallLayerEnds.entries()) {
    const layers = wallLayers.slice(wallLayerEnds[i - 1] ?? 0, end);
    const ready = readyGroups === i && layers.every(layer => layer.ready);
    if (ready) readyGroups++;
    const start = i === 0 ? wallStart : wallStops[i-1];
    const travel = ready ? range(t, start, wallStops[i]) : 0;
    const progress = motion.matches ? Number(travel >= .5) : surfaceEase(travel);
    for (const layer of layers) {
      if (layer.progress === progress) continue;
      layer.progress = progress;
      const transform = 'translate3d(-50%,' + ((1 - progress) * height * .7) + 'px,0)';
      layer.image.style.transform = transform;
      if (layer.shadow) layer.shadow.style.transform = transform;
      layer.image.style.opacity = ease(range(progress, .12, .7));
    }
  }
  // The immediately higher layer casts onto this one as the gap closes.
  for (let index = 1; index < wallLayers.length; index++) {
    const receiver = wallLayers[index];
    if (!receiver.shadow) continue;
    const caster = wallLayers[index - 1];
    const gap = Math.abs(caster.progress - receiver.progress);
    const visible = Math.min(+caster.image.style.opacity, +receiver.image.style.opacity);
    receiver.shadow.style.opacity = visible * (1 - ease(range(gap, 0, .22)));
  }
  // Match the authored vertical center as each group joins the stack.
  const from = wallLayerLifts[Math.max(0, group - 1)];
  const to = wallLayerLifts[group];
  const settle = group > 0 && readyGroups > group ? surface(t, wallStops[group - 1], wallStops[group]) : 0;
  wallLayerStack.style.setProperty('--wall-lift', from + (to - from) * settle);
  return readyGroups ? wallHolds[readyGroups - 1][1] : 0;
}

function wallSystem(t) {
  const titleEntry = interiorExitStart + .9 * (interiorEnd - interiorExitStart);
  title('wall-title', t, titleEntry, wallTitleStop - .015, wallTitleExitStart, wallTitleExitEnd);
  const folder = wallFolder;
  const png = usesWallPng();
  scenes.wall.classList.toggle('with-png-layers', png);
  if (packagedMedia && t > 24.25 && t < wallStart) wall.set(folder, wallSample(wallEntranceFrame), wallSample(216), false);
  if (!png && t >= wallEnd && t < wallEnd+.45) wall.set(folder,wallSample(216),wallSample(216),false);
  if (!visible('wall', t >= wallStart && t < wallEnd)) {
    showWallCard(-1);
    return;
  }
  const frame = wallFrameAt(t);
  const still = wallHolds.find(([first, last]) => frame >= first && frame <= last);
  const pose = still ? still[0] : motion.matches ? Math.round(frame) : frame;
  const rise = surface(t, wallStart, wallFirstArrival);
  const opacity = rise * (motion.matches ? 1 - step(t, wallFadeStart, wallEnd)
    : referenceFade(range(t, wallFadeStart, wallEnd)));
  let paintedFrame;
  if (png) {
    paintedFrame = paintWallLayers(t, opacity);
  } else {
    wall.set(folder, wallSample(pose), wallSample(216));
    wall.canvas.style.opacity = opacity;
    paintedFrame = ((wall.shown?.position ?? -1) + 1) / 2;
  }
  // Let the visible materials lead the caption if a file is still decoding.
  const captionFrame = Math.min(frame, paintedFrame);
  const nextCard = t >= wallFadeStart || textRevealOverlay.open
    ? -1 : wallCardStarts.findLastIndex(start => captionFrame >= start);
  showWallCard(nextCard);
  wallCards.forEach((card, i) => {
    if (Math.abs(wallHolds[i][0] - frame) < 46) loadCard(card);
  });
}
const buildTextFields = Array.from(buildCopy.children);
let buildCopyShown = false;
const buildZoom = zoomGallery(stages, buildCopy, (index, revealCopy) => {
  for (const node of buildTextFields) playingCardLines.get(node)?.();
  const {name, kicker, body} = catalog.stages[index];
  buildTextFields[0].textContent = kicker;
  buildTextFields[1].textContent = name;
  buildTextFields[2].textContent = body;
  buildCount.querySelector('strong').textContent = index + 1;
  buildSlider.setAttribute('aria-valuenow', index + 1);
  buildSlider.setAttribute('aria-valuetext', (index + 1) + ' of ' + stages.length + ', ' + name);
  buildSlider.style.setProperty('--build-progress', index / buildLast);
  if (revealCopy) revealCardLines(buildTextFields);
});
function construction(t) {
  title('build-title', t, wallEnd, Math.min(wallEnd + .41, 31.07), 31.16, 31.72);
  if (t > 29.9 && t < 36.3) stages.forEach(loadImage);
  const filmPosition = motion.matches ? Number(t >= (filmArrival + formArrival) / 2) : step(t, filmSlideStart, formArrival);
  const filmOpacity = motion.matches ? filmPosition : step(t, filmArrival, filmSlideStart);
  const adapted = adaptiveLayout.matches;
  if (visible('construction', t >= buildEntry && filmPosition < 1)) {
    const travel = reveal(t, buildEntry, buildStart);
    // Let the paired panels travel a little farther in the middle and approach
    // the final position more gently. Both endpoints stay exactly in place.
    const entrance = travel + .25 * travel * travel * (1 - travel);
    const x = adapted ? 0 : 1 - entrance;
    const y = adapted ? entrance - 1 : 0;
    scenes.construction.style.transform = 'translate3d(' + (100 * x) + '%, ' + (100 * y) + '%, 0)';
    const cardReveal = ease(range(entrance, .45, 1));
    buildCard.style.setProperty('--card-overlap', 1 - cardReveal);
    buildCard.inert = entrance < .98 || t > filmArrival;
    buildFrame.style.opacity = filmPosition > 0 ? 0 : 1;
    buildFrame.inert = filmPosition > 0;
    const copyVisible = !textRevealOverlay.open && entrance >= .35;
    buildZoom.set(buildAt(t), copyVisible && t <= filmArrival, steppingGallery === buildGallery);
    buildCopy.style.visibility = copyVisible ? 'visible' : 'hidden';
    if (copyVisible && !buildCopyShown) revealCardLines(buildTextFields);
    buildCopyShown = copyVisible;
  } else {
    buildCopyShown = false;
    buildZoom.reset();
  }
  if (enquiryDialog.open) renderEnquiry(formArrival, 1, 1);
  else renderEnquiry(t, filmPosition, filmOpacity);
}

function renderEnquiry(t, filmPosition, filmOpacity) {
  if (t > 29.9) prepareContactStill();
  if (t > 34 && !motion.matches && !forestFilm.hasAttribute('src')) prepareContactFilm();
  const enquiry = visible('enquiry', filmOpacity > 0);
  const footerDeparture = range(t, END, END + height / unit);
  loopVideo(forestFilm, enquiry && footerDeparture < 1);
  if (!enquiry) return;
  // The same player fades over the gallery photo, then moves with the form.
  scenes.enquiry.style.setProperty('--contact-slide', filmPosition);
  filmWindow.style.opacity = filmOpacity;
  contactForm.inert = filmWindow.inert = filmPosition < 1;
}
let lastStoryTick = 0, lastStoryTarget = 0;
let stalledSince = 0, stalledFilm, previousPose;
let pacedSections = [];
function storyPosition(target, now) {
  const elapsed = Math.min(50, Math.max(0, now - lastStoryTick)) / 1000;
  const previousTarget = lastStoryTarget;
  lastStoryTarget = target;
  lastStoryTick = now;
  if (!openingRendered || focusOnArrival || motion.matches || target === current) return target;
  if (current >= firstPlan && current <= 13.86 && target >= firstPlan && target <= 13.86) return target;
  const direction = Math.sign(target - current);
  // Let a cold decoder paint intermediate angles before advancing the scene
  // past them. Reduced motion and chapter links bypass this visual clock.
  const film = current >= 5.23 && current <= 6.8 ? house
    : current > 15.10 && current <= 17.05 ? facadePose
    : current >= panoramaFront && current < panoramaLiftStart ? panoramaPlayer : null;
  const wanted = film?.wanted?.index, drawn = film?.shown?.index;
  const buffered = film?.bytes || (film === house && houseMotionVisible && houseMotion?.bytes);
  const stride = !packagedMedia && film === panoramaPlayer ? 6 : film === facadePose ? (film.bytes ? 12 : 36) : (buffered ? 8 : 24);
  const waiting = !film?.failed && wanted != null && (film !== facadePose || wanted > 0) &&
    (drawn == null || Math.abs(wanted - drawn) > stride);
  // On reversal the requested chapter can return to already buffered frames immediately.
  if (waiting && (drawn == null || direction === Math.sign(wanted - drawn))) {
    if (!stalledSince || stalledFilm !== film || previousPose !== drawn) stalledSince = now;
    stalledFilm = film;
    previousPose = drawn;
    if (now - stalledSince < 5000) return current;
  } else stalledSince = 0;

  if (direction < 0 && current <= panoramaFront && target < panoramaFront) {
    return Math.max(target, current - elapsed * 1.9);
  }
  for (let n = 0; n < pacedSections.length; n++) {
    const [start, end, rate] = pacedSections[direction > 0 ? n : pacedSections.length - 1 - n];
    // The final still follows wheel/touch travel directly, just like the hall.
    // If the camera turn is behind a fast gesture, pay off that distance over
    // several paints even when the physical scroll has already stopped.
    const scrollTravel = start === panoramaLiftStart
      ? direction * (clamp(target, start, end) - clamp(previousTarget, start, end)) : 0;
    if (direction > 0 && current < end && target > start) {
      if (current < start) return start;
      const stream = start === panoramaFront && panoramaPlayer === villageMotion ? villageMotion?.download
        : start === 15.10 && facadePose === facadeMotion ? facadeMotion?.download : null;
      const lead = stream ? stream.bufferedIndex - (wanted ?? 0) : Infinity;
      // Spend the buffered lead gradually so a cold turn can keep moving while
      // the remaining groups arrive, instead of repeatedly hitting their edge.
      // Hold at the last available angle instead of accumulating unseen poses at the edge.
      if (stream && lead <= 0 && wanted != null && film === facadeMotion) return current;
      const speed = stream ? rate * (.22 + .78 * step(lead, 4, 42)) : rate;
      return Math.min(target, end, current + Math.max(scrollTravel, elapsed * speed));
    }
    if (direction < 0 && current > start && target < end)
      return current > end ? end : Math.max(target, start, current - Math.max(scrollTravel, elapsed * rate));
  }
  return target;
}

function render() {
  raf = 0;
  if (loadingMedia) return;
  const y = window.scrollY;
  const target = timeAt(y);
  current = storyPosition(target, performance.now());
  if (current !== target) schedule();
  viewport.classList.toggle('finishing-story', target >= END && current < formArrival);
  if (!openingRendered) {
    openingRendered = true;
    if (y > 0) {
      mast.classList.add('skip-intro');
      scenes.hero.classList.remove('first-visit');
    }
  }
  if (!packagedMedia) prepareOnlineMedia(current);
  const openingHeaderBottom = header(current, target, y);
  heroAndVillage(current, openingHeaderBottom);
  houseAndPlans(current);
  facade(current);
  interior(current);
  wallSystem(current);
  construction(current);
  if (wheelStroke?.exitDelta) releaseGalleryExit();
  frameSequences.forEach(sequence => sequence.endRender());
  house.endRender();
  facadeMaster.endRender();
  facadeMotion?.endRender();
  houseMotion?.endRender();
  if (focusOnArrival && Math.abs(focusOnArrival.getBoundingClientRect().top) <= 2) {
    const target = focusOnArrival;
    focusOnArrival = null;
    if (target.id === 'contact') (enquiryRepeat.hidden ? enquiryName : enquiryRepeat).focus({preventScroll:true});
    else if (target.id === 'plans' && plansOpen) planTrack.focus({preventScroll:true});
    else target.focus({preventScroll:true});
  }
}
function schedule() { if (!raf) raf = requestAnimationFrame(render); }
function measurePanorama() {
  visibleStageHeight = viewport.clientHeight;
  panoramaCover = Math.max(width, visibleStageHeight * 16 / 9);
  panoramaWidth = portrait ? width * (width <= 600 ? 1.64 : 1.38) : Math.min(panoramaCover, width * 1.4);
  const fitted = panoramaWidth < panoramaCover;
  villageCanvas.style.left = villageCanvas.style.top = fitted ? '50%' : '';
  villageCanvas.style.width = fitted ? panoramaCover + 'px' : '';
  villageCanvas.style.height = fitted ? panoramaCover * 9 / 16 + 'px' : '';
  if (!fitted) villageCanvas.style.transform = '';
}
function measure() {
  if (touchViewport.matches && width !== viewport.clientWidth) {
    document.documentElement.style.removeProperty('--view');
    document.documentElement.style.setProperty('--stage-view', stageHeight() + 'px');
  }
  viewport.style.minHeight = '';
  const timelineHeight = parseFloat(getComputedStyle(viewport).minHeight);
  if (touchViewport.matches) {
    document.documentElement.style.setProperty('--view', timelineHeight + 'px');
    viewport.style.minHeight = '0';
  }
  const resized = unit && (width !== viewport.clientWidth || height !== timelineHeight);
  if (resized) finishCardLines();
  const previousTime = resized ? timeAt(window.scrollY) : null;
  // A title pose spans many scroll pixels. Preserve the reader's place within it on resize.
  const readingOffset = resized ? (window.scrollY - scrollAt(previousTime)) / height : 0;
  width = viewport.clientWidth;
  height = timelineHeight;
  portrait = adaptiveLayout.matches || matchMedia('(max-aspect-ratio:4/5)').matches;
  planTrack.hidden = false;
  planTrackWidth = 0;
  planDrag = null;
  plansOpen = false;
  planTrack.style.transform = '';
  planTrack.style.opacity = '';
  planTrack.inert = false;
  modelFrame.style.width = '';
  modelFrame.style.left = '';
  if (usesPlanRail()) {
    for (const card of planCards) {
      card.style.removeProperty('display');
      card.style.removeProperty('opacity');
      card.style.removeProperty('transform');
    }
    planTrack.setAttribute('role','slider');
    planTrack.setAttribute('aria-label','Floor plans');
    planTrack.setAttribute('aria-valuemin','1');
    planTrack.setAttribute('aria-valuemax',planCards.length);
  } else {
    for (const name of ['role','aria-label','aria-valuemin','aria-valuemax']) planTrack.removeAttribute(name);
    planTrack.removeAttribute('aria-valuenow');
    planTrack.removeAttribute('aria-valuetext');
    planTrack.removeAttribute('tabindex');
    planTrack.scrollLeft = 0;
  }
  // The scenes can be display:none here. Use the house's fitted 3:2 width
  // and the wall's resolved viewport-based CSS width, including overscan.
  const houseWidth = modelDisplayWidth() * 27 / 32;
  measurePanorama();
  const displayRaster = Math.min(3840, Math.ceil(panoramaCover * devicePixelRatio));
  village.setRasterWidth(desktopMaster ? 3840 : displayRaster);
  const wallWidth = parseFloat(getComputedStyle(wall.canvas).width);
  villageMotion?.setRasterWidth(displayRaster);
  house.setRasterWidth(houseUsesRanges ? 3840 : Math.min(tabletDevice ? 1440 : 3840, Math.round(houseWidth * devicePixelRatio)));
  wall.setRasterWidth(Math.min(1536, Math.round(wallWidth * devicePixelRatio)));
  const atlasDensity = Math.min(3840 / Math.max(width,height), Math.sqrt(3840 * 2160 / (width * height)));
  const density = tabletDevice ? Math.min(devicePixelRatio, 1920 / Math.max(width, height))
    : Math.min(devicePixelRatio, atlasDensity);
  facadeCanvas.width = Math.round(width * density);
  facadeCanvas.height = Math.round(height * density);
  facadeCanvas.getContext('2d')?.setTransform(facadeCanvas.width / width, 0, 0, facadeCanvas.height / height, 0, 0);
  facadePose.shown = null;
  maskClipPosition = null;
  const interiorGap = adaptiveLayout.matches ? (width <= 600 ? 10 : 10 * width / 768) : Math.max(6, width * 10 / 1920);
  interiorFrame.style.setProperty('--interior-gap', interiorGap + 'px');
  interiorSlider.style.setProperty('--thumb-height', interiorThumbFraction() * 100 + '%');
  const bar = $('.bar').getBoundingClientRect();
  const compact = $('.compact-wordmark img').getBoundingClientRect();
  barHeight = bar.height;
  compactLogo = {x:compact.left - bar.left, y:compact.top - bar.top, width:compact.width, height:compact.height};
  measureMastMotion();
  if (current < 2.1) heroCopyHeight = intro.offsetHeight || heroCopyHeight;
  unit = height * (portrait ? .82 : .75);
  overlapSpan = referenceCoverDistance * height / unit;
  buildEntry = buildStart - overlapSpan;
  interiorEnd = interiorExitStart + overlapSpan;
  const wallDisplay = scenes.wall.style.display;
  scenes.wall.style.display = 'block';
  const wallBounds = wall.canvas.getBoundingClientRect();
  const wallTop = wallBounds.top - viewport.getBoundingClientRect().top;
  scenes.wall.style.display = wallDisplay;
  const wallBottom = (height - wallTop) * 2560 / wallBounds.height;
  // The first layer starts off-screen and rises 36 source pixels per authored
  // frame. Begin at the visible edge; desktop and portrait crop it differently.
  wallEntranceFrame = clamp(1.25 + (2555 - wallBottom) / 36, 1, wallFirstFrame - 1);
  // Keep the first reveal at its existing position and shorten the remaining assemblies.
  const originalLead = wallTitleExitEnd + overlapSpan + .34 - wallStart;
  wallFirstArrival = wallStart + originalLead * .47;
  const layerCenter = ([first, last]) => (first + last) / 2;
  const firstCenter = layerCenter(wallHolds[0]);
  const lastCenter = layerCenter(wallHolds.at(-1));
  const assemblySpan = ((lastCenter - firstCenter) / wallRate + (wallStart + originalLead - wallFirstArrival)) * .86;
  wallHolds.forEach((hold, index) => {
    const share = (layerCenter(hold) - firstCenter) / (lastCenter - firstCenter);
    wallStops[index] = wallFirstArrival + share * assemblySpan;
  });
  wallFadeStart = wallStops.at(-1) + .36;
  wallEnd = wallFadeStart + .35;
  // A fast scroll still traverses the sweep of each filmed scene. Within the
  // plan rail the cards always follow the continuous page position directly.
  pacedSections = [[0, panoramaFront, 4], [panoramaFront, panoramaLiftStart, panoramaTurnRate], [panoramaLiftStart, 5.12, 2], [5.12, 6.8, 1.8], [firstPlan, 13.86, 6],
    [13.86, 15.10, 1.65], [15.10, 17.05, packagedMedia ? 1.65 : .77], [wallStart, wallEnd, 4],
    [filmArrival, filmSlideStart, 1.15], [filmSlideStart, formArrival, 2.2]];
  // The scene may be display:none on a direct link. Measure its actual card
  // template once per viewport size, outside the animation loop.
  const sample = planCards[0].cloneNode(true);
  sample.style.cssText = 'visibility:hidden';
  viewport.append(sample);
  planHeight = sample.getBoundingClientRect().height;
  sample.remove();
  widePlanSpacing = range(width / height, 1.15, 1.5);
  // Keep a vertical gap between consecutive cards, including those in opposite columns.
  const planPitch = usesPlanRail() ? height * (495 / 844) : planHeight + height * .12;
  planUnit = planPitch / cardPitch;
  titleReadingStops = titleReadingTimes.map(time => ({time, y:sceneScrollAt(time)}));
  story.style.height = 'calc(' + scrollAt(END) + 'px + var(--stage-view,var(--view)))';
  pageScroll?.resize();
  measureOpeningMotion();
  for (const [id, time] of chapters) document.getElementById(id).style.top = Math.round(scrollAt(time)) + 'px';
  if (previousTime !== null && previousTime <= END) {
    seekPage(scrollAt(previousTime) + readingOffset * height);
  }
  schedule();
}
function cancelPageScroll() {
  selectedSlide = null;
  focusOnArrival = null;
  if (pageScroll?.isSmooth) {
    pageScroll.stop();
    pageScroll.start();
  }
}

function seekPage(y) {
  cancelPageScroll();
  if (pageScroll) pageScroll.scrollTo(y, {immediate:true});
  else window.scrollTo({top:y, behavior:'instant'});
}

function setupPageScroll() {
  cancelPageScroll();
  cancelAnimationFrame(pageScrollFrame);
  pageScroll?.destroy();
  pageScroll = null;
  if (motion.matches || typeof Lenis !== 'function') return;
  pageScroll = new Lenis({
    duration:wheelScrollDuration,
    syncTouch:false,
    prevent:node => node.matches('dialog, input, textarea, select, [contenteditable]'),
    virtualScroll:({event, deltaX, deltaY}) => {
      if (event.defaultPrevented) return false;
      if (event.type !== 'wheel') return true;
      if (loadingMedia || !event.cancelable ||
          event.ctrlKey || event.metaKey || event.shiftKey || Math.abs(deltaX) > Math.abs(deltaY) ||
          textRevealOverlay.open || menu.open || enquiryDialog.open) return false;
      selectedSlide = null;
      return true;
    }
  });
  function advance(now) {
    const smooth = pageScroll.isSmooth;
    const before = smooth ? window.scrollY : null;
    pageScroll.raf(now);
    if (smooth && before !== window.scrollY) {
      // Render at the new position in this frame, including the pinned cards.
      if (raf) cancelAnimationFrame(raf);
      render();
    }
    pageScrollFrame = requestAnimationFrame(advance);
  }
  pageScrollFrame = requestAnimationFrame(advance);
}

let chapterTransition = null;
function endChapterTransition() {
  chapterTransition?.skipTransition();
  chapterTransition = null;
}
function landOnChapter(target) {
  seekPage(window.scrollY + target.getBoundingClientRect().top);
  focusOnArrival = target;
  render();
}
function visitChapter(target) {
  endChapterTransition();
  resetScrollInput();
  if (menu.open) {
    menuDestination = target;
    closeMenu();
    return;
  }
  const arrive = () => {
    const hash = '#' + target.id;
    if (location.hash !== hash) history.pushState(null, '', hash);
    landOnChapter(target);
  };
  if (motion.matches || !document.startViewTransition) return arrive();

  // Snapshot the outgoing viewport before closing its menu or changing scrollY.
  const transition = document.startViewTransition(() => {
    if (chapterTransition === transition) arrive();
  });
  chapterTransition = transition;
  transition.ready.catch(() => {}); // A newer link or history traversal can skip this reveal.
  transition.finished.then(() => {
    if (chapterTransition === transition) chapterTransition = null;
  });
}
window.addEventListener('popstate', () => {
  endChapterTransition();
  menuDestination = null;
  const target = document.getElementById(location.hash.slice(1));
  // Native history restoration runs after popstate and varies between engines.
  if (target?.classList.contains('anchor')) requestAnimationFrame(() => landOnChapter(target));
});
const menuButton = $('#menu-button');
const menuPanel = $('.menu-panel');
const menuClipped = 'inset(0 0 100% 0 round var(--menu-radius))';
const menuRevealed = 'inset(0 0 0% 0 round var(--menu-radius))';
let menuMotion, menuDestination = null, menuClosing = false;

function openMenu() {
  if (menu.open) return;
  if (menuClosing) {
    menu.addEventListener('close', openMenu, {once:true});
    return;
  }
  resetScrollInput();
  menuPanel.scrollTop = 0;
  menu.showModal();
  menuButton.setAttribute('aria-expanded','true');
  if (motion.matches || !menuPanel.animate) return;
  menuMotion = menuPanel.animate([{clipPath:menuClipped}, {clipPath:menuRevealed}],
    {duration:520, easing:'cubic-bezier(.18,.72,.22,1)'});
}
menuButton.addEventListener('click', openMenu);

function closeMenu() {
  if (!menu.open || menuClosing) return;
  menuClosing = true;
  if (motion.matches || !menuPanel.animate) return menu.close();
  menu.classList.add('menu-closing');
  const {clipPath} = getComputedStyle(menuPanel);
  menuMotion?.cancel();
  menuMotion = menuPanel.animate([{clipPath}, {clipPath:menuClipped}],
    {duration:290, easing:'cubic-bezier(.4,0,.2,1)', fill:'forwards'});
  menuMotion.finished.then(() => menu.close(), () => {});
}
$('#close-menu').addEventListener('click', closeMenu);
menu.addEventListener('cancel', event => {
  event.preventDefault();
  closeMenu();
});
menu.addEventListener('close', () => {
  if (menu.open) return;
  const restoreFocus = menuClosing;
  const destination = menuDestination;
  menuClosing = false;
  menuDestination = null;
  menuMotion?.cancel();
  menu.classList.remove('menu-closing');
  menuButton.setAttribute('aria-expanded','false');
  if (destination) visitChapter(destination);
  else if (restoreFocus) menuButton.focus({preventScroll:true});
});
menu.addEventListener('click', event => {
  if (event.target === menu) closeMenu();
});
motion.addEventListener('change', () => {
  if (!motion.matches) return;
  if (menuClosing) menu.close();
  else menuMotion?.cancel();
});
document.addEventListener('click', e => {
  const anchor = e.target.closest('a[href^="#"]');
  if (!anchor || e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  const target = document.getElementById(anchor.hash.slice(1));
  if (!target) return;
  e.preventDefault();
  visitChapter(target);
});
function interiorTime(index) {
  return interiorFirstStop + (interiorExitStart - interiorFirstStop) * index / interiorLast;
}
function interiorPosition(t) {
  const position = interiorLast * range(t, interiorFirstStop, interiorExitStart);
  const nearest = Math.round(position);
  return motion.matches || Math.abs(scrollAt(t) - slideY(interiorGallery, nearest)) <= .51 ? nearest : position;
}
const interiorGallery = {time:interiorTime, at:t => Math.round(interiorPosition(t)), last:interiorLast};
const buildGallery = {time:buildTime, at:buildAt, last:buildLast};

const scrollGalleries = [interiorGallery, buildGallery];
const slideY = (gallery, index) => Math.round(scrollAt(gallery.time(index)));

// The first photo is already readable just before its authored stop. A new
// gesture here should reveal photo two instead of reselecting the first.
function readingGallery(gallery, y) {
  const start = gallery === interiorGallery ? interiorArrival : buildStart - .1;
  return y >= Math.round(scrollAt(start)) && y <= slideY(gallery, gallery.last);
}

function galleryStep(y, delta) {
  const direction = Math.sign(delta);
  if (!direction) return null;
  // Visit galleries in travel order so a long upward impulse inside
  // construction cannot select the earlier interior gallery.
  const ordered = direction > 0 ? scrollGalleries : [buildGallery, interiorGallery];
  for (const gallery of ordered) {
    const first = slideY(gallery, 0), last = slideY(gallery, gallery.last);
    if (direction > 0 && y < first && readingGallery(gallery, y)) return {gallery, slide:1};
    if (y < first && y + delta >= first) return {gallery, slide:0};
    if (y > last && y + delta <= last) return {gallery, slide:gallery.last};
    if (y < first || y > last) continue;
    const slide = gallery.at(timeAt(y)) + direction;
    if (slide >= 0 && slide <= gallery.last) return {gallery, slide};
  }
  return null;
}

function selectGallery(gallery, index, sequential = false) {
  resetScrollInput();
  steppingGallery = sequential ? gallery : null;
  const slide = clamp(index, 0, gallery.last);
  const target = slideY(gallery, slide);
  // Park the page at the requested stop. The photo track finishes its own
  // transition even if native scrolling, a tap or another gesture intervenes.
  const inGallery = scrollGalleries.includes(gallery) && readingGallery(gallery, scrollY);
  if (inGallery || !pageScroll || Math.abs(target - window.scrollY) < 1) {
    seekPage(target);
    schedule();
    return;
  }
  const selection = selectedSlide = {gallery, slide};
  const isSlideGallery = scrollGalleries.includes(gallery);
  pageScroll.scrollTo(target, {
    duration:isSlideGallery ? slideTransitionDuration : .55,
    easing:isSlideGallery ? ease : surfaceEase,
    onComplete:() => { if (selectedSlide === selection) selectedSlide = null; }
  });
}

let finger = null;
function resetScrollInput() {
  steppingGallery = null;
  finger = null;
  wheelStroke = null;
  cancelPageScroll();
}

// One trackpad stroke can emit a long tail after the slide has landed.
let wheelStroke = null;
function continuesWheelStroke(stroke, delta, now, deltaMode) {
  const gap = now - stroke.last;
  const amount = Math.abs(delta);
  const same = Math.sign(delta) === stroke.direction;
  const approaching = slideInFlight();
  const paused = gap >= 65;
  // A spaced, uniform wheel detent can arrive before the photo animation ends.
  const tick = same && !stroke.hasTail && !approaching && (
    (amount === stroke.amount && (deltaMode === 1 || (gap >= 40 && amount >= 40))) ||
    (gap >= 90 && amount >= stroke.peak && amount <= stroke.peak * 1.15)
  );
  const rising = same && stroke.decayed && amount > stroke.amount;
  // A second, gentler flick grows from the trough, even after a much stronger first flick.
  const renewed = rising && (
    amount >= Math.max(18, stroke.peak * .65, stroke.amount * 2.5) ||
    (paused && amount >= Math.max(6, stroke.amount * 2)) ||
    (stroke.riseFrom != null && amount >= Math.max(6, stroke.riseFrom * 2, stroke.riseFrom + 4))
  );
  // Confirm a small reversal with a second packet so a solitary recoil stays in the tail.
  const reversed = !same && (amount >= Math.max(24, stroke.peak * .55) ||
    (paused && amount >= Math.max(8, stroke.amount * 2)) ||
    (stroke.opposite > 0 && stroke.opposite + amount >= 8));
  const settling = approaching && same && amount <= stroke.peak;
  const delayed = gap < 400 && same && stroke.decayed && amount <= Math.min(stroke.amount, stroke.peak * .25);
  if (tick || renewed || reversed || (gap >= 180 && !settling && !delayed)) return false;
  stroke.hasTail = true;
  stroke.last = now;
  // Only arm the gentle restart after a pause or a nearly stopped tail.
  if (same && paused) stroke.riseFrom = Math.min(stroke.amount, amount);
  else if (!rising) stroke.riseFrom = null;
  else if (stroke.amount <= 4) stroke.riseFrom ??= stroke.amount;
  stroke.opposite = same ? 0 : (stroke.opposite || 0) + amount;
  if (same) {
    stroke.peak = Math.max(stroke.peak, amount);
    stroke.decayed ||= amount < stroke.peak * .4 || (paused && amount <= stroke.amount);
    stroke.amount = amount;
  }
  return true;
}

function releaseGalleryExit() {
  const stroke = wheelStroke;
  const {gallery, slide} = stroke.step;
  const atEdge = Math.abs(scrollY - slideY(gallery, slide)) <= 1;
  if (document.hidden || performance.now() - stroke.last > 1500 || (!atEdge && !slideInFlight())) {
    wheelStroke = null;
    return;
  }
  const slider = gallery === interiorGallery ? interiorSlider : buildSlider;
  if (!atEdge || Number(slider.getAttribute('aria-valuenow')) !== slide + 1) return;
  wheelStroke = null;
  const distance = clamp(stroke.exitDelta, -height, height);
  if (pageScroll) pageScroll.scrollTo(scrollY + distance);
  else window.scrollBy({top:distance, behavior:'instant'});
}

window.addEventListener('wheel', event => {
  if (loadingMedia || textRevealOverlay.open || menu.open || enquiryDialog.open ||
      event.defaultPrevented || !event.cancelable || event.ctrlKey || event.metaKey || event.shiftKey ||
      Math.abs(event.deltaY) <= Math.abs(event.deltaX) ||
      event.target.closest?.('dialog, input, textarea, select, [contenteditable]')) return;
  const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? height : 1);
  const now = event.timeStamp;
  const amount = Math.abs(delta);
  const direction = Math.sign(delta);
  const previous = wheelStroke;
  if (previous?.exitDelta && previous.direction === direction && now - previous.last < 1500) {
    previous.exitDelta += delta;
    schedule();
    event.preventDefault();
    return;
  }
  if (previous && continuesWheelStroke(previous, delta, now, event.deltaMode)) {
    event.preventDefault();
    return;
  }
  const y = selectedSlide ? slideY(selectedSlide.gallery, selectedSlide.slide) : scrollY;
  const next = galleryStep(y, delta);
  wheelStroke = null;
  if (!next) {
    // Keep a distinct exit gesture until the boundary photo is visible.
    const step = previous?.step;
    if (step && direction === previous.direction && now - previous.selectedAt < 1500) {
      const edge = direction > 0 ? step.gallery.last : 0;
      const slider = step.gallery === interiorGallery ? interiorSlider : buildSlider;
      if (step.slide === edge && Math.abs(y - slideY(step.gallery, edge)) < 1 &&
          Number(slider.getAttribute('aria-valuenow')) !== edge + 1) {
        event.preventDefault();
        wheelStroke = {step, selectedAt:previous.selectedAt, last:now, direction, amount, peak:amount, exitDelta:delta};
        schedule();
      }
    }
    return;
  }
  event.preventDefault();
  selectGallery(next.gallery, next.slide, true);
  wheelStroke = {last:now, direction, amount, peak:amount, hasTail:false, decayed:false, step:next, selectedAt:now};
}, {passive:false,capture:true});

// Embedded browsers need not emit scrollend after an interrupted or restored scroll.
let gallerySettleTimer, pointerHeld = false;
function queueGallerySettle() {
  clearTimeout(gallerySettleTimer);
  const gallery = scrollGalleries.find(g => scrollY >= slideY(g, 0) && scrollY <= slideY(g, g.last));
  if (!gallery) return;
  gallerySettleTimer = setTimeout(() => {
    if (loadingMedia || document.hidden || pointerHeld || finger || menu.open || enquiryDialog.open) return;
    if (pageScroll?.isSmooth) {
      queueGallerySettle();
      return;
    }
    const index = selectedSlide?.gallery === gallery ? selectedSlide.slide : gallery.at(timeAt(scrollY));
    if (Math.abs(scrollY - slideY(gallery, index)) > .51) selectGallery(gallery, index);
  }, 160);
}
function slideInFlight() {
  return selectedSlide && scrollGalleries.includes(selectedSlide.gallery);
}
window.addEventListener('pointerdown', event => {
  // A tap on the moving photo must not discard its destination.
  pointerHeld = true;
  if (event.pointerType !== 'touch' && (!slideInFlight() || event.button === 1 ||
      event.clientX >= document.documentElement.clientWidth)) resetScrollInput();
}, {passive:true});
function releaseGalleryPointer() {
  pointerHeld = false;
  queueGallerySettle();
}
window.addEventListener('pointerup', releaseGalleryPointer, {passive:true});
window.addEventListener('pointercancel', releaseGalleryPointer, {passive:true});
window.addEventListener('blur', releaseGalleryPointer);
window.addEventListener('pageshow', queueGallerySettle);
document.addEventListener('visibilitychange', queueGallerySettle);
for (const dialog of [menu, textRevealOverlay]) dialog.addEventListener('close', queueGallerySettle);
window.addEventListener('popstate', resetScrollInput);
motion.addEventListener('change', () => {
  resetScrollInput();
  setupPageScroll();
});
window.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
      event.target.closest?.('input, textarea, select, [contenteditable]') ||
      !['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(event.key)) return;
  const direction = {ArrowUp:-1, PageUp:-1, ArrowDown:1, PageDown:1, ' ':event.shiftKey ? -1 : 1}[event.key];
  if (direction && !loadingMedia && !textRevealOverlay.open && !menu.open && !enquiryDialog.open &&
      !event.target.closest?.('button, a, [role="slider"]:not(#plans-cards)')) {
    const y = selectedSlide ? slideY(selectedSlide.gallery, selectedSlide.slide) : scrollY;
    const next = galleryStep(y, direction);
    if (next) {
      event.preventDefault();
      if (!event.repeat || !selectedSlide) selectGallery(next.gallery, next.slide, true);
      return;
    }
  }
  resetScrollInput();
});

const touchStepThreshold = 12;
function handleGallerySwipe(event) {
  if (!finger || event.touches.length > 1) return;
  const releasing = event.type === 'touchend';
  const touch = releasing ? event.changedTouches[0] : event.touches[0];
  if (!touch) return;
  const dx = finger.x - touch.clientX, dy = finger.y - touch.clientY;
  if (!finger.axis && Math.max(Math.abs(dx), Math.abs(dy)) >= 5) {
    finger.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
  }
  if (finger.axis === 'y') {
    if (!finger.inGallery) return;
    if (finger.stepped) {
      if (event.cancelable) event.preventDefault();
      return;
    }
    const next = galleryStep(finger.startY, dy);
    if (!next) return;
    if (event.cancelable) event.preventDefault();
    if (Math.abs(dy) >= touchStepThreshold) {
      const gesture = finger;
      selectGallery(next.gallery, next.slide, true);
      gesture.stepped = true;
      finger = gesture;
    }
    return;
  }
  if (!finger.interior || finger.axis !== 'x' || (!finger.dragged && Math.abs(dx) < touchStepThreshold)) return;
  if (event.cancelable) event.preventDefault();
  finger.dragged = true;
  if (releasing) {
    const direction = Math.abs(dx) >= touchStepThreshold ? Math.sign(dx) : 0;
    const target = direction > 0 ? Math.floor(finger.position) + 1
      : direction < 0 ? Math.ceil(finger.position) - 1 : Math.round(finger.position);
    selectGallery(interiorGallery, target);
  } else {
    const position = clamp(finger.position + clamp(dx / width, -1, 1), 0, interiorLast);
    seekPage(scrollAt(interiorTime(position)));
  }
}

// Outside the reading stops vertical touch remains native, including chapter exits.
window.addEventListener('touchstart', event => {
  if (!slideInFlight()) resetScrollInput();
  finger = null;
  if (event.touches.length !== 1 || !event.target.closest?.('.viewport') ||
      event.target.closest?.('a, button, [role="slider"]:not(#plans-cards)')) return;
  const interior = scenes.interiors.classList.contains('live');
  const inGallery = scrollGalleries.some(g => readingGallery(g, scrollY));
  if (!interior && !inGallery) return;
  const touch = event.touches[0];
  finger = {x:touch.clientX, y:touch.clientY, startY:scrollY, interior, inGallery, position:interiorPosition(timeAt(window.scrollY))};
}, {passive:true});
viewport.addEventListener('touchmove', handleGallerySwipe, {passive:false});
viewport.addEventListener('touchend', handleGallerySwipe, {passive:false});
function releaseGalleryTouch() {
  finger = null;
  schedule();
  queueGallerySettle();
}
window.addEventListener('touchend', releaseGalleryTouch, {passive:true});
window.addEventListener('touchcancel', releaseGalleryTouch, {passive:true});

interiorSlider.addEventListener('click', event => {
  const {top, height: trackHeight} = interiorSlider.getBoundingClientRect();
  const fraction = (event.clientY - top) / trackHeight;
  const thumb = interiorThumbFraction();
  const progress = clamp((fraction - thumb / 2) / (1 - thumb));
  interiorSlider.focus({preventScroll:true});
  selectGallery(interiorGallery, Math.round(progress * interiorLast));
});
buildSlider.addEventListener('click', event => {
  const {left, width} = buildSlider.getBoundingClientRect();
  buildSlider.focus({preventScroll:true});
  selectGallery(buildGallery, Math.floor(clamp((event.clientX - left) / width) * stages.length));
});
for (const [slider, gallery] of [[interiorSlider, interiorGallery], [buildSlider, buildGallery]]) {
  slider.addEventListener('keydown', event => {
    const index = selectedSlide?.gallery === gallery ? selectedSlide.slide : gallery.at(timeAt(window.scrollY));
    const choices = {ArrowDown:index + 1, ArrowRight:index + 1, ArrowUp:index - 1,
      ArrowLeft:index - 1, Home:0, End:gallery.last};
    if (!Object.hasOwn(choices, event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    selectGallery(gallery, choices[event.key]);
  });
}
// Keep the same fields, draft, video and responsive layout in both places.
const enquiryHome = document.createComment('Contact section');
scenes.enquiry.before(enquiryHome);
const enquiryDialogContent = enquiryDialog.querySelector('.enquiry-dialog-content');
const enquiryClose = enquiryDialog.querySelector('.enquiry-close');
const tabletEnquiry = matchMedia('(min-width:601px) and (max-width:1024px) and (orientation:portrait)');
let enquiryOpener, enquiryUnderlay;

// Keep the visible page painted while the interactive form moves into the fading dialog.
function preserveEnquiryBackground() {
  if (!scenes.enquiry.classList.contains('live')) return;
  const still = scenes.enquiry.cloneNode(false);
  still.classList.add('enquiry-underlay');
  still.inert = true;
  still.setAttribute('aria-hidden', 'true');
  const form = contactForm.cloneNode(true);
  form.removeAttribute('id');
  for (const el of form.querySelectorAll('[id]')) el.removeAttribute('id');

  const frame = forestFilm.parentElement.cloneNode(false);
  const frameWindow = filmWindow.cloneNode(false);
  let picture;
  if (forestFilm.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && forestFilm.videoWidth) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.min(1920, forestFilm.videoWidth);
    canvas.height = Math.round(canvas.width * forestFilm.videoHeight / forestFilm.videoWidth);
    const context = canvas.getContext('2d');
    if (context) {
      context.drawImage(forestFilm, 0, 0, canvas.width, canvas.height);
      picture = canvas;
    }
  }
  if (!picture) {
    picture = contactStill.cloneNode();
  }
  frame.append(picture);
  frameWindow.append(frame);
  still.append(form, frameWindow);
  enquiryHome.after(still);
  enquiryUnderlay = still;
}
function moveEnquiry(parent, before = null) {
  if (parent.moveBefore) parent.moveBefore(scenes.enquiry, before);
  else parent.insertBefore(scenes.enquiry, before);
}
function placeEnquiryClose() {
  const host = tabletEnquiry.matches ? contactForm : enquiryDialog;
  if (enquiryClose.parentElement === host) return;
  const hadFocus = document.activeElement === enquiryClose;
  host.prepend(enquiryClose);
  if (hadFocus) enquiryClose.focus({preventScroll:true});
}
tabletEnquiry.addEventListener('change', () => {
  if (enquiryDialog.open) placeEnquiryClose();
});
for (const button of all('[aria-controls="enquiry-dialog"]')) {
  button.addEventListener('click', event => {
    if (enquiryDialog.open) return;
    // A second click can arrive before the previous native close event.
    if (enquiryDialogContent.contains(scenes.enquiry)) restoreEnquiry();
    resetScrollInput();
    enquiryOpener = button;
    preserveEnquiryBackground();
    moveEnquiry(enquiryDialogContent);
    enquiryDialogContent.scrollTop = 0;
    enquiryDialog.showModal();
    construction(current);
    placeEnquiryClose();
    // Commit the transparent opening state after layout and before starting the transition.
    getComputedStyle(enquiryDialog).opacity;
    enquiryDialog.classList.add('revealed');
    if (event.detail > 0) enquiryDialog.focus({preventScroll:true});
  });
}
// Keep the modal in the top layer until its exit transition finishes.
function dismissDialog(dialog) {
  if (!dialog.open || dialog.classList.contains('dismissing')) return;
  if (motion.matches) return dialog.close();
  dialog.classList.add('dismissing');
  const fades = dialog.getAnimations().filter(animation => animation.transitionProperty === 'opacity');
  Promise.allSettled(fades.map(animation => animation.finished)).then(() => {
    dialog.classList.remove('dismissing');
    if (dialog.open) dialog.close();
  });
}
enquiryClose.addEventListener('click', () => dismissDialog(enquiryDialog));
enquiryDialog.addEventListener('click', event => {
  if (event.target === enquiryDialogContent) {
    dismissDialog(enquiryDialog);
    return;
  }
  if (event.target !== enquiryDialog) return;
  const rect = enquiryDialog.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right ||
      event.clientY < rect.top || event.clientY > rect.bottom) dismissDialog(enquiryDialog);
});
function restoreEnquiry() {
  enquiryDialog.classList.remove('revealed');
  enquiryDialog.prepend(enquiryClose);
  moveEnquiry(enquiryHome.parentNode, enquiryHome.nextSibling);
  enquiryUnderlay?.remove();
  enquiryUnderlay = null;
  construction(timeAt(scrollY));
  enquiryOpener?.focus({preventScroll:true});
}
enquiryDialog.addEventListener('close', () => {
  if (!enquiryDialog.open && enquiryDialogContent.contains(scenes.enquiry)) restoreEnquiry();
});
enquiryDialog.addEventListener('cancel', event => {
  event.preventDefault();
  dismissDialog(enquiryDialog);
});
const formStatus = $('#form-status');
const enquiryDraft = $('#enquiry-draft');
const enquiryIntro = $('#enquiry-intro');
const enquiryInputs = contactForm.querySelector('.fields');
const enquiryConfirmation = contactForm.querySelector('.enquiry-confirmation');
const enquirySubmit = contactForm.querySelector('button[type="submit"]');
const enquiryRepeat = contactForm.querySelector('.enquiry-repeat');
const enquiryName = contactForm.elements.name;
const enquiryPhone = contactForm.elements.phone;
const enquiryFields = [enquiryName, enquiryPhone, contactForm.elements.message];
const enquiryPhoneMask = '+7 (999) 999-99-99';
const enquiryPhoneLength = 10;
const enquiryErrorTimers = new WeakMap();
function updateEnquiryPlaceholder(field) {
  const label = field.parentElement;
  if (field === enquiryPhone) field.placeholder = field === document.activeElement ? enquiryPhoneMask : 'Phone';
  else if (label.dataset.error === 'placeholder') field.placeholder = label.querySelector('.field-note').textContent;
  else field.placeholder = label.querySelector('.field-label').textContent;
}
function nameCharacters(value) {
  return value.replace(/[^\p{L}\p{M}\p{Zs}]/gu, '');
}
function normalizeEnquiryName() {
  const value = enquiryName.value;
  const name = nameCharacters(value);
  if (value === name) return;
  const caret = nameCharacters(value.slice(0, enquiryName.selectionStart)).length;
  enquiryName.value = name;
  enquiryName.setSelectionRange(caret, caret);
}
function readEnquiryPhone(value) {
  const text = value.trim();
  if (!/^(?:\+7)?[0-9().\s-]*$/.test(text)) return null;
  const digits = text.replace(/\D/g, '');
  const number = text.startsWith('+7') || /^[78][0-9]{10}$/.test(digits) ? digits.slice(1) : digits;
  return number.length <= enquiryPhoneLength ? number : null;
}
function writeEnquiryPhone(digits, position) {
  let value = '';
  let slot = 0;
  let caret = digits.length ? enquiryPhoneMask.indexOf('9') : 0;
  for (const token of enquiryPhoneMask) {
    if (slot === digits.length) break;
    value += token === '9' ? digits[slot++] : token;
    if (token === '9' && slot === position) caret = value.length;
  }
  if (enquiryPhone.value !== value) enquiryPhone.value = value;
  if (document.activeElement === enquiryPhone) enquiryPhone.setSelectionRange(caret, caret);
}
function normalizeEnquiryPhone() {
  const value = enquiryPhone.value;
  const digits = readEnquiryPhone(value) ?? '';
  const prefix = value.replace(/\D/g, '').length - digits.length;
  const caret = Math.max(0, value.slice(0, enquiryPhone.selectionStart).replace(/\D/g, '').length - prefix);
  writeEnquiryPhone(digits, caret);
}
function editEnquiryPhone(inserted, deletion = '') {
  const value = enquiryPhone.value;
  const digits = readEnquiryPhone(value) ?? '';
  // The first digit belongs to the fixed country code. Map the selection to the editable digits.
  let start = value.slice(2, enquiryPhone.selectionStart).replace(/\D/g, '').length;
  let end = value.slice(2, enquiryPhone.selectionEnd).replace(/\D/g, '').length;
  if (start === end && deletion === 'deleteContentBackward') start = Math.max(0, start - 1);
  if (start === end && deletion === 'deleteContentForward') end = Math.min(digits.length, end + 1);
  const number = digits.slice(0, start) + inserted + digits.slice(end);
  if (number.length > enquiryPhoneLength) return;
  writeEnquiryPhone(number, start + inserted.length);
  if (enquiryPhone.hasAttribute('aria-invalid')) validateEnquiryField(enquiryPhone);
}
function validateEnquiryField(field, highlight = false) {
  const label = field.parentElement;
  const note = label.querySelector('.field-note');
  const value = field.value.trim();
  let error = '';
  if (field === enquiryName && !/\p{L}/u.test(value)) error = 'Enter your name.';
  if (field === enquiryPhone) {
    if (!value) error = 'Enter a phone number.';
    else if (readEnquiryPhone(value)?.length !== enquiryPhoneLength) error = 'Enter 10 digits after +7.';
  }
  if (field.validity.tooLong || field.value.length > field.maxLength) error = 'Use ' + field.maxLength + ' characters or fewer.';
  if (error) {
    label.dataset.error = field.value ? 'note' : 'placeholder';
    if (highlight || error !== note.textContent) {
      clearTimeout(enquiryErrorTimers.get(field));
      label.classList.add('error-accent');
      enquiryErrorTimers.set(field, setTimeout(() => label.classList.remove('error-accent'), 1250));
    }
  } else {
    delete label.dataset.error;
    clearTimeout(enquiryErrorTimers.get(field));
    label.classList.remove('error-accent');
  }
  label.toggleAttribute('data-valid', !error && Boolean(value));
  field.setAttribute('aria-invalid', String(Boolean(error)));
  note.textContent = error;
  updateEnquiryPlaceholder(field);
  return !error;
}
enquiryPhone.addEventListener('focus', () => updateEnquiryPlaceholder(enquiryPhone));
enquiryPhone.addEventListener('beforeinput', event => {
  if (event.isComposing || !event.cancelable) return;
  if (event.inputType === 'insertText' && event.data != null) {
    event.preventDefault();
    if (/^[0-9]+$/.test(event.data)) editEnquiryPhone(event.data);
  } else if (['deleteContentBackward', 'deleteContentForward', 'deleteByCut'].includes(event.inputType)) {
    event.preventDefault();
    editEnquiryPhone('', event.inputType);
  }
});
enquiryPhone.addEventListener('paste', event => {
  const text = event.clipboardData?.getData('text');
  if (text == null) return;
  event.preventDefault();
  const digits = readEnquiryPhone(text);
  if (digits) editEnquiryPhone(digits);
});
for (const field of enquiryFields) {
  field.addEventListener('blur', () => {
    if (field.value || field.hasAttribute('aria-invalid')) validateEnquiryField(field);
    else updateEnquiryPlaceholder(field);
  });
  field.addEventListener('input', event => {
    if (event.isComposing) return;
    if (field === enquiryName) normalizeEnquiryName();
    if (field === enquiryPhone) normalizeEnquiryPhone();
    if (field.hasAttribute('aria-invalid')) validateEnquiryField(field);
  });
}
function showEnquiryConfirmation(confirmed) {
  enquiryInputs.inert = confirmed;
  enquiryConfirmation.hidden = enquiryRepeat.hidden = !confirmed;
  enquiryIntro.hidden = enquirySubmit.hidden = confirmed;
  formStatus.textContent = confirmed ? 'Draft prepared. Send it from your email app.' : '';
}

enquiryRepeat.addEventListener('click', () => {
  showEnquiryConfirmation(false);
  enquiryDraft.removeAttribute('href');
  enquiryName.focus({preventScroll:true});
});

contactForm.addEventListener('submit', event => {
  event.preventDefault();
  if (enquiryInputs.inert) return;
  normalizeEnquiryName();
  normalizeEnquiryPhone();
  const invalid = enquiryFields.filter(field => !validateEnquiryField(field, true));
  if (invalid.length) {
    invalid[0].focus();
    return;
  }
  const [name, phone, message] = enquiryFields.map(field => field.value.trim());
  const body = 'Name: ' + name + '\nPhone: ' + phone + '\n\n' + message;
  enquiryDraft.href = 'mailto:artem@unfa-design.ru?subject=AVORA%20project%20enquiry&body=' + encodeURIComponent(body);
  showEnquiryConfirmation(true);
  formStatus.focus({preventScroll:true});
  enquiryDraft.click();
});
let stageResizeTimer;
function stageHeight() {
  return window.visualViewport?.scale === 1 ? Math.round(visualViewport.height) : innerHeight;
}
function settleStageHeight() {
  clearTimeout(stageResizeTimer);
  stageResizeTimer = setTimeout(() => {
    stageResizeTimer = null;
    if (window.visualViewport && visualViewport.scale !== 1) return;
    document.documentElement.style.setProperty('--stage-view', stageHeight() + 'px');
    measurePanorama();
    schedule();
  }, 180);
}
window.addEventListener('scroll', () => {
  queueGallerySettle();
  if (!pageScroll?.isSmooth) schedule();
  if (stageResizeTimer) settleStageHeight();
}, {passive:true});
window.visualViewport?.addEventListener('resize', () => {
  if (touchViewport.matches && width === viewport.clientWidth) settleStageHeight();
}, {passive:true});
window.addEventListener('resize', () => {
  if (touchViewport.matches && width === viewport.clientWidth) {
    settleStageHeight();
    return;
  }
  if (width !== viewport.clientWidth || height !== parseFloat(getComputedStyle(viewport).minHeight)) {
    resetScrollInput();
    measure();
  } else if (visibleStageHeight !== viewport.clientHeight) {
    measurePanorama();
    schedule();
  }
});
adaptiveLayout.addEventListener('change', measure);
landscapePlans.addEventListener('change', measure);
document.addEventListener('visibilitychange', schedule);
motion.addEventListener('change', () => { measureMastMotion(); measureOpeningMotion(); schedule(); });
observeSmoothCorners(all([
  '.plan-card', '.plan-stats > div', '.drawing', '#interior-images', '.interior-card',
  '.wall-card', '.process-frame', '.process-card', '#enquiry-form'
].join(',')));
observeSmoothCorners(all('#enquiry-form input, #enquiry-form textarea, #enquiry-form .form-end button'),
  adaptiveLayout);
measure();
document.fonts.ready.then(measure);
if (location.hash && document.getElementById(location.hash.slice(1))) document.getElementById(location.hash.slice(1)).scrollIntoView({behavior:'instant'});
setupPageScroll();
render();

function prepareOnlineMedia(t) {
  if (tabletDevice && adaptiveLayout.matches && t < 4.5) loadImage(villageStill);
  if (t >= panoramaFront && t < 13.86) loadHouseMotion();
  const destination = timeAt(scrollY);
  if (t < 5.12 || destination < 5.12) loadVillageMotion();
  if (t >= (tabletDevice ? 3.2 : panoramaTurnEnd) && !storyWarmed) warmStory(t >= 13.86);
  if (storyWarmed && !house.loading && t >= 3.74 && t < 13.86) warmStoryMasters();
  if (!tabletDevice && ((t >= 10.5 && t < interiorArrival) || (destination >= 13.86 && destination < interiorArrival))) loadFacadeMotion();
  if (!laterMediaWarmed && t >= 12.6 && (t >= 16.3 || !facadeMotion || facadeMotion.downloadFinished || facadeMotion.failed)) warmLaterMedia();
  // Loaded films keep compressed packets through section exits and reversals.
  // If the initial download was interrupted, their regular seek paths remain available.
  if (tabletDevice && t > 10.5 && t < interiorEnd) facadePose.loadOnline({seekKeys:true});
  if (t > 12.6 && t < 19.05) facadePose.warmExit();
  if (t > interiorExitStart - 1.5 && t < wallFirstArrival) {
    if (usesWallPng()) loadWallLayers(1);
    else prepareWallEntrance();
  } else if (!usesWallPng() && !wall.loading && t >= wallFirstArrival && t < wallEnd) {
    wall.loadOnline({rangeOnly:true});
  }
}

function pageMedia() {
  return new Set([
    ...village.paths(),
    ...house.paths(),
    ...facadePose.paths(),
    ...wall.paths(wallFolder, wallSample(216)),
    facadePoster, villagePoster,
    ...(!motion.matches ? [contactVideo] : [])
  ]);
}

let contactEncode;
function selectContactEncode() {
  if (!tabletDevice && !contactEncode && !motion.matches && navigator.mediaCapabilities) {
    // Only use the more efficient contact encode when this device can play it smoothly.
    contactEncode = navigator.mediaCapabilities.decodingInfo({type:'file',video:{
      contentType:`video/mp4; codecs="${compactMedia?'av01.0.04M.08':'av01.0.12M.08'}"`,width:compactMedia?1088:3840,
      height:compactMedia?612:2160,bitrate:compactMedia?3600000:23200000,framerate:24
    }}).then(playback => {
      if (playback?.supported && playback.smooth && playback.powerEfficient)
        contactVideo = scrubPath('contact-av1')+'.mp4';
    }).catch(() => {});
  }
  return Promise.resolve(contactEncode);
}

const openingFonts = () => [
  document.fonts.load('500 16px Archivo'),
  document.fonts.load('500 12px "Geist Mono"'),
  document.fonts.load('600 12px "Geist Mono"')
];

async function warmOpening(onProgress) {
  const tasks = [pullback.decode(), ...openingFonts()];
  let finished = 0;
  await Promise.allSettled(tasks.map(task => task.finally(() => onProgress(++finished / tasks.length))));
}

function warmStory(lateChapter = false) {
  if (storyWarmed) return;
  storyWarmRequested = true;
  if (houseMotion && !lateChapter && !houseMotion.downloadFinished && !houseMotion.failed && !houseMotion.video) return;
  storyWarmed = true;
  clearTimeout(openingWarmDeadline);
  warmStoryMasters();
  if (!tabletDevice) loadFacadeMotion();
  facadePreview.src = facadePoster;
  field.style.setProperty('--facade-atlas', 'url("' + facadePoster + '")');
  scenes.panorama.style.setProperty('--panorama-poster', 'url("' + villagePoster + '")');
}
function warmStoryMasters() {
  const facadesReady = !facadeMotion || facadeMotion.downloadFinished || facadeMotion.failed || facadeMotion.video;
  const t = timeAt(scrollY);
  if (facadesReady || (t >= 3.74 && t < 13.86)) house.loadOnline({seekKeys:!tabletDevice && !houseMotion?.bytes});
  if (facadesReady && villageMotion.loading) village.loadOnline();
}
function warmLaterMedia() {
  laterMediaWarmed = true;
  if (!tabletDevice) {
    if (usesWallPng()) loadWallLayers(4);
    else wall.loadOnline();
    all('img[data-src]').forEach(loadImage);
  }
}

async function warmMedia(onProgress, signal) {
  await selectContactEncode();
  const paths = [...pageMedia()];
  prepareContactStill();
  const images = all('img');
  images.forEach(loadImage);
  const fonts = openingFonts();
  const tasks = [
    ...paths.map(path => () => packagedMedia(path)),
    ...images.map(image => () => image.decode()),
    ...fonts.map(font => () => font)
  ];
  let cursor = 0, finished = 0;
  async function worker() {
    while (!signal.aborted && cursor < tasks.length) {
      const task = tasks[cursor++];
      try { await task(); } catch { /* Keep the ordinary URL available for retry. */ }
      onProgress(++finished / tasks.length);
    }
  }
  await Promise.all(Array.from({length:8}, worker));
  if (signal.aborted) return;

  const [atlasUrl, panoramaUrl, filmUrl] = await Promise.all([
    mediaSource(facadePoster),
    mediaSource(villagePoster),
    motion.matches ? null : prepareContactFilm()
  ]);
  field.style.setProperty('--facade-atlas', 'url("' + atlasUrl + '")');
  scenes.panorama.style.setProperty('--panorama-poster', 'url("' + panoramaUrl + '")');
  // Keep one decoded entry pose for each sequence. The rest stay compressed.
  await Promise.allSettled([
    village.prepare(),
    house.prepare(),
    facadePose.prepare(),
    wall.prepare(),
    firstVideoFrame(filmUrl)
  ]);
}

function firstVideoFrame(url) {
  if (!url || forestFilm.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) return;
  return new Promise(resolve => {
    const listeners = new AbortController();
    const timer = setTimeout(done, 4000);
    function done() {
      clearTimeout(timer);
      listeners.abort();
      resolve();
    }
    for (const event of ['loadeddata', 'error']) forestFilm.addEventListener(event, done, {signal:listeners.signal});
  });
}

function loadVillageMotion() {
  if (villageMotion.loading) return;
  const openingBuffered = () => {
    loadHouseMotion();
    if (storyWarmed) warmStoryMasters();
    else warmStory();
  };
  villageMotion.loadOnline({firstPlayback:true, early:earlyPanoramaOpening, onDownloaded:openingBuffered})
    .then(() => { if (!villageMotion.config) openingBuffered(); });
}

function loadHouseMotion() {
  if (!houseMotion || houseMotion.loading) return;
  const early = typeof earlyHouseOpening === 'undefined' ? null : earlyHouseOpening;
  const controller = early?.controller ?? new AbortController();
  const deadline = setTimeout(() => controller.abort(), 25000);
  function houseBuffered() {
    clearTimeout(deadline);
    if (storyWarmRequested) warmStory();
  }
  houseMotion.loadOnline({firstPlayback:true, early, signal:controller.signal, onDownloaded:houseBuffered})
    .then(() => { if (!houseMotion.config) houseBuffered(); });
}

function startPreloader() {
  const overlay = textRevealOverlay;
  const exitDuration = motion.matches ? 0 : 1150;
  const onlineExitAt = startupOpenedAt + onlineOpeningWindow - exitDuration;
  const directPlans = location.hash === '#plans';
  const directFacades = location.hash === '#facades';
  const home = !location.hash || location.hash === '#home';
  const openingFilm = home ? villageMotion : directPlans ? houseMotion : directFacades ? facadeMotion : null;
  const openingPose = home ? 120 : directPlans ? morphMiddle : sampleFrame(150, facadeSamples) - 1;
  const bufferDeadline = onlineExitAt + 6500;
  function openingBuffer() {
    if (motion.matches || !openingFilm || openingFilm.failed || openingFilm.downloadFinished || openingFilm.bytes) return 1;
    if (openingFilm.video) return openingFilm.video.readyState >= 2 ? 1 : 0;
    return clamp(((openingFilm.download?.bufferedIndex ?? -1) + 1) / (openingPose + 1));
  }
  if (!packagedMedia) {
    openingWarmDeadline = setTimeout(() => warmStory(true), 35000);
    if (home) loadVillageMotion();
    else if (directFacades && facadeMotion) loadFacadeMotion();
    else if (directPlans && houseMotion) {
      loadHouseMotion();
      warmStory();
    } else warmStory(true);
  }
  if (!overlay.open) {
    // The HTML timeout can reveal the page before its deferred scripts arrive.
    (packagedMedia ? warmMedia : warmOpening)(() => {}, new AbortController().signal).then(schedule, schedule);
    loadingMedia = false;
    render();
    startTextReveals();
    return;
  }
  overlay.addEventListener('close', startTextReveals, {once:true});
  const mark = overlay.querySelector('.loader-mark');
  const status = overlay.querySelector('.loader-status');
  const count = status.querySelector('.loader-count');
  const scaleStops = status.querySelectorAll('.loader-scale stop');
  overlay.setAttribute('data-tracking', '');
  let displayed = 0, ready = 0, lastValue = 0, previous = performance.now();
  const controller = new AbortController();
  let deadline;
  let resetDeadline;
  const timeout = new Promise(resolve => {
    resetDeadline = () => {
      if (!packagedMedia && deadline != null) return;
      clearTimeout(deadline);
      deadline = setTimeout(() => { controller.abort(); resolve(); }, packagedMedia ? 90000 : Math.max(0, onlineExitAt - performance.now()));
    };
    resetDeadline();
  });
  Promise.race([
    (packagedMedia ? warmMedia : warmOpening)(progress => { resetDeadline(); ready = progress * 99; }, controller.signal),
    timeout
  ]).catch(() => {}).finally(() => {
    clearTimeout(deadline);
    loadingMedia = false;
    render();
    // A direct link may start at any pose. Let that canvas paint under the loader.
    const until = Math.min(performance.now() + 1200, packagedMedia ? Infinity : onlineExitAt);
    function revealWhenPainted() {
      const waitingForVisibleFrame = frameSequences.some(sequence =>
        sequence.wanted && !sequence.shown && (sequence !== wall || current >= wallStart));
      if (waitingForVisibleFrame && performance.now() < until) {
        requestAnimationFrame(revealWhenPainted);
      } else ready = 100;
    }
    revealWhenPainted();
  });

  function update(now) {
    if (!overlay.open) return;
    if (packagedMedia) {
      displayed = Math.min(ready, displayed + (motion.matches ? 100 : (now - previous) / 8));
    } else {
      const elapsed = clamp((now - startupOpenedAt) / (onlineExitAt - startupOpenedAt));
      const buffer = now >= bufferDeadline ? 1 : openingBuffer();
      displayed = Math.max(displayed, Math.min(ready, elapsed * 100, 65 + 35 * buffer));
    }
    previous = now;
    const value = Math.floor(displayed);
    if (value !== lastValue) {
      count.textContent = String(value).padStart(3,'0') + '%';
      count.setAttribute('aria-valuenow', value);
      for (const stop of scaleStops) stop.setAttribute('offset', value / 100);
      lastValue = value;
    }
    if (value < 100) requestAnimationFrame(update);
    else if (motion.matches || !packagedMedia) depart();
    else setTimeout(depart, 160);
  }
  function depart() {
    if (!overlay.open) return;
    if (motion.matches) { overlay.close(); return; }
    overlay.classList.add('departing');
    document.body.classList.add('intro-ready');
    overlay.removeEventListener('close', startTextReveals);
    startTextReveals();
    // Resize the SVG viewport so each frame paints the logo path at its displayed resolution.
    const bounds = mark.getBoundingClientRect();
    const aspect = bounds.width / bounds.height;
    const coverWidth = () => Math.max(innerWidth / .69, innerHeight * aspect / .56);
    let width = coverWidth();
    const first = {width:bounds.width + 'px', offset:0};
    const last = () => ({width:width + 'px', offset:1});
    const exit = mark.animate([first, last()], {
      duration:exitDuration, easing:'cubic-bezier(.48,0,.36,1)', fill:'forwards'
    });
    function extendReveal() {
      const required = coverWidth();
      if (required <= width) return;
      const progress = exit.effect.getComputedTiming().progress;
      const here = {width:getComputedStyle(mark).width, offset:progress};
      width = required;
      exit.effect.setKeyframes(progress > 0 && progress < 1 ? [first, here, last()] : [first, last()]);
    }
    window.addEventListener('resize', extendReveal);
    function finishReveal() {
      window.removeEventListener('resize', extendReveal);
      overlay.close();
    }
    exit.finished.then(finishReveal, finishReveal);
  }
  requestAnimationFrame(update);
}
startPreloader();
