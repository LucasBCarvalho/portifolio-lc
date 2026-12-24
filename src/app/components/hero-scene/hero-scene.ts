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
 * Elemento 3D do topo da página (Three.js): lanternas chinesas acesas subindo devagar pelo fundo,
 * com brasas, em várias profundidades.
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

    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.set(0, 0, 10);

    // Textura da lanterna desenhada num canvas: halo quente + corpo de papel + faixas e borla
    const makeLantern = () => {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 192;
      const g = c.getContext('2d')!;
      const halo = g.createRadialGradient(64, 92, 6, 64, 92, 64);
      halo.addColorStop(0, 'rgba(255,190,90,0.55)');
      halo.addColorStop(1, 'rgba(255,140,40,0)');
      g.fillStyle = halo;
      g.fillRect(0, 0, 128, 192);
      const body = g.createRadialGradient(64, 96, 4, 64, 96, 34);
      body.addColorStop(0, '#fff1c4');
      body.addColorStop(0.35, '#ffb347');
      body.addColorStop(1, '#c8341c');
      g.fillStyle = body;
      g.beginPath();
      g.ellipse(64, 94, 30, 36, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(120,30,10,0.45)';
      g.lineWidth = 1.5;
      for (const dx of [-16, 0, 16]) {
        g.beginPath();
        g.ellipse(64, 94, Math.abs(dx) + 2, 36, 0, 0, Math.PI * 2);
        g.stroke();
      }
      g.fillStyle = '#6b1a0c';
      g.fillRect(50, 54, 28, 6);
      g.fillRect(50, 128, 28, 6);
      g.fillStyle = '#d6a23a';
      g.fillRect(62, 134, 4, 22);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };
    const lanternTex = makeLantern();

    // Lanternas em várias profundidades: as de trás são menores e mais apagadas
    const COUNT = 16;
    const lanterns: { s: InstanceType<typeof THREE.Sprite>; speed: number; phase: number; x: number }[] = [];
    const spread = { x: 9, yMin: -5.5, yMax: 5.5 };
    const placeLantern = (l: (typeof lanterns)[number], anyHeight: boolean) => {
      const z = -6 + Math.random() * 7;
      l.x = (Math.random() * 2 - 1) * spread.x * (1 + -z * 0.12);
      const y = anyHeight ? spread.yMin + Math.random() * (spread.yMax - spread.yMin) : spread.yMin - 1;
      l.s.position.set(l.x, y * (1 + -z * 0.1), z);
      const scale = 0.55 + Math.random() * 0.35;
      l.s.scale.set(scale * 0.667, scale, 1);
      (l.s.material as InstanceType<typeof THREE.SpriteMaterial>).opacity = 0.55 + (z + 6) / 7 * 0.4;
      l.speed = 0.12 + Math.random() * 0.12;
      l.phase = Math.random() * Math.PI * 2;
    };
    for (let i = 0; i < COUNT; i++) {
      const mat = new THREE.SpriteMaterial({ map: lanternTex, transparent: true, depthWrite: false });
      const l = { s: new THREE.Sprite(mat), speed: 0, phase: 0, x: 0 };
      placeLantern(l, true);
      scene.add(l.s);
      lanterns.push(l);
    }

    // Brasas subindo
    const count = 120;
    const embers = new Float32Array(count * 3);
    const speed = new Float32Array(count);
    const resetEmber = (i: number, anyHeight: boolean) => {
      embers[i * 3] = (Math.random() * 2 - 1) * 9;
      embers[i * 3 + 1] = -5 + (anyHeight ? Math.random() * 10 : 0);
      embers[i * 3 + 2] = -3 + Math.random() * 4;
      speed[i] = 0.25 + Math.random() * 0.5;
    };
    for (let i = 0; i < count; i++) resetEmber(i, true);
    const emberGeo = new THREE.BufferGeometry();
    const emberAttr = new THREE.BufferAttribute(embers, 3);
    emberGeo.setAttribute('position', emberAttr);
    const emberMat = new THREE.PointsMaterial({ size: 0.05, transparent: true, opacity: 0.8, depthWrite: false });
    scene.add(new THREE.Points(emberGeo, emberMat));

    // No tema claro as lanternas ficam um pouco mais discretas
    const applyColors = () => {
      const light = document.documentElement.dataset['theme'] === 'light';
      emberMat.color.set(light ? 0xc0641c : 0xffb54d);
      for (const l of lanterns) (l.s.material as InstanceType<typeof THREE.SpriteMaterial>).color.set(light ? 0xf0d0b0 : 0xffffff);
    };
    applyColors();
    const themeObserver = new MutationObserver(applyColors);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = el;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      spread.x = 4.2 * camera.aspect;
      camera.updateProjectionMatrix();
    };
    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(el);

    // Parallax leve com o mouse
    const target = { x: 0, y: 0 };
    const onMove = (e: PointerEvent) => {
      target.x = (e.clientX / window.innerWidth - 0.5) * 0.8;
      target.y = (e.clientY / window.innerHeight - 0.5) * 0.5;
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
      camera.position.x += (target.x - camera.position.x) * 0.04;
      camera.position.y += (-target.y - camera.position.y) * 0.04;
      camera.lookAt(0, 0, 0);
      for (const l of lanterns) {
        l.s.position.y += l.speed * dt;
        l.s.position.x = l.x + Math.sin(t * 0.4 + l.phase) * 0.25;
        l.s.material.rotation = Math.sin(t * 0.6 + l.phase) * 0.06;
        if (l.s.position.y > spread.yMax * 1.5) placeLantern(l, false);
      }
      for (let i = 0; i < count; i++) {
        embers[i * 3 + 1] += speed[i] * dt;
        embers[i * 3] += Math.sin(t * 1.5 + i) * 0.003;
        if (embers[i * 3 + 1] > 5.5) resetEmber(i, false);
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
      lanternTex.dispose();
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
