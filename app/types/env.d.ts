/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly WORKER_URL?: string
  readonly WORKER_API_KEY?: string
  readonly VITE_WORKER_URL?: string
  readonly VITE_WORKER_API_KEY?: string
  readonly API_SECRET?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<{}, {}, any>
  export default component
}

declare module 'docxtemplater-image-module-free' {
  const ImageModule: any
  export default ImageModule
}

declare module 'pizzip' {
  const PizZip: any
  export default PizZip
}

declare module 'docxtemplater' {
  const Docxtemplater: any
  export default Docxtemplater
}

declare module 'file-saver' {
  export function saveAs(data: Blob | string, filename?: string, options?: any): void
}
