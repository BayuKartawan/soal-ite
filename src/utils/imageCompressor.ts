/**
 * Utilities for client-side image compression and conversion for Gemini AI Vision
 */

export interface CompressedImageResult {
  file: File
  dataUrl: string
}

export const compressImage = (
  file: File,
  maxWidth = 1600,
  maxHeight = 1600,
  quality = 0.8
): Promise<CompressedImageResult> => {
  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.readAsDataURL(file)
    reader.onload = (event) => {
      const img = new Image()
      img.src = event.target?.result as string
      img.onload = () => {
        let width = img.width
        let height = img.height

        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width)
            width = maxWidth
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height)
            height = maxHeight
          }
        }

        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        ctx?.drawImage(img, 0, 0, width, height)

        canvas.toBlob(
          (blob) => {
            if (!blob) {
              resolve({ file, dataUrl: event.target?.result as string })
              return
            }
            const newFile = new File([blob], file.name, {
              type: 'image/jpeg',
              lastModified: Date.now()
            })
            resolve({ file: newFile, dataUrl: canvas.toDataURL('image/jpeg', quality) })
          },
          'image/jpeg',
          quality
        )
      }
    }
  })
}

export const fileToGenerativePart = async (
  file: File
): Promise<{ inlineData: { data: string; mimeType: string } }> => {
  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.onloadend = () => {
      const result = reader.result as string
      resolve({
        inlineData: {
          data: result.split(',')[1],
          mimeType: file.type || 'image/jpeg'
        }
      })
    }
    reader.readAsDataURL(file)
  })
}
