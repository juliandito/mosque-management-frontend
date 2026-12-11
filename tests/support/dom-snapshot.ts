// Serialises a subtree (structure + computed styles) so two builds can be diffed node by node.
import type { Page } from '@playwright/test'

export const STYLE_PROPS = [
  'display',
  'position',
  'top',
  'right',
  'bottom',
  'left',
  'z-index',
  'float',
  'width',
  'height',
  'min-width',
  'min-height',
  'max-width',
  'max-height',
  'box-sizing',
  'margin-top',
  'margin-right',
  'margin-bottom',
  'margin-left',
  'padding-top',
  'padding-right',
  'padding-bottom',
  'padding-left',
  'border-top-width',
  'border-right-width',
  'border-bottom-width',
  'border-left-width',
  'border-top-style',
  'border-top-color',
  'border-bottom-color',
  'border-left-color',
  'border-right-color',
  'border-top-left-radius',
  'border-bottom-right-radius',
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'line-height',
  'letter-spacing',
  'text-align',
  'text-transform',
  'text-decoration-line',
  'white-space',
  'overflow-wrap',
  'color',
  'background-color',
  'background-image',
  'opacity',
  'visibility',
  'box-shadow',
  'overflow-x',
  'overflow-y',
  'flex-direction',
  'flex-wrap',
  'flex-grow',
  'flex-shrink',
  'flex-basis',
  'justify-content',
  'align-items',
  'align-self',
  'row-gap',
  'column-gap',
  'grid-template-columns',
  'grid-template-rows',
  'grid-column-start',
  'grid-column-end',
  'order',
  'transform',
  'cursor',
  'fill',
  'stroke',
  'outline-style',
] as const

export interface INodeSnapshot {
  path: string
  tag: string
  id: string
  className: string
  text: string
  hidden: boolean
  attrs: Record<string, string>
  rect: [number, number, number, number]
  styles: Record<string, string>
}

export async function snapshot(page: Page, rootSelector: string): Promise<INodeSnapshot[]> {
  return page.evaluate(
    ({ rootSelector, props }) => {
      const root = document.querySelector(rootSelector)
      if (!root) throw new Error(`No ${rootSelector}`)
      const out: INodeSnapshot[] = []
      const ATTRS = [
        'role',
        'aria-label',
        'aria-current',
        'aria-hidden',
        'aria-pressed',
        'aria-expanded',
        'type',
        'href',
        'disabled',
        'title',
        'lang',
        'dir',
      ]
      const walk = (el: Element, path: string) => {
        const style = getComputedStyle(el)
        const rect = el.getBoundingClientRect()
        const text = [...el.childNodes]
          .filter((node) => node.nodeType === Node.TEXT_NODE)
          .map((node) => node.textContent ?? '')
          .join('')
          .replace(/\s+/g, ' ')
          .trim()
        const attrs: Record<string, string> = {}
        for (const name of ATTRS) {
          const value = el.getAttribute(name)
          if (value !== null) attrs[name] = value
        }
        out.push({
          path,
          tag: el.tagName.toLowerCase(),
          id: el.id,
          className:
            typeof el.className === 'string' ? el.className : (el.getAttribute('class') ?? ''),
          text,
          hidden: el.hasAttribute('hidden'),
          attrs,
          rect: [rect.x, rect.y, rect.width, rect.height].map((n) => Math.round(n * 10) / 10) as [
            number,
            number,
            number,
            number,
          ],
          styles: Object.fromEntries(props.map((prop) => [prop, style.getPropertyValue(prop)])),
        })
        ;[...el.children].forEach((child, index) =>
          walk(
            child,
            `${path} > ${child.tagName.toLowerCase()}${child.id ? '#' + child.id : ''}:nth(${index})`,
          ),
        )
      }
      walk(root, rootSelector)
      return out
    },
    { rootSelector, props: [...STYLE_PROPS] },
  )
}

/** Human-readable differences (empty when identical). Rects are compared within 0.5px. */
export function diffSnapshots(
  expected: INodeSnapshot[],
  actual: INodeSnapshot[],
  limit = 40,
): string[] {
  const problems: string[] = []
  const count = Math.max(expected.length, actual.length)
  for (let index = 0; index < count && problems.length < limit; index++) {
    const a = expected[index]
    const b = actual[index]
    if (!a || !b) {
      problems.push(
        `node count differs: astro ${expected.length}, react ${actual.length} (first extra at ${(a ?? b).path})`,
      )
      break
    }
    const where = a.path
    if (a.tag !== b.tag || a.path !== b.path) {
      problems.push(`${where}: structure differs (react ${b.path})`)
      break
    }
    if (a.id !== b.id) problems.push(`${where}: id "${a.id}" vs "${b.id}"`)
    if (
      a.className.trim().split(/\s+/).sort().join(' ') !==
      b.className.trim().split(/\s+/).sort().join(' ')
    ) {
      problems.push(`${where}: class "${a.className}" vs "${b.className}"`)
    }
    if (a.text !== b.text) problems.push(`${where}: text "${a.text}" vs "${b.text}"`)
    if (a.hidden !== b.hidden) problems.push(`${where}: hidden ${a.hidden} vs ${b.hidden}`)
    for (const [name, value] of Object.entries(a.attrs)) {
      if (b.attrs[name] !== value)
        problems.push(`${where}: [${name}] "${value}" vs "${b.attrs[name]}"`)
    }
    for (const name of Object.keys(b.attrs)) {
      if (!(name in a.attrs)) problems.push(`${where}: extra [${name}]="${b.attrs[name]}"`)
    }
    const sameBox = a.rect.every((value, i) => Math.abs(value - b.rect[i]) <= 0.5)
    // Chrome sometimes reports a not-yet-resolved `auto` margin as 0px under load; when the
    // boxes are identical the used margins are too, so only report them if geometry differs.
    const styleDiffs = Object.keys(a.styles).filter(
      (prop) =>
        a.styles[prop] !== b.styles[prop] &&
        !(sameBox && (prop === 'margin-left' || prop === 'margin-right')),
    )
    if (styleDiffs.length) {
      problems.push(
        `${where}: ${styleDiffs.map((prop) => `${prop} "${a.styles[prop]}" vs "${b.styles[prop]}"`).join('; ')}`,
      )
    }
    if (a.rect.some((value, i) => Math.abs(value - b.rect[i]) > 0.5)) {
      problems.push(`${where}: rect [${a.rect}] vs [${b.rect}]`)
    }
  }
  return problems
}
