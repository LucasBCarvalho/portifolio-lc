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
 * Elemento 3D do topo da página (Three.js).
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
    camera.position.z = 9;

    const group = new THREE.Group();
    scene.add(group);

    // Forma principal: icosaedro em wireframe + vértices brilhando
    const ico = new THREE.IcosahedronGeometry(2.4, 1);
    const wireMat = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.55 });
    const wire = new THREE.LineSegments(new THREE.WireframeGeometry(ico), wireMat);
    group.add(wire);

    const dotMat = new THREE.PointsMaterial({ size: 0.09, transparent: true, opacity: 0.95 });
    const dots = new THREE.Points(ico, dotMat);
    group.add(dots);

    // Núcleo interno girando ao contrário
    const core = new THREE.LineSegments(
      new THREE.WireframeGeometry(new THREE.OctahedronGeometry(1.1, 0)),
      new THREE.LineBasicMaterial({ transparent: true, opacity: 0.7 }),
    );
    group.add(core);

    // Poeira ao redor
    const count = 420;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 3.2 + Math.random() * 3.5;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions.set(
        [r * Math.sin(phi) * Math.cos(theta), r * Math.sin(phi) * Math.sin(theta), r * Math.cos(phi)],
        i * 3,
      );
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const dustMat = new THREE.PointsMaterial({ size: 0.035, transparent: true, opacity: 0.6 });
    const dust = new THREE.Points(dustGeo, dustMat);
    scene.add(dust);

    // Cores vindas do tema (acompanha a troca claro/escuro)
    const applyColors = () => {
      const css = getComputedStyle(document.documentElement);
      const a = new THREE.Color(css.getPropertyValue('--accent-a').trim() || '#2196f3');
      const b = new THREE.Color(css.getPropertyValue('--accent-b').trim() || '#7c83ff');
      const gold = new THREE.Color(css.getPropertyValue('--gold').trim() || '#d6b26e');
      const light = document.documentElement.dataset['theme'] === 'light';
      wireMat.color.copy(a);
      dotMat.color.copy(gold);
      (core.material as InstanceType<typeof THREE.LineBasicMaterial>).color.copy(gold);
      dustMat.color.copy(a).lerp(b, 0.5);
      wireMat.opacity = light ? 0.4 : 0.55;
      dustMat.opacity = light ? 0.45 : 0.6;
    };
    applyColors();
    const themeObserver = new MutationObserver(applyColors);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = el;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // Em telas largas a forma fica à direita, atrás da foto; em telas médias, centralizada
      group.position.x = w > 920 ? 3.2 : 0;
      group.position.y = w > 920 ? 0.2 : 1.2;
      camera.updateProjectionMatrix();
    };
    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(el);

    // Parallax leve com o mouse
    const target = { x: 0, y: 0 };
    const onMove = (e: PointerEvent) => {
      target.x = (e.clientX / window.innerWidth - 0.5) * 0.6;
      target.y = (e.clientY / window.innerHeight - 0.5) * 0.4;
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    // Só anima com o topo visível e a aba em primeiro plano
    let visible = true;
    let frame = 0;
    const clock = new THREE.Clock();
    const loop = () => {
      frame = 0;
      if (!visible || document.hidden) return;
      const t = clock.getElapsedTime();
      group.rotation.y = t * 0.18 + target.x;
      group.rotation.x = Math.sin(t * 0.3) * 0.15 + target.y;
      core.rotation.y = -t * 0.5;
      core.rotation.z = t * 0.25;
      dust.rotation.y = t * 0.03;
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
      ico.dispose();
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
