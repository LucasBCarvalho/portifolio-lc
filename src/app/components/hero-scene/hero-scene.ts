import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  signal,
} from '@angular/core';

/**
 * Elemento 3D do topo da página (Three.js): emblema com um dragão chinês dentro de um anel de
 * runas que gira devagar, com brasas subindo. O dragão é uma ilustração antiga em domínio
 * público (CC0, via Rawpixel/Openverse), pintada com a cor dourada do tema.
 *
 * Para não pesar o site:
 * - o Three.js só é baixado depois que a página terminou de carregar, num arquivo separado;
 * - não roda em telas pequenas, com "reduzir movimento" ligado ou sem WebGL
 *   (nesses casos fica só o brilho em CSS que o site já tem);
 * - a animação pausa quando o topo sai da tela ou a aba fica em segundo plano.
 */
@Component({
  selector: 'app-hero-scene',
  template: '<canvas aria-hidden="true"></canvas>',
  styleUrl: './hero-scene.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.ready]': 'ready()' },
})
export class HeroScene {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly ready = signal(false);

  constructor() {
    afterNextRender(() => {
      const small = window.matchMedia('(max-width: 767px)').matches;
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (small || reduce || !this.hasWebGL()) return;

      let cancelled = false;
      let cleanup: (() => void) | undefined;
      this.destroyRef.onDestroy(() => {
        cancelled = true;
        cleanup?.();
      });

      const start = () =>
        this.whenIdle(async () => {
          if (cancelled) return;
          const THREE = await import('./three-parts');
          if (cancelled) return;
          cleanup = this.mount(THREE);
        });

      if (document.readyState === 'complete') start();
      else window.addEventListener('load', start, { once: true });
    });
  }

