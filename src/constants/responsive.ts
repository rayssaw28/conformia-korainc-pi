import { Platform } from 'react-native';

export function responsiveFontSize(mobileSize: number): number {
  if (Platform.OS !== 'web') return mobileSize;

  if (mobileSize <= 10) return 14;
  if (mobileSize <= 12) return 15;
  if (mobileSize <= 14) return 16;
  if (mobileSize <= 16) return 17;
  if (mobileSize <= 18) return 21;
  if (mobileSize <= 20) return 23;
  return mobileSize + 2;
}

export function responsiveLineHeight(mobileLineHeight: number): number {
  if (Platform.OS !== 'web') return mobileLineHeight;

  if (mobileLineHeight <= 18) return mobileLineHeight + 4;
  if (mobileLineHeight <= 25) return mobileLineHeight + 3;
  return mobileLineHeight + 2;
}

export function isDesktopWeb(width: number): boolean {
  return Platform.OS === 'web' && width >= 900;
}

export function isWideWeb(width: number): boolean {
  return Platform.OS === 'web' && width >= 1180;
}
