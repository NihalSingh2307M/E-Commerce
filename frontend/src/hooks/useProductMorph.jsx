import { useCallback, useState } from 'react'
import { ProductMorphPanel } from '../components/ProductMorph'

const rectOf = (el) => {
  const r = el.getBoundingClientRect()
  return { left: r.left, top: r.top, width: r.width, height: r.height }
}

const fontOf = (el) => parseFloat(getComputedStyle(el).fontSize)

// Returns the opener for a card, the id of the open product, and the panel node to render anywhere in the section.
export const useProductMorph = () => {
  const [panel, setPanel] = useState(null)

  const open = useCallback((item, cardEl) => {
    const part = (name) => cardEl.querySelector(`[data-morph="${name}"]`)
    setPanel({
      item,
      from: {
        card: rectOf(cardEl),
        img: rectOf(part('img')),
        title: rectOf(part('title')),
        meta: rectOf(part('meta')),
        titleFS: fontOf(part('title')),
        metaFS: fontOf(part('meta')),
      },
    })
  }, [])

  const handleClosed = useCallback(() => setPanel(null), [])

  const panelNode = panel ? (
    <ProductMorphPanel key={panel.item._id} product={panel.item} from={panel.from} onClosed={handleClosed} />
  ) : null

  return { open, activeId: panel?.item._id ?? null, panelNode }
}
