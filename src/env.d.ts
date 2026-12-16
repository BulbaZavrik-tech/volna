/// <reference types="vite/client" />

declare const __APP_VERSION__: string
declare const __GITHUB_REPO__: string

declare module 'jsmediatags' {
  interface TagPicture {
    format: string
    data: number[] | Uint8Array
  }
  interface Tags {
    title?: string
    artist?: string
    album?: string
    genre?: string
    year?: string
    picture?: TagPicture
  }
  interface TagResult {
    tags: Tags
  }
  interface Reader {
    read(options: { onSuccess: (result: TagResult) => void; onError: (error: unknown) => void }): void
  }
  const jsmediatags: { read: (file: Blob | File, callbacks: { onSuccess: (result: TagResult) => void; onError: (error: unknown) => void }) => void }
  export default jsmediatags
}
