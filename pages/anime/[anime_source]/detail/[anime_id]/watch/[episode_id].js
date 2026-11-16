'use client'

import { useRef, useState, useEffect } from 'react'
import { useSearchParams } from 'next/navigation'
import { useParams } from 'next/navigation'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import {Img} from 'react-image'
import ReactPlayer from 'react-player'
import AnimeHlsPlayer from '@/components/AnimeHlsPlayer'
// const ReactPlayerCsr = dynamic(() => import('../ReactPlayerCsr'), { ssr: false })
// import screenfull from 'screenfull'

import animapuApi from '@/apis/AnimapuApi'
// import AnimeCardRelationV3 from '../AnimeCardRelationV3'
import { Button } from '@/components/ui/button'
import { Drawer, DrawerClose, DrawerContent, DrawerFooter, DrawerHeader, DrawerTitle } from '@/components/ui/drawer'
import { ArrowLeft, ListVideo, LoaderCircle, Maximize, Minimize, Pause, Play, RotateCcw, RotateCw, Settings, SkipBack, SkipForward } from 'lucide-react'
import { Slider } from '@/components/ui/slider'
import { toast } from 'react-toastify'
import { useRouter } from 'next/router'

function WatchAnime() {
  let router = useRouter()
  const params = useParams()
  const searchParams = useSearchParams()
  const resolution = searchParams.get("resolution") || ""
  const streamIdx = searchParams.get("stream_idx") || ""

  var rPlayerRef = useRef(null)
  const nativeVideoRef = useRef(null)
  const controlsTimerRef = useRef(null)
  const lastTouchRef = useRef(0)
  const hlsErrorCleanupRef = useRef(null)

  const [anime, setAnime] = useState({})
  const [episodes, setEpisodes] = useState([])
  const [episode, setEpisode] = useState({})
  const [episodeStream, setEpisodeStream] = useState({
    raw_stream_url: "", stream_options: [],
  })

  const [nextLink, setNextLink] = useState('#')
  const [previousLink, setPreviousLink] = useState('#')

  const [streamState, setStreamState] = useState("")
  const [showPlayer, setShowPlayer] = useState(false)
  const [loadingStream, setLoadingStream] = useState(false)
  const [showServersModal, setShowServersModal] = useState(false)
  const [showEpisodesModal, setShowEpisodesModal] = useState(false)
  const [controlsVisible, setControlsVisible] = useState(true)
  const [playing, setPlaying] = useState(true)
  const [playedSeconds, setPlayedSeconds] = useState(0)
  const [duration, setDuration] = useState(0)
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false)
  useEffect(() => () => hlsErrorCleanupRef.current?.(), [episodeStream.raw_stream_url, episodeStream.stream_type])

  const hasServerOptions = episodeStream.stream_options?.length > 0 || Object.keys(episodeStream.iframe_urls || {}).length > 0

  useEffect(() => {
    const onFullscreenChange = () => setIsNativeFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange)
  }, [])

  useEffect(() => () => clearTimeout(controlsTimerRef.current), [])

  useEffect(() => {
    clearTimeout(controlsTimerRef.current)
    controlsTimerRef.current = setTimeout(() => setControlsVisible(false), 1500)
    return () => clearTimeout(controlsTimerRef.current)
  }, [])

  const videoPlayerDivRef = useRef(null)

  useEffect(() => {
    if (window) { window.scrollTo(0, 0) }

    if (!params) { return }

    // if (animapuApi.GetUserLogin().logged_in === "") {
    //   toast.error("Please login first to start watching")
    //   router.push("/login")
    //   return
    // }

    let cancelled = false
    const controller = new AbortController()
    setShowPlayer(false)
    setLoadingStream(true)
    setStreamState("")
    async function loadWatch() {
      const detailLoaded = await GetAnimeDetail(params.anime_id, controller.signal)
      if (!cancelled && !detailLoaded) { setLoadingStream(false); setStreamState("error") }
      if (!cancelled && detailLoaded) {
        await GetEpisodeStream(controller.signal)
        if (!cancelled) { setShowPlayer(true) }
      }
    }
    loadWatch()

    return () => { cancelled = true; controller.abort() }

  }, [params?.anime_source, params?.anime_id, params?.episode_id, resolution, streamIdx])

  async function GetAnimeDetail(id, signal) {
    if (anime.id === id) {
      setEpisode(anime.episodes?.find((ep) => `${ep.id}` === `${params.episode_id}`) || {})
      return true
    }

    try {
      const response = await animapuApi.GetAnimeDetail({
        anime_source: params.anime_source,
        anime_id: id,
        signal,
      })
      const body = await response.json()
      if (signal?.aborted) return false
      if (response.status !== 200) {
        console.log("error", body)
        return false
      }

      var tmpAnime = body.data

      setAnime(tmpAnime)
      setEpisodes(tmpAnime.episodes)

      tmpAnime.episodes && tmpAnime.episodes.length > 0 && tmpAnime.episodes.map((ep) => {
        if (`${ep.id}` === `${params.episode_id}`) {
          setEpisode(ep)

        }
      })

      tmpAnime.episodes.forEach((oneEpisode, idx) => {
        if (params.episode_id === oneEpisode.id) {
          if (tmpAnime.episodes[idx-1]) {
            setPreviousLink(`/anime/${params.anime_source}/detail/${tmpAnime.id}/watch/${tmpAnime.episodes[idx-1].id}`)
          } else { setPreviousLink(`#`) }
          if (tmpAnime.episodes[idx+1]) {
            setNextLink(`/anime/${params.anime_source}/detail/${tmpAnime.id}/watch/${tmpAnime.episodes[idx+1].id}`)
          } else { setNextLink(`#`) }
        }
      })

      return true

    } catch (e) {
      if (signal?.aborted) return false
      setLoadingStream(false)
      setStreamState("error")
      alert(`GetAnimeDetail ${e.message}`)
      return false
    }
  }

  async function GetEpisodeStream(signal) {
    if (!params.episode_id || params.episode_id === "undefined") { return false }
    setLoadingStream(true)
    try {
      const response = await animapuApi.GetAnimeWatch({
        anime_source: params.anime_source,
        anime_id: params.anime_id,
        episode_id: params.episode_id,
        resolution,
        stream_idx: streamIdx,
        signal,
      })
      const body = await response.json()
      if (signal?.aborted) return false
      if (response.status !== 200) {
        setStreamState("error")
        setLoadingStream(false)
        console.log("error", body)
        return false
      }
      setEpisodeStream(body.data)
      if (body.data.stream_type === 'iframe') setLoadingStream(false)

      return true

    } catch (e) {
      if (signal?.aborted) return false
      setLoadingStream(false)
      setStreamState("error")
      alert(`GetEpisodeStream ${e.message}`)
      return false
    }
  }

  const onChangeBitrate = (event) => {
    try {
      const internalPlayer = rPlayerRef.current?.api || rPlayerRef.current?.getInternalPlayer?.('hls')
      if (internalPlayer) {
        // currentLevel expect to receive an index of the levels array
        internalPlayer.currentLevel = Number(event.target.value)
      }
    } catch (error) {
      console.error(error)
    }
  }

  const [hlsLevels, setHlsLevels] = useState([])
  const onReactPlayerReady = () => {
    try {
      const player = rPlayerRef.current?.api || rPlayerRef.current?.getInternalPlayer?.('hls')
      setHlsLevels(player?.levels || [])
    } catch (error) {
      console.error(error)
    } finally {
      setLoadingStream(false)
    }
  }

  const [watchLogs, setWatchLogs] = useState([])
  useEffect(() => {
    GetWatchLog()
  }, [episode])
  function GetWatchLog() {
    if (!localStorage) { return }

    if (!anime || anime.id === "") { return }

    var keyHistoryList = "ANIMEHUB-LITE:HISTORY_LIST:V2"

    if (!localStorage.getItem(keyHistoryList)) { return }

    var tmpWatchLogs = JSON.parse(localStorage.getItem(keyHistoryList))

    var filteredWatchLogs = tmpWatchLogs.filter((oneWatchLog)=>{
      return oneWatchLog.log_anime_id == anime.id
    })

    setWatchLogs(filteredWatchLogs.slice(0, 3))
  }

  function changeServer(streamIdx, streamName, resolution) {
    window.location.replace(`${window.location.pathname}?resolution=${resolution}&stream_idx=${streamIdx}`)
  }

  function handleStreamError() {
    setLoadingStream(false)
    if (episodeStream.stream_type === 'hls' && episodeStream.iframe_url) {
      setEpisodeStream((stream) => ({ ...stream, stream_type: 'iframe' }))
    } else setStreamState('error')
  }

  const StreamPlayer = episodeStream.stream_type === 'hls' ? AnimeHlsPlayer : ReactPlayer
  const isCustomPlayable = ['hls', 'mp4', 'gdrive'].includes(episodeStream.stream_type)
  const formatTime = (seconds) => {
    if (!Number.isFinite(seconds)) return '0:00'
    const minutes = Math.floor(seconds / 60)
    return `${Math.floor(minutes / 60) ? `${Math.floor(minutes / 60)}:` : ''}${`${minutes % 60}`.padStart(Math.floor(minutes / 60) ? 2 : 1, '0')}:${`${Math.floor(seconds % 60)}`.padStart(2, '0')}`
  }
  const getCurrentTime = () => nativeVideoRef.current?.currentTime ?? rPlayerRef.current?.currentTime ?? rPlayerRef.current?.getCurrentTime?.() ?? 0
  const seekTo = (time) => {
    if (nativeVideoRef.current) nativeVideoRef.current.currentTime = time
    else if (rPlayerRef.current?.seekTo) rPlayerRef.current.seekTo(time)
    else if (rPlayerRef.current) rPlayerRef.current.currentTime = time
  }
  const seekBy = (seconds) => seekTo(Math.max(0, Math.min(duration || Infinity, getCurrentTime() + seconds)))
  const togglePlaying = () => {
    if (!isCustomPlayable) return
    if (nativeVideoRef.current) {
      if (nativeVideoRef.current.paused) nativeVideoRef.current.play()
      else nativeVideoRef.current.pause()
    }
    setPlaying((value) => !value)
  }
  const revealControls = () => {
    setControlsVisible(true)
    clearTimeout(controlsTimerRef.current)
    controlsTimerRef.current = setTimeout(() => setControlsVisible(false), 1500)
  }
  const toggleNativeFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen()
      } else {
        await videoPlayerDivRef.current?.requestFullscreen?.()
      }
    } catch (_) {}
  }
  useEffect(() => {
    const onKeyDown = (event) => {
      if (!isCustomPlayable || showEpisodesModal || showServersModal || ['INPUT', 'SELECT', 'TEXTAREA'].includes(event.target.tagName)) return
      if (event.key === 'ArrowLeft') { event.preventDefault(); seekBy(-10) }
      if (event.key === 'ArrowRight') { event.preventDefault(); seekBy(10) }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isCustomPlayable, duration, showEpisodesModal, showServersModal])

  return (
    <main className="min-h-screen">
      {!params || params.episode_id === "undefined" ? <div>
        <div className='w-full rounded-lg bg-red-500 p-2 mb-4 flex max-w-[1700px] mx-auto'>
          Please select the episode on the right
        </div>
      </div> : null}

      {streamState === "error" ? <div>
        <div className='w-full rounded-lg bg-red-500 p-2 mb-4 flex max-w-[1700px] mx-auto'>
          Sorry, stream is broken or not available at the moment
        </div>
      </div> : null}

      <Drawer open={showServersModal} onOpenChange={setShowServersModal}>
        <DrawerContent>
          <div className='max-h-[80dvh] overflow-auto mx-auto w-full max-w-md'>
            <DrawerHeader className="text-left">
              <DrawerTitle>Select Servers</DrawerTitle>
            </DrawerHeader>
            <div className='flex flex-col gap-2 p-4'>
              {episodeStream.stream_type === 'hls' && hlsLevels.length > 0 && <label className="flex items-center justify-between gap-3 rounded-md border p-3 text-sm">
                Quality
                <select defaultValue="-1" onChange={onChangeBitrate} className="bg-transparent text-white">
                  <option value="-1" className="bg-zinc-900">Auto</option>
                  {hlsLevels.map((level, id) => <option key={id} value={id} className="bg-zinc-900">{level.name || `${level.height}p`}</option>)}
                </select>
              </label>}
              {episodeStream?.stream_options && episodeStream?.stream_options.length > 0 && episodeStream?.stream_options.map((stream_opt) => (
                <Button
                  key={`${stream_opt.resolution}-${stream_opt.index}`}
                  onClick={()=>{changeServer(stream_opt.index, stream_opt.name, stream_opt.resolution)}}
                  size="sm"
                  variant={`${(episodeStream.resolution === stream_opt.resolution && episodeStream.stream_idx === stream_opt.index) || stream_opt.used ? "default" : "outline"}`}
                >
                  {stream_opt.resolution} {stream_opt.name}
                </Button>
              ))}
              {episodeStream?.iframe_urls && Object.keys(episodeStream?.iframe_urls).map((k) => (
                <Button
                  key={k}
                  onClick={() => { setLoadingStream(true); setEpisodeStream({...episodeStream, iframe_url: episodeStream?.iframe_urls[k]}) }}
                  size="sm"
                  variant={`${episodeStream.iframe_url === episodeStream?.iframe_urls[k] ? "default" : "outline"}`}
                >
                  {k}
                </Button>
              ))}
            </div>
            <DrawerFooter className="pt-2">
              <DrawerClose asChild>
                <Button variant="outline">Cancel</Button>
              </DrawerClose>
            </DrawerFooter>
          </div>
        </DrawerContent>
      </Drawer>

      <Drawer open={showEpisodesModal} onOpenChange={setShowEpisodesModal}>
        <DrawerContent className="mx-auto max-h-[76dvh] max-w-6xl bg-zinc-950 text-white">
          <DrawerHeader className="text-left"><DrawerTitle>Episodes</DrawerTitle></DrawerHeader>
          <div className="flex gap-3 overflow-x-auto px-4 pb-8">
            {episodes.map((oneEpisode, index) => (
              <Link
                key={`${oneEpisode.source}-${oneEpisode.anime_id}-${oneEpisode.id}-${index}`}
                className={`w-52 shrink-0 overflow-hidden rounded-md border ${params.episode_id === oneEpisode.id ? 'border-white' : 'border-transparent'} bg-zinc-900`}
                href={`/anime/${params.anime_source}/detail/${oneEpisode.anime_id}/watch/${oneEpisode.id}`}
                onClick={() => setShowEpisodesModal(false)}
              >
                <Img className="h-28 w-full object-cover" src={oneEpisode?.cover_urls?.[0] || oneEpisode?.cover_url || '/images/thumb_not_found_1.png'} alt="" />
                <span className="block truncate p-3 text-sm">{oneEpisode.use_title ? oneEpisode.title : `Episode ${oneEpisode.number}`}</span>
              </Link>
            ))}
          </div>
        </DrawerContent>
      </Drawer>

      <div className="min-h-screen">
        {/* Main content */}
        <div className='w-full mr-4 mb-4'>
          {/* VIDEO PLAYER */}
          <div ref={videoPlayerDivRef} id="video-content" className="fixed inset-0 z-40 bg-black">
            <div className="relative h-full w-full bg-black shadow-2xl shadow-gray-900" onMouseMove={revealControls} onTouchStart={() => { lastTouchRef.current = Date.now(); revealControls() }} onClick={() => { if (Date.now() - lastTouchRef.current > 500) togglePlaying() }}>
              <div className={`h-full w-full overflow-hidden bg-black ${episodeStream.stream_type === 'iframe' ? 'pt-14 pb-24 sm:pb-20' : ''}`}>
                {showPlayer ? <>
                  {(episodeStream.stream_type === "hls" || episodeStream.stream_type === "mp4") && episodeStream.raw_stream_url ? <div className="h-full w-full">
                    <StreamPlayer
                      key={episodeStream.raw_stream_url}
                      ref={rPlayerRef}
                      src={episodeStream.raw_stream_url}
                      playing={playing}
                      crossOrigin={episodeStream.stream_type === 'hls' ? 'anonymous' : undefined}
                      controls={false}
                      playsInline
                      width={"100%"}
                      height={"100%"}
                      onTimeUpdate={() => { setPlayedSeconds(getCurrentTime()); setLoadingStream(false) }}
                      onDurationChange={(event) => setDuration(event.currentTarget.duration || 0)}
                      onPlay={() => { setPlaying(true); setLoadingStream(false) }}
                      onPause={() => setPlaying(false)}
                      onEnded={() => nextLink !== '#' && router.push(nextLink)}
                      onCanPlay={() => setLoadingStream(false)}
                      onPlaying={() => setLoadingStream(false)}
                      onError={handleStreamError}
                      onLoadedMetadata={() => { if (episodeStream.stream_type === 'hls') onReactPlayerReady() }}
                      onReady={() => {
                        if (episodeStream.stream_type === "hls") {
                          const api = rPlayerRef.current?.api
                          if (api) {
                            hlsErrorCleanupRef.current?.()
                            const onHlsError = (_, data) => { if (data.fatal) handleStreamError() }
                            api.on('hlsError', onHlsError)
                            hlsErrorCleanupRef.current = () => api.off('hlsError', onHlsError)
                          }
                          onReactPlayerReady()
                        } else {
                          setLoadingStream(false)
                        }
                      }}
                    >
                      {(episodeStream.subtitles || []).map((track) => <track key={track.url} kind="subtitles" src={track.url} srcLang={track.language || undefined} label={track.label} default={track.default} />)}
                    </StreamPlayer>
                  </div> : null}
                  {episodeStream.stream_type === "gdrive" ? <div className="h-full w-full">
                    <video
                      ref={nativeVideoRef}
                      className='h-full w-full object-contain'
                      controls={false}
                      autoPlay
                      playsInline
                      preload='metadata'
                      onTimeUpdate={(event) => setPlayedSeconds(event.currentTarget.currentTime)}
                      onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
                      onPlay={() => { setPlaying(true); setLoadingStream(false) }}
                      onPause={() => setPlaying(false)}
                      onEnded={() => nextLink !== '#' && router.push(nextLink)}
                      onCanPlay={() => setLoadingStream(false)}
                      src={`/api/video/${encodeURIComponent(episodeStream.gdrive_conf?.gid || "")}?${new URLSearchParams({access_token: episodeStream.gdrive_conf?.access_token || ""})}`}
                    />
                  </div> : null}
                  {episodeStream.stream_type === "iframe" && episodeStream.iframe_url && <iframe
                    key={episodeStream.iframe_url}
                    title={`${anime.title || 'Anime'} - Episode ${episode.number || ''}`}
                    src={episodeStream.iframe_url}
                    className="h-full w-full border-0"
                    allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
                    allowFullScreen
                    sandbox={episodeStream.iframe_disable_sandbox === true ? undefined : "allow-scripts allow-same-origin allow-forms allow-presentation"}
                    onLoad={() => setLoadingStream(false)}
                    onError={() => { setLoadingStream(false); setStreamState('error') }}
                  />}
                </> : null}
              </div>
              {isCustomPlayable && <>
                <button type="button" className="absolute inset-y-[22%] left-0 z-10 w-[32%] rounded-r-full opacity-0" aria-label="Double click to rewind 10 seconds" onClick={(event) => { event.stopPropagation(); revealControls() }} onDoubleClick={(event) => { event.stopPropagation(); seekBy(-10); revealControls() }} />
                <button type="button" className="absolute inset-y-[22%] right-0 z-10 w-[32%] rounded-l-full opacity-0" aria-label="Double click to forward 10 seconds" onClick={(event) => { event.stopPropagation(); revealControls() }} onDoubleClick={(event) => { event.stopPropagation(); seekBy(10); revealControls() }} />
              </>}
              <div inert={isCustomPlayable && !controlsVisible} className={`pointer-events-none absolute inset-0 z-20 flex flex-col justify-between ${isCustomPlayable ? 'bg-gradient-to-b from-black/50 via-transparent to-black/65' : ''} p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-white transition-opacity duration-300 sm:p-4 sm:pb-[max(1rem,env(safe-area-inset-bottom))] ${controlsVisible || !isCustomPlayable ? 'opacity-100' : 'opacity-0'}`}>
                <div className="pointer-events-auto flex items-center justify-between gap-3">
                  <button className="rounded-full p-2 hover:bg-white/15" aria-label="Back to Anime home" onClick={(event) => { event.stopPropagation(); router.push('/home?tab=anime') }}><ArrowLeft /></button>
                  <div className="min-w-0 text-right"><p className="truncate font-medium">{anime.title}</p><p className="text-sm text-white/70">Episode {episode.number}</p></div>
                </div>
                <div className="pointer-events-auto space-y-3 sm:space-y-4">
                  {isCustomPlayable && <div className="flex items-center gap-3 text-xs tabular-nums"><span>{formatTime(playedSeconds)}</span><Slider value={[playedSeconds]} min={0} max={duration || 1} step={0.1} onValueChange={([time]) => { seekTo(time); setPlayedSeconds(time) }} /><span>{formatTime(duration)}</span></div>}
                  <div className="flex flex-col items-center gap-3 landscape:sm:flex-row landscape:sm:justify-between">
                    <div className="flex items-center gap-2">
                      {isCustomPlayable && <>
                        <button className="rounded-full p-3 hover:bg-white/15" aria-label="Back 10 seconds" onClick={(event) => { event.stopPropagation(); seekBy(-10) }}><RotateCcw className="size-5" /></button>
                        <button className="rounded-full bg-white p-4 text-black hover:bg-white/85" aria-label={playing ? 'Pause' : 'Play'} onClick={(event) => { event.stopPropagation(); togglePlaying() }}>{playing ? <Pause className="size-6" fill="currentColor" /> : <Play className="size-6" fill="currentColor" />}</button>
                        <button className="rounded-full p-3 hover:bg-white/15" aria-label="Forward 10 seconds" onClick={(event) => { event.stopPropagation(); seekBy(10) }}><RotateCw className="size-5" /></button>
                      </>}
                    </div>
                    <div className="flex w-full items-center justify-between gap-1 landscape:sm:w-auto landscape:sm:gap-2">
                      {hasServerOptions && <button className="flex items-center gap-1 rounded p-3 text-sm hover:bg-white/15" aria-label="Servers" onClick={(event) => { event.stopPropagation(); setShowServersModal(true) }}><Settings className="size-5" /><span className="hidden min-[400px]:inline">Servers</span></button>}
                      <button className="flex items-center gap-1 rounded p-3 text-sm hover:bg-white/15" aria-label="Episodes" onClick={(event) => { event.stopPropagation(); setShowEpisodesModal(true) }}><ListVideo className="size-5" /><span className="hidden min-[400px]:inline">Episodes</span></button>
                      <button disabled={previousLink === '#'} className="rounded p-3 hover:bg-white/15 disabled:opacity-40" aria-label="Previous episode" onClick={(event) => { event.stopPropagation(); previousLink !== '#' && router.push(previousLink) }}><SkipBack className="size-5" /></button>
                      <button disabled={nextLink === '#'} className="rounded p-3 hover:bg-white/15 disabled:opacity-40" aria-label="Next episode" onClick={(event) => { event.stopPropagation(); nextLink !== '#' && router.push(nextLink) }}><SkipForward className="size-5" /></button>
                      <button className="rounded p-3 hover:bg-white/15" aria-label={isNativeFullscreen ? 'Exit native fullscreen' : 'Enter native fullscreen'} onClick={(event) => { event.stopPropagation(); toggleNativeFullscreen() }}>{isNativeFullscreen ? <Minimize className="size-5" /> : <Maximize className="size-5" />}</button>
                    </div>
                  </div>
                </div>
              </div>
              {!streamState && (!showPlayer || loadingStream) && <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-black/80 text-sm text-white"><LoaderCircle className="h-8 w-8 animate-spin text-primary" /><span>Loading stream…</span></div>}
            </div>
          </div>

        </div>
      </div>
    </main>
  )
}

export default dynamic(() => Promise.resolve(WatchAnime), { ssr: false })
