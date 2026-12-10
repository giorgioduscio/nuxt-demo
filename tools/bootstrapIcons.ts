import iconsList from 'bootstrap-icons/font/bootstrap-icons.json'

// tutte le icone del pacchetto bootstrap-icons installato
export const bootstrapIcons = Object.keys(iconsList)
    .map((name) => ({
        name,
        icon: `bi-${name}`,
    }))
    .sort((a, b) => a.name.localeCompare(b.name))
