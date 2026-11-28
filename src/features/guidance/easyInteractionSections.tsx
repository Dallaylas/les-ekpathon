import { RegimenSummary } from '../medication/RegimenSummary'
import type { Regimen } from '../medication/regimen'
import type { LeafletDoc, LeafletSection } from '../medicines/leaflet'
import type { EasyInteractionPage, EasyInteractionSection } from './EasyInteractionView'

const MAIN_SECTION_COUNT = 6

/** Use the package leaflet's complete section text. Any appendix stays accessible as a page. */
export function easyInteractionSections(doc: LeafletDoc, regimen: Regimen): EasyInteractionSection[] {
  const sections = doc.sections.slice(0, MAIN_SECTION_COUNT)
  const dosageSectionIndex = sections.findIndex((section) => section.number === '3')
  const regimenIndex = dosageSectionIndex >= 0 ? dosageSectionIndex : Math.min(2, sections.length - 1)

  return sections.map((section, index) => {
    const id = `leaflet-${index}`
    const pages: EasyInteractionPage[] = [leafletPage(section, id)]
    if (index === regimenIndex) {
      pages.push({ id: 'regimen', title: 'Το πρόγραμμα λήψης σας', content: <RegimenSummary regimen={regimen} /> })
    }
    if (index === MAIN_SECTION_COUNT - 1) {
      doc.sections.slice(MAIN_SECTION_COUNT).forEach((appendix, appendixIndex) => {
        pages.push(leafletPage(appendix, `appendix-${appendixIndex}`, appendix.title))
      })
    }
    return { title: section.title, pages }
  })
}

function leafletPage(section: LeafletSection, id: string, title?: string): EasyInteractionPage {
  return { id, title, content: <p className="full-leaflet__text">{section.text}</p> }
}
