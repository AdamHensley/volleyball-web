const SIZE = 400

/**
 * Cuts the middle square out of a photo and makes it a small JPEG. Drawing it again also leaves out what the
 * phone saved in the file, such as where the photo was taken.
 */
export async function shrinkPhoto(file: Blob): Promise<Blob> {
  const image = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  canvas.width = SIZE
  canvas.height = SIZE
  const context = canvas.getContext('2d')
  if (!context) throw new Error('This browser can’t draw images')
  // JPEGs have no transparency, which would turn black.
  context.fillStyle = '#fff'
  context.fillRect(0, 0, SIZE, SIZE)
  context.imageSmoothingQuality = 'high'
  const side = Math.min(image.width, image.height)
  context.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, SIZE, SIZE)
  image.close()
  return new Promise((resolve, reject) =>
    canvas.toBlob((jpeg) => (jpeg ? resolve(jpeg) : reject(new Error('Could not save the photo'))), 'image/jpeg', 0.85),
  )
}
