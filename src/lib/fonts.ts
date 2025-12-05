
export const availableFonts = [
    'Inter',
    'Playfair Display',
    'Great Vibes',
    'Montserrat',
    'Roboto',
    'Open Sans',
    'Arial',
    'Helvetica',
    'Times New Roman',
    'Georgia',
    'Verdana',
    'Courier New',
    'Lucida Console',
    'Tahoma',
    'Trebuchet MS',
];

const loadedFonts = new Set<string>();

// Function to load a font from Google Fonts
export const loadFont = async (fontFamily: string) => {
  if (loadedFonts.has(fontFamily) || !availableFonts.includes(fontFamily) || !isGoogleFont(fontFamily)) {
    return;
  }

  try {
    // FontFace API is more reliable for tracking loading status
    const font = new FontFace(fontFamily, `url(https://fonts.gstatic.com/s/${fontFamily.toLowerCase().replace(/ /g, '')}/v15/memSYaGs126MiZpBA-UvWbX2vVnXBbObj2OVZyOOSr4BCsCjg.woff2)`);
    await font.load();
    document.fonts.add(font);
    loadedFonts.add(fontFamily);
    console.log(`Font ${fontFamily} loaded`);
  } catch (e) {
    // Fallback for browsers that might have issues
    if (!document.querySelector(`style[data-font-family="${fontFamily}"]`)) {
        const style = document.createElement('style');
        style.dataset.fontFamily = fontFamily;
        style.textContent = `
          @import url('https://fonts.googleapis.com/css2?family=${fontFamily.replace(/ /g, '+')}:wght@400;700&display=swap');
        `;
        document.head.appendChild(style);
        loadedFonts.add(fontFamily);
    }
    console.warn(`Could not load font ${fontFamily} with FontFace API, using CSS fallback.`, e);
  }
};

function isGoogleFont(fontFamily: string) {
    const googleFonts = ['Inter', 'Playfair Display', 'Great Vibes', 'Montserrat', 'Roboto', 'Open Sans'];
    return googleFonts.includes(fontFamily);
}
