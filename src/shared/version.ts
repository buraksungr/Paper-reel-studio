/**
 * Uygulama sürümü — TEK kaynak.
 * package.json `version` alanıyla senkron tutulur (scripts/check-version.mjs
 * ve verify kapısı bunu denetler). Üst bardaki rozet ve kurulum dosyası adı
 * buradaki değeri kullanır.
 */
export const APP_VERSION = '1.0.9'

/** Kurulum dosyası adı: Paper-Reel-Studio-Setup-v1.0.9.exe */
export const INSTALLER_BASENAME = `Paper-Reel-Studio-Setup-v${APP_VERSION}`
