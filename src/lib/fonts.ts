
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

const googleFonts = ['Inter', 'Playfair Display', 'Great Vibes', 'Montserrat', 'Roboto', 'Open Sans'];

function isGoogleFont(fontFamily: string): boolean {
    return googleFonts.includes(fontFamily);
}

export const loadFont = async (fontFamily: string): Promise<void> => {
  if (loadedFonts.has(fontFamily) || !isGoogleFont(fontFamily)) {
    return;
  }

  try {
    const fontFace = new FontFace(fontFamily, `url(https://fonts.googleapis.com/css2?family=${fontFamily.replace(/ /g, '+')}&display=swap)`);
    await fontFace.load();
    document.fonts.add(fontFace);
    loadedFonts.add(fontFamily);
    // console.log(`Font ${fontFamily} loaded successfully via FontFace API.`);
  } catch (e) {
    console.warn(`Could not load font ${fontFamily} with FontFace API, falling back to CSS @import.`, e);
    
    // Fallback to <style> tag
    if (!document.head.querySelector(`[data-font-name="${fontFamily}"]`)) {
        const style = document.createElement('style');
        style.dataset.fontName = fontFamily;
        style.textContent = `@import url('https://fonts.googleapis.com/css2?family=${fontFamily.replace(/ /g, '+')}:wght@400;700&display=swap');`;
        document.head.appendChild(style);
    }
    
    // Add to loaded fonts even on fallback to avoid re-adding the style tag
    loadedFonts.add(fontFamily);
  }
};
