import { Component, computed, inject } from '@angular/core';
import { RevealDirective } from '../../directives/reveal.directive';
import { LanguageService } from '../../services/language.service';

@Component({
  selector: 'app-experience',
  imports: [RevealDirective],
  template: `
    <section id="experiencia" class="section">
      <div class="container">
        <header class="section-head" appReveal>
          <span class="eyebrow">{{ ui().eyebrow }}</span>
          <h2>{{ ui().title }}</h2>
          <p>{{ ui().subtitle }}</p>
        </header>

        <ol class="timeline">
          @for (exp of experiences(); track $index) {
            <li appReveal>
              <span class="marker" [class.current]="exp.current" aria-hidden="true"></span>
              <article class="card item">
                <header>
                  <div>
                    <h3>{{ exp.role }}</h3>
                    <p class="company">
                      {{ exp.company }} · <span>{{ exp.location }}</span>
                    </p>
                  </div>
                  <span class="period" [class.current]="exp.current">{{ exp.period }}</span>
                </header>
                <ul class="bullets">
                  @for (bullet of exp.bullets; track bullet) {
                    <li>{{ bullet }}</li>
                  }
                </ul>
                <div class="chip-list">
                  @for (tech of exp.stack; track tech) {
                    <span class="chip">{{ tech }}</span>
                  }
                </div>
              </article>
            </li>
          }
        </ol>
      </div>
    </section>
  `,
  styles: `
    .timeline {
      list-style: none;
      margin: 0;
      padding: 0 0 0 32px;
      position: relative;
      display: grid;
      gap: 28px;

      &::before {
        content: '';
        position: absolute;
        left: 7px;
        top: 8px;
        bottom: 8px;
        width: 2px;
        background: linear-gradient(var(--gold), color-mix(in srgb, var(--gold) 40%, transparent), transparent);
      }

      > li {
        position: relative;
      }
    }

    .marker {
      position: absolute;
      left: -32px;
      top: 28px;
      width: 16px;
      height: 16px;
      border-radius: 2px;
      rotate: 45deg;
      background: var(--bg);
      border: 2px solid var(--gold);

      &.current {
        background: var(--gold);
        box-shadow: 0 0 0 5px color-mix(in srgb, var(--gold) 20%, transparent);
      }
    }

    .item {
      padding: 26px;

      &:hover {
        border-color: var(--accent-b);
      }

      > header {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        flex-wrap: wrap;
        gap: 12px;
      }

      h3 {
        font-size: 1.2rem;
      }
    }

    .company {
      margin-top: 4px;
      font-weight: 600;
      color: var(--accent);

      span {
        font-weight: 400;
        color: var(--text-muted);
      }
    }

    .period {
      font-family: var(--font-mono);
      font-size: 0.8rem;
      padding: 4px 12px;
      border-radius: 4px;
      border: 1px solid color-mix(in srgb, var(--gold) 35%, var(--border));
      color: var(--text-muted);
      white-space: nowrap;

      &.current {
        color: var(--success);
        border-color: color-mix(in srgb, var(--success) 40%, transparent);
      }
    }

    .bullets {
      margin: 18px 0 20px;
      padding-left: 18px;
      display: grid;
      gap: 8px;
      color: var(--text-muted);

      li::marker {
        color: var(--accent);
      }
    }
  `,
})
export class ExperienceSection {
  private readonly i18n = inject(LanguageService);
  protected readonly experiences = computed(() => this.i18n.content().experiences);
  protected readonly ui = computed(() => this.i18n.ui().experience);
}
