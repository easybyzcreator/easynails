import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getContrastColor(hexColor: string): 'black' | 'white' {
  if (!hexColor) return 'white';
  
  // Remove # if present
  const hex = hexColor.replace('#', '');
  
  // Handle shorthand hex (e.g. #FFF)
  const fullHex = hex.length === 3 
    ? hex.split('').map(char => char + char).join('') 
    : hex;
    
  if (fullHex.length !== 6) return 'white';

  const r = parseInt(fullHex.substring(0, 2), 16);
  const g = parseInt(fullHex.substring(2, 4), 16);
  const b = parseInt(fullHex.substring(4, 6), 16);

  // Using the brightness formula
  const brightness = (r * 299 + g * 587 + b * 114) / 1000;
  
  // If brightness is greater than 160 (light colors), return black text
  // Lowered threshold slightly to accommodate "almost white"
  return brightness > 160 ? 'black' : 'white';
}

export function ensureVisibleColor(hexColor: string): string {
  if (!hexColor) return '#000000';
  
  // Remove # if present
  const hex = hexColor.replace('#', '');
  
  // Handle shorthand hex
  const fullHex = hex.length === 3 
    ? hex.split('').map(char => char + char).join('') 
    : hex;
    
  if (fullHex.length !== 6) return hexColor;

  const r = parseInt(fullHex.substring(0, 2), 16);
  const g = parseInt(fullHex.substring(2, 4), 16);
  const b = parseInt(fullHex.substring(4, 6), 16);

  const brightness = (r * 299 + g * 587 + b * 114) / 1000;
  
  // If brightness is too high (close to white), return black
  // A threshold of 220 is very light, 255 is pure white.
  return brightness > 220 ? '#000000' : hexColor;
}
