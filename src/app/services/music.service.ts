import { Injectable, signal } from '@angular/core';

/**
 * Música de fundo do site.
 *
 * "Atlas • China", de Vadim_Makes_Sound (Pixabay), sob a Pixabay Content License:
 * uso gratuito, sem exigência de crédito. https://pixabay.com/music/orchestral-atlas-china-567494/
 *
 * O navegador bloqueia som automático, então a música só toca depois que a pessoa clica no botão.
 * O arquivo também só é baixado nesse primeiro clique, para não pesar no carregamento da página.
 */
@Injectable({ providedIn: 'root' })
export class MusicService {
  private static readonly SRC = 'music/atlas-china.mp3';
  private static readonly VOLUME = 0.35;

  private audio?: HTMLAudioElement;
  private fade?: ReturnType<typeof setInterval>;

  readonly playing = signal(false);

  toggle(): void {
    if (this.playing()) this.pause();
    else void this.play();
  }

  private async play(): Promise<void> {
    if (!this.audio) {
      this.audio = new Audio(MusicService.SRC);
      this.audio.loop = true;
      this.audio.volume = 0;
    }
    try {
      await this.audio.play();
      this.playing.set(true);
      this.fadeTo(MusicService.VOLUME);
    } catch {
      this.playing.set(false);
    }
  }

  private pause(): void {
    this.playing.set(false);
    this.fadeTo(0, () => this.audio?.pause());
  }

  /** Sobe ou desce o volume aos poucos, em vez de cortar o som de uma vez. */
  private fadeTo(target: number, done?: () => void): void {
    const audio = this.audio;
    if (!audio) return;
    clearInterval(this.fade);
    this.fade = setInterval(() => {
      const step = 0.03;
      const diff = target - audio.volume;
      if (Math.abs(diff) <= step) {
        audio.volume = target;
        clearInterval(this.fade);
        done?.();
      } else {
        audio.volume += Math.sign(diff) * step;
      }
    }, 40);
  }
}
