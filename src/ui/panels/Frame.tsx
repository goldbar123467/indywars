import type { ComponentChildren } from 'preact'
import type { HUD } from '../contract'

type FrameProps = {
  h: HUD
  title: string
  eyebrow?: string
  width?: 'narrow' | 'normal' | 'wide' | 'dock'
  back?: string | false
  class?: string
  children: ComponentChildren
}

export function Frame({
  h,
  title,
  eyebrow = 'Circle City',
  width = 'normal',
  back = 'Back',
  class: extra = '',
  children,
}: FrameProps) {
  return (
    <div class={`cc-layer cc-layer-${width}`}>
      <section
        class={`cc-frame ${extra}`}
        role="dialog"
        aria-modal={width !== 'dock'}
        aria-labelledby="cc-panel-title"
      >
        <header class="cc-frame-head">
          <div>
            <div class="cc-tag">{eyebrow}</div>
            <h2 id="cc-panel-title" class="cc-headline">
              {title}
            </h2>
          </div>
          {back && (
            <button type="button" class="cc-frame-back" onClick={() => h.action('Escape')}>
              <kbd aria-hidden="true">Esc</kbd>
              {back}
            </button>
          )}
        </header>
        <div class="cc-frame-body">{children}</div>
      </section>
    </div>
  )
}
