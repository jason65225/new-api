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

import { Dialog } from '@/components/dialog'
import { Spinner } from '@/components/ui/spinner'
import type { PublicCapability } from '@/features/capabilities/types'

import { categoryLabelKey } from '../lib/catalog'
import { isVideoMediaUrl } from '../lib/sanitize'
import { CategoryGlyph } from './category-glyph'

type CapabilityCoverProps = {
  capability: PublicCapability
  title: string
  hovered?: boolean
}

function useMediaQuery(query: string) {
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

function seekToFirstFrame(video: HTMLVideoElement) {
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

function FallbackCover(props: { category: string }) {
  const { t } = useTranslation()
  return (
    <div
      className='nocto-cap-cover nocto-cap-cover-fallback'
      aria-hidden='true'
    >
      <CategoryGlyph category={props.category} />
      <span className='nocto-cap-cover-pill'>
        {t(categoryLabelKey(props.category))}
      </span>
    </div>
  )
}

function VideoCover(props: {
  mediaUrl: string
  category: string
  fallbackCategory: string
  title: string
  hovered: boolean
}) {
  const { t } = useTranslation()
  const videoRef = useRef<HTMLVideoElement>(null)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [ready, setReady] = useState(false)
  const [broken, setBroken] = useState(false)
  const canHover = useMediaQuery('(hover: hover) and (pointer: fine)')
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    video.muted = true
    if (video.error) {
      setBroken(true)
    } else if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
      setReady(true)
    }
  }, [])

  const shouldPlay =
    ready &&
    !broken &&
    props.hovered &&
    canHover &&
    !reducedMotion &&
    !previewOpen

  useEffect(() => {
    const video = videoRef.current
    if (!video || !shouldPlay) return
    video.muted = true
    const playing = video.play()
    if (playing) {
      playing.catch(() => {
        // Autoplay may be interrupted when the pointer leaves; the poster frame remains.
      })
    }
    return () => {
      video.pause()
      seekToFirstFrame(video)
    }
  }, [shouldPlay])

  if (broken) return <FallbackCover category={props.fallbackCategory} />

  return (
    <>
      <div className='nocto-cap-cover nocto-cap-cover-video'>
        <video
          ref={videoRef}
          src={props.mediaUrl}
          muted
          loop
          playsInline
          preload='auto'
          aria-hidden='true'
          onLoadedMetadata={(event) => seekToFirstFrame(event.currentTarget)}
          onLoadedData={() => setReady(true)}
          onError={() => setBroken(true)}
        />
        {!ready && (
          <span className='nocto-cap-cover-loading'>
            <Spinner className='size-6' aria-label={t('Loading')} />
          </span>
        )}
        <span className='nocto-cap-cover-pill'>
          {t(categoryLabelKey(props.category))}
        </span>
        <button
          type='button'
          className='nocto-cap-play'
          onClick={(event) => {
            event.preventDefault()
            event.stopPropagation()
            setPreviewOpen(true)
          }}
          aria-label={t('Preview demo')}
          aria-haspopup='dialog'
        >
          {t('Play')}
        </button>
      </div>
      <Dialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        title={props.title}
        contentClassName='bg-[#0B0D0F] text-white sm:max-w-3xl'
      >
        <video
          src={props.mediaUrl}
          controls
          autoPlay
          playsInline
          className='w-full rounded-xl bg-black'
        />
      </Dialog>
    </>
  )
}

export function CapabilityCover(props: CapabilityCoverProps) {
  const { t } = useTranslation()
  const mediaUrl = props.capability.cover_url || props.capability.icon_url
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null)
  const video = Boolean(
    mediaUrl && isVideoMediaUrl(mediaUrl, props.capability.cover_type)
  )

  if (!mediaUrl || brokenUrl === mediaUrl) {
    return <FallbackCover category={props.capability.category || 'other'} />
  }

  if (video) {
    return (
      <VideoCover
        key={mediaUrl}
        mediaUrl={mediaUrl}
        category={props.capability.category || 'video'}
        fallbackCategory={props.capability.category || 'other'}
        title={props.title}
        hovered={Boolean(props.hovered)}
      />
    )
  }

  return (
    <div className='nocto-cap-cover'>
      <img
        src={mediaUrl}
        alt={props.title}
        onError={() => setBrokenUrl(mediaUrl)}
      />
      <span className='nocto-cap-cover-pill'>
        {t(categoryLabelKey(props.capability.category || 'image'))}
      </span>
    </div>
  )
}
