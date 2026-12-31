/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { useTranslation } from 'react-i18next'

import { Spinner } from '@/components/ui/spinner'
import type { PublicCapability } from '@/features/capabilities/types'
import { CategoryGlyph } from '@/features/public-catalog/components/category-glyph'
import { CATEGORY_LABEL_KEYS } from '@/features/public-catalog/lib/catalog'
import { isVideoMediaUrl } from '@/features/public-catalog/lib/sanitize'

import '../shared-cover.css'

type SharedCoverItem = {
  category: string
  cover_url?: string
  cover_type?: string
  icon_url?: string
}

function useFeaturedMediaQuery(query: string) {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const media = window.matchMedia(query)
      media.addEventListener('change', onChange)
      return () => media.removeEventListener('change', onChange)
    },
    [query]
  )
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false
  )
}

function seekFeaturedFirstFrame(video: HTMLVideoElement) {
  try {
    const target =
      Number.isFinite(video.duration) && video.duration > 0
        ? Math.min(0.1, video.duration / 2)
        : 0.1
    if (video.currentTime !== target) video.currentTime = target
  } catch {
    // Some browsers reject seeking before metadata is available.
  }
}

function FeaturedPlaceholder(props: { item: SharedCoverItem }) {
  const { t } = useTranslation()
  const icon = props.item.icon_url?.trim() || ''
  const [brokenIcon, setBrokenIcon] = useState('')
  const category = props.item.category || 'other'
  const label = Object.hasOwn(CATEGORY_LABEL_KEYS, category)
    ? CATEGORY_LABEL_KEYS[category]
    : CATEGORY_LABEL_KEYS.other
  return (
    <div className='b6-cover-placeholder' aria-hidden='true'>
      {icon && brokenIcon !== icon ? (
        <img
          className='b6-cover-placeholder-icon'
          src={icon}
          alt=''
          draggable={false}
          onError={() => setBrokenIcon(icon)}
        />
      ) : (
        <CategoryGlyph category={category} />
      )}
      <span>{t(label)}</span>
    </div>
  )
}

function FeaturedVideoCover(props: {
  item: SharedCoverItem
  src: string
  active: boolean
  visible: boolean
}) {
  const { t } = useTranslation()
  const videoRef = useRef<HTMLVideoElement>(null)
  const [ready, setReady] = useState(false)
  const [broken, setBroken] = useState(false)
  const mobile = useFeaturedMediaQuery('(max-width: 699px)')
  const reduced = useFeaturedMediaQuery('(prefers-reduced-motion: reduce)')
  const shouldPlay =
    props.active && props.visible && !mobile && !reduced && !broken

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    video.muted = true
    if (!shouldPlay) {
      video.pause()
      if (video.readyState >= HTMLMediaElement.HAVE_METADATA) {
        seekFeaturedFirstFrame(video)
      }
      return
    }
    const playing = video.play()
    if (playing) {
      playing.catch(() => {
        // Autoplay may be blocked or interrupted; the first frame remains visible.
      })
    }
    return () => {
      video.pause()
    }
  }, [shouldPlay])

  if (broken) return <FeaturedPlaceholder item={props.item} />

  return (
    <>
      <video
        className='b6-cover-video-marker'
        ref={videoRef}
        src={props.src}
        muted
        loop
        playsInline
        autoPlay={shouldPlay}
        preload='metadata'
        aria-hidden='true'
        onLoadedMetadata={(event) => {
          const video = event.currentTarget
          if (!shouldPlay) seekFeaturedFirstFrame(video)
        }}
        onLoadedData={() => setReady(true)}
        onSeeked={() => setReady(true)}
        onPlaying={() => setReady(true)}
        onError={() => setBroken(true)}
      />
      {!ready && (
        <span className='nocto-cap-cover-loading'>
          <Spinner className='size-6' aria-label={t('Loading')} />
        </span>
      )}
    </>
  )
}

export function FeaturedCover(props: {
  item: SharedCoverItem
  active: boolean
  visible: boolean
  capability?: PublicCapability
}) {
  const src = props.item.cover_url?.trim() || ''
  const [broken, setBroken] = useState(false)
  const coverType = props.item.cover_type || props.capability?.cover_type

  if (!src || broken) return <FeaturedPlaceholder item={props.item} />
  if (isVideoMediaUrl(src, coverType)) {
    return (
      <FeaturedVideoCover
        item={props.item}
        src={src}
        active={props.active}
        visible={props.visible}
      />
    )
  }
  return (
    <img src={src} alt='' draggable={false} onError={() => setBroken(true)} />
  )
}
