export const app = { isPackaged: false, getAppPath: () => process.cwd(), getPath: () => '/tmp' }
export class BrowserWindow {}
export const ipcMain = { handle: () => undefined, on: () => undefined }
export const dialog = { showOpenDialog: async () => ({ canceled: true, filePaths: [] }) }
export const shell = { openPath: async () => 'ok', showItemInFolder: () => undefined, openExternal: async () => undefined }
export const protocol = { registerSchemesAsPrivileged: () => undefined, registerBufferProtocol: () => undefined }
export const nativeImage = { createFromPath: () => ({}) }
