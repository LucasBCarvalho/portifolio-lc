import { Component, inject } from '@angular/core';
import { PROFILE } from '../../data/portfolio.data';
import { LanguageService } from '../../services/language.service';

@Component({
  selector: 'app-footer',
  template: `
    <footer>
      <div class="container inner">
        <p>© {{ year }} {{ profile.name }}</p>
        <a href="#inicio" class="top">{{ i18n.ui().footer.backToTop }}</a>
      </div>
    </footer>
  `,
  styles: `
    footer {
      position: relative;
      border-top: 1px solid color-mix(in srgb, var(--gold) 30%, var(--border));
      padding-block: 40px 28px;

      /* pequeno dragão dourado no meio do filete */
      &::before {
        content: '';
        position: absolute;
        top: 0;
        left: 50%;
        translate: -50% -50%;
        width: 34px;
        height: 48px;
        padding: 0 10px;
        background: var(--gold);
        mask: url('/hero/dragon.webp') no-repeat center / contain;
        opacity: 0.9;
      }
      font-size: 0.88rem;
      color: var(--text-muted);
    }

    .inner {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }

    .built span {
      font-weight: 600;
    }

    .top:hover {
      color: var(--text);
    }
  `,
})
export class Footer {
  protected readonly i18n = inject(LanguageService);
  protected readonly profile = PROFILE;
  protected readonly year = new Date().getFullYear();
}
