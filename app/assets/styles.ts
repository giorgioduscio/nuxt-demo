

export default function customStyle() {
  const styleElement = document.createElement('style');
  styleElement.id = 'dynamic-utility-styles';

  styleElement.textContent = rotations() + dimentions() + columnsGrid();
  document.head.appendChild(styleElement);
}

/* 
DIMENSIONI 
*/

function dimentions() {
  // Proprietà standard (larghezza, altezza, ecc.)
  const standardProperties = ['w', 'h', 'max-w', 'min-w', 'max-h', 'min-h'];
  
  // Valori standard (misure in pixel e valori speciali)
  const standardValues = [
    '10px', '20px', '30px', '40px', '50px', '60px', '70px', '80px', '90px', 
    '100px', '150px', '200px', '300px', '400px',
    '500px', '600px', '700px', '800px', '900px', '1000px', '1500px',
    '2000px', '2500px', '3000px', 'max-content', 'min-content', 'fit-content'
  ];
  
  // Mappatura delle abbreviazioni alle proprietà CSS complete
  const propertyMap: Record<string, string> = {
    'w': 'width',
    'h': 'height',
    'max-w': 'max-width',
    'min-w': 'min-width',
    'max-h': 'max-height',
    'min-h': 'min-height',
  };
  
  let cssRules = '';

  for (const prop of standardProperties) {
    for (const value of standardValues) {
      const cssProperty = propertyMap[prop];
      const className = `${prop}-${value}`;
      cssRules += `
        .${className} {
          ${cssProperty}: ${value} !important;
        }
      `;
    }
  }
  
  return cssRules;
}

/* GRIGLIE */
function columnsGrid() {
  const gridPatterns = [
    // Pattern con 1 colonna
    '1fr',

    // Pattern con 2 colonne
    'auto-1fr', '1fr-auto',
    'auto-2fr', '2fr-auto',
    '1fr-2fr', '2fr-1fr',
    'auto-auto', '1fr-1fr',

    // Pattern con 3 colonne
    'auto-1fr-auto', '1fr-auto-1fr', 'auto-1fr-1fr',
    '1fr-1fr-auto', '1fr-auto-auto', 'auto-auto-1fr',
    '1fr-1fr-1fr', '1fr-1fr-2fr', '1fr-2fr-1fr', '2fr-1fr-1fr',
    '1fr-2fr-3fr', '2fr-1fr-3fr', '3fr-2fr-1fr',
    'auto-2fr-1fr', '1fr-auto-2fr', '1fr-2fr-auto',

    // Pattern con 4 colonne
    '1fr-1fr-1fr-1fr', '1fr-1fr-1fr-2fr', '1fr-1fr-2fr-1fr', '1fr-2fr-1fr-1fr', '2fr-1fr-1fr-1fr',
    'auto-1fr-1fr-1fr', '1fr-auto-1fr-1fr', '1fr-1fr-auto-1fr', '1fr-1fr-1fr-auto',
    'auto-1fr-auto-1fr', '1fr-auto-1fr-auto', '1fr-1fr-auto-auto', 'auto-auto-1fr-1fr',
    '1fr-2fr-1fr-2fr', '2fr-1fr-2fr-1fr',

    // Pattern con 5 colonne
    '1fr-1fr-1fr-1fr-1fr', '1fr-1fr-1fr-1fr-2fr', '1fr-1fr-1fr-2fr-1fr', '1fr-1fr-2fr-1fr-1fr',
    '1fr-2fr-1fr-1fr-1fr', '2fr-1fr-1fr-1fr-1fr',
    'auto-1fr-1fr-1fr-1fr', '1fr-auto-1fr-1fr-1fr', '1fr-1fr-auto-1fr-1fr',
    '1fr-1fr-1fr-auto-1fr', '1fr-1fr-1fr-1fr-auto',

    // Pattern con misure relative
    '1fr-2fr-3fr-1fr', '2fr-1fr-3fr-1fr', '1fr-3fr-2fr-1fr',
    '1fr-1fr-2fr-3fr', '3fr-2fr-1fr-1fr',

    // Pattern con combinazioni di auto e fr
    'auto-1fr-2fr-3fr', '1fr-auto-2fr-3fr', '1fr-2fr-auto-3fr', '1fr-2fr-3fr-auto',
    'auto-auto-1fr-2fr', 'auto-1fr-auto-2fr', 'auto-1fr-2fr-auto', '1fr-auto-2fr-auto',
  ];

  // Genera le classi CSS per i pattern di grid-template-columns
  let cssRules ='';
  for (const pattern of gridPatterns) {
    cssRules += `
      .cols-${pattern} {
        grid-template-columns: ${pattern.replace(/-/g, ' ')} !important;
      }
      .rows-${pattern} {
        grid-template-rows: ${pattern.replace(/-/g, ' ')} !important;
      }
    `;
  }

  const staticGridRoles = `
  .flexible-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(80px, 1fr));
  }
  `;
  
  return cssRules + staticGridRoles;
}


/* ROTEAZIONE ELEMENTO
Esempi utilizzo
<i class="30deg">Ciao</i>
<i class="-45deg">Ciao</i>
*/
function rotations() {
  const values = [
    15, 30, 45, 60, 75, 
    90,  105, 120, 135, 150, 165, 
    180, 195, 210, 225, 240, 255, 
    270, 285, 300, 315, 330, 345,
  ]

  // CSS.escape è necessario perché i nomi classe che iniziano con una cifra
  // o con "-" + cifra non sono selettori CSS validi senza escaping
  // display: inline-block è necessario perché rotate/transform non si
  // applicano agli elementi inline (es. <i>, <span>)
  const classNames = values.map(num=>`
    .${CSS.escape(`${num}deg`)} {
      display: inline-block;
      rotate: ${num}deg !important;
    }
    .${CSS.escape(`-${num}deg`)} {
      display: inline-block;
      rotate: -${num}deg !important;
    }
  `)

  return classNames.join('\n')
}
