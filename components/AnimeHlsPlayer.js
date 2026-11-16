import { createReactPlayer } from 'react-player/ReactPlayer'
import players from 'react-player/players'

// Zanix's signed playlist URLs have no .m3u8 suffix for ReactPlayer to detect.
const hls = players.find((player) => player.key === 'hls')
export default createReactPlayer([hls], hls)
