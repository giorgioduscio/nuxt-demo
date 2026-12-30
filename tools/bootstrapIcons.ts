import iconsList from 'bootstrap-icons/font/bootstrap-icons.json'
import { iconCategories } from './bootstrapIconCategories'

// categorie ufficiali bootstrap-icons (slug → etichetta), ordine del sito
export const bootstrapIconCategories: { slug: string, label: string }[] = [
    { slug: 'alerts-and-status', label: 'Alerts & Status' },
    { slug: 'apps', label: 'Apps' },
    { slug: 'arrows', label: 'Arrows' },
    { slug: 'badges', label: 'Badges' },
    { slug: 'brand', label: 'Brand' },
    { slug: 'buildings', label: 'Buildings' },
    { slug: 'commerce', label: 'Commerce' },
    { slug: 'communications', label: 'Communications' },
    { slug: 'data', label: 'Data' },
    { slug: 'date-and-time', label: 'Date & Time' },
    { slug: 'devices', label: 'Devices' },
    { slug: 'emoji', label: 'Emoji' },
    { slug: 'entertainment', label: 'Entertainment' },
    { slug: 'files-and-folders', label: 'Files & Folders' },
    { slug: 'geo', label: 'Geo' },
    { slug: 'graphics', label: 'Graphics' },
    { slug: 'layout', label: 'Layout' },
    { slug: 'media', label: 'Media' },
    { slug: 'medical', label: 'Medical' },
    { slug: 'people', label: 'People' },
    { slug: 'real-world', label: 'Real world' },
    { slug: 'security', label: 'Security' },
    { slug: 'shapes', label: 'Shapes' },
    { slug: 'tools', label: 'Tools' },
    { slug: 'transportation', label: 'Transportation' },
    { slug: 'travel', label: 'Travel' },
    { slug: 'typography', label: 'Typography' },
    { slug: 'ui-and-keyboard', label: 'UI & Keyboard' },
    { slug: 'weather', label: 'Weather' },
]

// tutte le icone del pacchetto bootstrap-icons installato, con la loro categoria
export const bootstrapIcons = Object.keys(iconsList)
    .map((name) => ({
        name,
        icon: `bi-${name}`,
        category: iconCategories[name] ?? '',
    }))
    .sort((a, b) => a.name.localeCompare(b.name))
