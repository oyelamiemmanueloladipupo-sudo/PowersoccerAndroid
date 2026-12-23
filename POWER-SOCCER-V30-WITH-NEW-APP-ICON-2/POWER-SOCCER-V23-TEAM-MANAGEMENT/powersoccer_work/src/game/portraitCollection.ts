/**
 * Portrait collection metadata. Existing bundled card images are stylised concept art,
 * not official photographs. Real-photo entries remain source records until their
 * image files and attribution are bundled together.
 */
export interface PortraitSourceRecord {
  person: string;
  role: 'player' | 'coach';
  commonsFile: string;
  author: string;
  license: string;
  sourcePage: string;
  bundled: false;
}

export const PORTRAIT_SOURCE_COLLECTION: PortraitSourceRecord[] = [
  { person: 'Lionel Messi', role: 'player', commonsFile: 'Lionel Messi, 2011.jpg', author: 'Jeroen Bennink', license: 'CC BY 2.0', sourcePage: 'https://commons.wikimedia.org/wiki/File:Lionel_Messi,_2011.jpg', bundled: false },
  { person: 'Cristiano Ronaldo', role: 'player', commonsFile: 'CRonaldo.jpg', author: 'Elemaki', license: 'CC BY 3.0 or GFDL 1.2+', sourcePage: 'https://commons.wikimedia.org/wiki/File:CRonaldo.jpg', bundled: false },
  { person: 'Kylian Mbappé', role: 'player', commonsFile: 'Kylian Mbappé (46369981091).jpg', author: 'Balkan Photos', license: 'CC BY 2.0', sourcePage: 'https://commons.wikimedia.org/wiki/File:Kylian_Mbapp%C3%A9_(46369981091).jpg', bundled: false },
  { person: 'Pep Guardiola', role: 'coach', commonsFile: 'Josep Guardiola 0525.jpg', author: 'Thomas Rodenbücher', license: 'CC BY 2.0', sourcePage: 'https://commons.wikimedia.org/wiki/File:Josep_Guardiola_0525.jpg', bundled: false },
];
