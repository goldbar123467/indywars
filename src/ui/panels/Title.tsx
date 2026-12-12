import type { HUD } from '../contract'
import './title.css'

// The two rows share the same cap height, stem width and 13-degree rake.
const c =
  'M90 47H56V36Q56 27 47 27H43Q34 27 34 36V80Q34 89 43 89H47Q56 89 56 80V68H90V85Q90 116 57 116H33Q0 116 0 85V31Q0 0 33 0H57Q90 0 90 31Z'
const i = 'M97 0H131V116H97Z'

function Wordmark() {
  return (
    <h1 class="cc-wordmark" aria-label="Circle City">
      <svg viewBox="0 0 550 241" fill="currentColor" aria-hidden="true">
        <g transform="translate(56 1) skewX(-13)">
          <path d={c} />
          <path d={i} />
          <path
            fill-rule="evenodd"
            transform="translate(138 0)"
            d="M0 0H58Q92 0 92 30V42Q92 61 75 67L95 116H59L43 73H34V116H0ZM34 25V49H48Q58 49 58 41V33Q58 25 48 25Z"
          />
          <path d={c} transform="translate(236 0)" />
          <path d="M333 0H367V88H409V116H333Z" />
          <path d="M415 0H492V27H449V45H486V70H449V89H492V116H415Z" />
          <g transform="translate(0 123)" fill="var(--cc-orange)">
            <path d={c} />
            <path d={i} />
            <path d="M138 0H226V28H199V116H165V28H138Z" />
            <path d="M230 0H266L282 45L298 0H334L299 74V116H265V74Z" />
          </g>
          <g transform="translate(326 123)">
            <path d="M28 0Q42 0 56 3V29Q42 26 28 26ZM84 9Q98 12 112 12V38Q98 38 84 35ZM140 9Q154 6 168 0V26Q154 32 140 35Z" />
            <path d="M0 32Q14 26 28 26V52Q14 52 0 58ZM56 29L84 35V61L56 55ZM112 38Q126 38 140 35V61Q126 64 112 64Z" />
            <path
              transform="translate(0 52)"
              d="M28 0Q42 0 56 3V29Q42 26 28 26ZM84 9Q98 12 112 12V38Q98 38 84 35ZM140 9Q154 6 168 0V26Q154 32 140 35Z"
            />
            <path
              transform="translate(0 52)"
              d="M0 32Q14 26 28 26V52Q14 52 0 58ZM56 29L84 35V61L56 55ZM112 38Q126 38 140 35V61Q126 64 112 64Z"
            />
          </g>
        </g>
      </svg>
    </h1>
  )
}

const choices = [
  {
    key: 'new',
    label: 'New story',
    icon: 'M4 21V4Q8 1 13 4T22 4V15Q18 18 13 15T4 15',
  },
  {
    key: 'free',
    label: 'Free drive',
    icon: 'M2 18V12L5 9L7 5H17L19 9L22 12V18ZM5 10H19M2 9H4M20 9H22M5 14H8M16 14H19M5 19V20M19 19V20',
  },
  {
    key: 'continue',
    label: 'Continue',
    icon: 'M3 10A9 9 0 1 1 4 16M3 4V10H9M12 7V12L16 14',
  },
  {
    key: 'settings',
    label: 'Settings',
    icon: 'M3 6H7M11 6H21M3 12H14M18 12H21M3 18H5M9 18H21M7 4V8H11V4ZM14 10V14H18V10ZM5 16V20H9V16Z',
  },
  {
    key: 'credits',
    label: 'Credits',
    icon: 'M12 2L15 8L22 9L17 14L18 21L12 18L6 21L7 14L2 9L9 8Z',
  },
]

export function Title({ h }: { h: HUD }) {
  const saved = Object.values(h.slots).some(Boolean)
  return (
    <main class="cc-title">
      <div class="cc-title-layout">
        <Wordmark />
        <nav aria-label="Main menu" class="cc-title-menu">
          {choices.map(({ key, label, icon }) => {
            const locked = key === 'continue' && !saved
            return (
              <button
                key={key}
                type="button"
                disabled={locked}
                data-autofocus={key === (saved ? 'continue' : 'new') || undefined}
                title={locked ? 'No saved games in this browser' : undefined}
                onPointerMove={(e) => {
                  if (e.pointerType === 'mouse' && e.currentTarget !== document.activeElement)
                    e.currentTarget.focus({ preventScroll: true })
                }}
                onClick={() => h.action(key)}
              >
                <svg class="cc-title-icon" viewBox="0 0 24 24" aria-hidden="true">
                  <path d={icon} />
                </svg>
                {label}
                {locked ? (
                  <svg class="cc-title-lock" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M5 10H19V21H5ZM8 10V7A4 4 0 0 1 16 7V10" />
                  </svg>
                ) : (
                  <svg class="cc-title-go" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M4 5L11 12L4 19M13 5L20 12L13 19" />
                  </svg>
                )}
              </button>
            )
          })}
        </nav>
      </div>
      <footer class="cc-title-footer">
        <div class="cc-title-help">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> Navigate
          </span>
          <span>
            <kbd>Enter</kbd> Select
          </span>
          {saved && (
            <button type="button" onClick={() => h.action('saves')}>
              Load game
            </button>
          )}
        </div>
        <div class="cc-title-location">
          <svg viewBox="0 0 28 28" aria-hidden="true">
            <circle cx="14" cy="14" r="10" fill="none" stroke="currentColor" stroke-width="1.5" />
            <path fill="currentColor" d="M13 0H15V8H13ZM13 20H15V28H13ZM0 13H8V15H0ZM20 13H28V15H20Z" />
            <circle cx="14" cy="14" r="3" fill="var(--cc-orange)" />
          </svg>
          Indianapolis, IN
        </div>
      </footer>
    </main>
  )
}