  private mount(THREE: typeof import('./three-parts')): () => void {
    const el = this.host.nativeElement;
    const canvas = el.querySelector('canvas')!;
    const anchor = el.parentElement?.querySelector<HTMLElement>('.visual') ?? null;

    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    camera.position.set(0, 0, 10);
    const VIEW_H = 2 * 10 * Math.tan((40 / 2) * (Math.PI / 180)); // altura visível em z = 0

    // Emblema: anel de runas girando + dragão parado no meio
    const emblem = new THREE.Group();
    scene.add(emblem);
    const ring = new THREE.Group();
    emblem.add(ring);
    const TILT = -0.35; // inclinado para trás, como o círculo de runas anterior

    const runeMat = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.85 });
    const ringMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.75, side: THREE.DoubleSide });
    ring.add(new THREE.Mesh(new THREE.RingGeometry(2.05, 2.12, 128), ringMat));
    ring.add(new THREE.Mesh(new THREE.RingGeometry(1.55, 1.585, 128), ringMat));
    ring.add(new THREE.Mesh(new THREE.RingGeometry(2.2, 2.215, 128), ringMat));

    // Runas entre os dois anéis (traços numa grade 3x3, cada uma diferente)
    const pts: number[] = [];
    const line = (x1: number, y1: number, x2: number, y2: number) => pts.push(x1, y1, 0, x2, y2, 0);
    const runes = 28;
    const grid: [number, number][] = [[-1, -1.4], [0, -1.4], [1, -1.4], [-1, 0], [0, 0], [1, 0], [-1, 1.4], [0, 1.4], [1, 1.4]];
    for (let i = 0; i < runes; i++) {
      const ang = (i / runes) * Math.PI * 2;
      const cx = Math.cos(ang) * 1.82;
      const cy = Math.sin(ang) * 1.82;
      const s = 0.085;
      const ux = -Math.sin(ang), uy = Math.cos(ang);
      const vx = Math.cos(ang), vy = Math.sin(ang);
      const p = (a: number, b: number): [number, number] => [cx + (ux * a + vx * b) * s, cy + (uy * a + vy * b) * s];
      line(...p(0, -1.4), ...p(0, 1.4));
      for (let k = 0; k < 3; k++) {
        const a = grid[(i * 7 + k * 5) % 9], b = grid[(i * 3 + k * 4 + 2) % 9];
        if (a !== b) line(...p(a[0], a[1]), ...p(b[0], b[1]));
      }
    }
    const runeGeo = new THREE.BufferGeometry();
    runeGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    ring.add(new THREE.LineSegments(runeGeo, runeMat));

    // Dragão (imagem CC0 em domínio público, recolorida pela cor do tema)
    const dragonMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0 });
    const dragonH = 2.85;
    const dragon = new THREE.Mesh(new THREE.PlaneGeometry(dragonH * (716 / 1024), dragonH), dragonMat);
    dragon.position.z = 0.05;
    emblem.add(dragon);
    const loader = new THREE.TextureLoader();
    const tex = loader.load('hero/dragon.webp', () => (dragonMat.opacity = 1));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    dragonMat.map = tex;

    // Brasas subindo em volta do emblema
    const count = 110;
    const embers = new Float32Array(count * 3);
    const speed = new Float32Array(count);
    const resetEmber = (i: number, anyHeight: boolean) => {
      const a = Math.random() * Math.PI * 2;
      const r = 1.6 + Math.random() * 1.1;
      embers[i * 3] = Math.cos(a) * r;
      embers[i * 3 + 1] = -2.6 + (anyHeight ? Math.random() * 5.4 : 0);
      embers[i * 3 + 2] = -0.4 + Math.random() * 0.8;
      speed[i] = 0.2 + Math.random() * 0.45;
    };
    for (let i = 0; i < count; i++) resetEmber(i, true);
    const emberGeo = new THREE.BufferGeometry();
    const emberAttr = new THREE.BufferAttribute(embers, 3);
    emberGeo.setAttribute('position', emberAttr);
    const emberMat = new THREE.PointsMaterial({ size: 0.05, transparent: true, opacity: 0.8, depthWrite: false });
    emblem.add(new THREE.Points(emberGeo, emberMat));

    // Cores vindas do tema (acompanha a troca claro/escuro)
    const applyColors = () => {
      const css = getComputedStyle(document.documentElement);
      const gold = new THREE.Color(css.getPropertyValue('--gold').trim() || '#d6b26e');
      const light = document.documentElement.dataset['theme'] === 'light';
      dragonMat.color.copy(gold);
      runeMat.color.copy(gold);
      ringMat.color.copy(gold);
      emberMat.color.copy(light ? new THREE.Color(0xc0641c) : new THREE.Color(0xffb54d));
    };
    applyColors();
    const themeObserver = new MutationObserver(applyColors);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    // Centraliza o emblema na coluna da direita do topo e ajusta o tamanho a ela
    const resize = () => {
      const { clientWidth: w, clientHeight: h } = el;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      const upp = VIEW_H / h; // unidades por pixel
      const box = anchor?.getBoundingClientRect();
      const host = el.getBoundingClientRect();
      const cx = box ? box.left + box.width / 2 - host.left : w * 0.72;
      const cy = box ? box.top + box.height / 2 - host.top : h / 2;
      // Fica de fundo, maior que a foto e o bloco de código, aparecendo em volta deles
      const wide = w > 920;
      const size = !box ? 560 : wide ? Math.min(Math.max(box.width, box.height) * 1.3, h * 0.95) : Math.min(box.width, 540);
      emblem.position.set((cx - w / 2) * upp, -(cy - h / 2) * upp, 0);
      emblem.scale.setScalar(((size / 2) * upp) / 2.215);
      baseY = emblem.position.y;
    };
    let baseY = 0;
    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(el);
    if (anchor) resizeObserver.observe(anchor);

    // Parallax leve com o mouse
    const target = { x: 0, y: 0 };
    const onMove = (e: PointerEvent) => {
      target.x = (e.clientX / window.innerWidth - 0.5) * 0.4;
      target.y = (e.clientY / window.innerHeight - 0.5) * 0.3;
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    // Só anima com o topo visível e a aba em primeiro plano
    let visible = true;
    let frame = 0;
    let last = 0;
    const clock = new THREE.Clock();
    const loop = () => {
      frame = 0;
      if (!visible || document.hidden) return;
      const t = clock.getElapsedTime();
      const dt = Math.min(t - last, 0.1);
      last = t;
      emblem.rotation.y += (target.x - emblem.rotation.y) * 0.05;
      emblem.rotation.x += (TILT + target.y - emblem.rotation.x) * 0.05;
      emblem.position.y = baseY + Math.sin(t * 0.9) * 0.06;
      ring.rotation.z = -t * 0.1;
      for (let i = 0; i < count; i++) {
        embers[i * 3 + 1] += speed[i] * dt;
        embers[i * 3] += Math.sin(t * 1.5 + i) * 0.002;
        if (embers[i * 3 + 1] > 2.8) resetEmber(i, false);
      }
      emberAttr.needsUpdate = true;
      renderer.render(scene, camera);
      frame = requestAnimationFrame(loop);
    };
    const play = () => {
      if (!frame && visible && !document.hidden) frame = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      play();
    });
    io.observe(el);
    document.addEventListener('visibilitychange', play);

    play();
    this.ready.set(true);

    return () => {
      cancelAnimationFrame(frame);
      io.disconnect();
      resizeObserver.disconnect();
      themeObserver.disconnect();
      document.removeEventListener('visibilitychange', play);
      window.removeEventListener('pointermove', onMove);
      scene.traverse((obj) => {
        const o = obj as { geometry?: { dispose(): void }; material?: { dispose(): void } };
        o.geometry?.dispose();
        o.material?.dispose();
      });
      tex.dispose();
      renderer.dispose();
    };
  }

  private hasWebGL(): boolean {
    try {
      const c = document.createElement('canvas');
      return !!(c.getContext('webgl2') || c.getContext('webgl'));
    } catch {
      return false;
    }
  }

  private whenIdle(fn: () => void): void {
    if ('requestIdleCallback' in window) requestIdleCallback(fn, { timeout: 2000 });
    else setTimeout(fn, 300);
  }
}
