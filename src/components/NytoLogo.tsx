import React from 'react';
import { useNyto } from '../context/NytoContext';

interface NytoLogoProps {
  size?: number;
  showWordmark?: boolean;
  className?: string;
}

const APP_ICON_SRC = './assets/aistudio/nyto-app-icon-1024_4120ac56.png';
const LOGO_DARK_SRC = './assets/aistudio/nyto-logo-horizontal-dark_20e70859.png';
const LOGO_LIGHT_SRC = './assets/aistudio/nyto-logo-horizontal_cb378d6d.png';

/**
 * Renders the user's official supplied NYTO brand assets.
 * Automatically switches between the dark and light horizontal lockups
 * when showWordmark is enabled, and uses relative paths for APK WebView support.
 */
export const NytoLogo: React.FC<NytoLogoProps> = ({
  size = 28,
  showWordmark = false,
  className = '',
}) => {
  const { resolvedTheme } = useNyto();

  if (showWordmark) {
    const height = Math.max(24, Math.round(size * 1.15));
    const src = resolvedTheme === 'dark' ? LOGO_DARK_SRC : LOGO_LIGHT_SRC;
    return (
      <img
        src={src}
        alt="NYTO"
        style={{ height: `${height}px` }}
        className={`w-auto object-contain select-none shrink-0 ${className}`}
        draggable={false}
      />
    );
  }

  return (
    <img
      src={APP_ICON_SRC}
      alt="NYTO"
      width={size}
      height={size}
      style={{ width: `${size}px`, height: `${size}px` }}
      className={`object-contain select-none shrink-0 ${className}`}
      draggable={false}
    />
  );
};
