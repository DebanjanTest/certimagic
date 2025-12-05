
export const availableFonts = [
    'Inter',
    'Arial',
    'Helvetica',
    'Times New Roman',
    'Georgia',
    'Verdana',
    'Courier New',
    'Lucida Console',
    'Tahoma',
    'Trebuchet MS',
    'Playfair Display',
    'Great Vibes',
    'Montserrat',
    'Roboto',
    'Open Sans'
];

const loadedFonts = new Set<string>();

// Function to load a font
export const loadFont = async (fontFamily: string) => {
  if (loadedFonts.has(fontFamily) || !availableFonts.includes(fontFamily)) {
    return;
  }

  try {
    const font = new FontFace(fontFamily, `url(https://fonts.gstatic.com/s/${fontFamily.toLowerCase().replace(/ /g, '')}/v15/memSYaGs126MiZpBA-UvWbX2vVnXBbObj2OVZyOOSr4BCsCjg.woff2)`);
    await font.load();
    (document.fonts as any).add(font);
    loadedFonts.add(fontFamily);
    console.log(`Font ${fontFamily} loaded`);
  } catch (e) {
    console.warn(`Could not load font ${fontFamily}:`, e);
  }
};
