import { useCallback, useEffect, useState } from 'react'
import { api } from '../api/client'

type Props = {
  /** The player's name. Its first letters stand in for a missing photo. */
  name: string
  photoId?: string
  /** The signed-in person's own photo, which they can see without being a director. */
  own?: boolean
}

const fetchPhoto = (photoId: string, own: boolean) =>
  own
    ? api.GET('/api/v1/me/profile/photo', { parseAs: 'blob' })
    : api.GET('/api/v1/profiles/photos/{photoId}', { params: { path: { photoId } }, parseAs: 'blob' })

/** A player's photo, always next to their name. It needs a sign-in, so an image can't load it by its address. */
export function Photo({ name, photoId, own = false }: Props) {
  const [photo, setPhoto] = useState<{ id: string; blob: Blob } | null>(null)

  useEffect(() => {
    if (!photoId) return
    let cancelled = false
    fetchPhoto(photoId, own).then(
      ({ data }) => {
        if (data && !cancelled) setPhoto({ id: photoId, blob: data })
      },
      // The letters stay.
      () => {},
    )
    return () => {
      cancelled = true
    }
  }, [photoId, own])

  return <PhotoCircle name={name} photo={photo && photo.id === photoId ? photo.blob : null} />
}

/** The same circle for a photo that is already on this device. */
export function PhotoCircle({ name, photo }: { name: string; photo: Blob | null }) {
  const show = useCallback(
    (image: HTMLImageElement | null) => {
      if (!image || !photo) return
      const url = URL.createObjectURL(photo)
      image.src = url
      return () => URL.revokeObjectURL(url)
    },
    [photo],
  )

  if (photo) return <img className="photo" ref={show} alt="" />
  const words = name.split(' ').filter(Boolean)
  const letters = [words[0], words.length > 1 ? words.at(-1) : ''].map((word) => [...(word ?? '')][0] ?? '')
  return (
    <span className="photo" aria-hidden="true">
      {letters.join('').toUpperCase()}
    </span>
  )
}
