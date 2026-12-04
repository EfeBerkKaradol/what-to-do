import { useSignedUrl } from '../lib/media'

/** A round photo from a private bucket, or the name's first letter while there is none. */
export function Avatar({
  path,
  name,
  bucket = 'avatars',
  size = 48,
  className = '',
}: {
  path?: string | null
  name?: string
  bucket?: string
  size?: number
  className?: string
}) {
  const url = useSignedUrl(path, bucket)
  const letter = (name?.trim()[0] ?? '?').toLocaleUpperCase('tr')
  return (
    <span className={`avatar ${className}`} style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }} aria-hidden>
      {url ? <img src={url} alt="" /> : <span>{letter}</span>}
    </span>
  )
}
