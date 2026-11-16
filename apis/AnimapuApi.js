import { v4 as uuidv4 } from 'uuid'

class AnimapuApi {
  constructor() {
    this.GoHomeServerHost = "https://home-server-api.cabocil.com"
    this.AnimapuApiHost = process.env.NEXT_PUBLIC_ANIMAPU_API_HOST || "https://animapu-api.tempdev-1.site"
  }

  async GetLatestManga(params) {
    var uri = `${this.AnimapuApiHost}/mangas/${params.manga_source}/latest?page=${params.page}`
    const response = await fetch(uri, {
      method: 'GET',
      headers: this.GenHeaders(),
    })
    return response
  }

  async GetMangaDetail(params) {
    var uri = `${this.AnimapuApiHost}/mangas/${params.manga_source}/detail/${params.manga_id}`
    const response = await fetch(uri, {
      method: 'GET',
      headers: this.GenHeaders(),
    })
    return response
  }

  async GetKidsMangas() {
    const response = await fetch(`${this.AnimapuApiHost}/mangas/kids`, {
      method: 'GET',
      headers: this.GenHeaders(),
    })
    return response
  }

  async GetKidsAnimes() {
    return fetch(`${this.AnimapuApiHost}/animes/kids`, {
      method: 'GET',
      headers: this.GenHeaders(),
    })
  }

  async PutAnimeTags(params) {
    return fetch(`${this.AnimapuApiHost}/admin/animes/${encodeURIComponent(params.source)}/${encodeURIComponent(params.source_id)}/tags`, {
      method: 'PUT',
      headers: this.GenHeaders(),
      body: JSON.stringify({ mode: params.mode, tags: params.tags }),
    })
  }

  async PutMangaTags(params) {
    const uri = `${this.AnimapuApiHost}/admin/mangas/${encodeURIComponent(params.source)}/${encodeURIComponent(params.source_id)}/tags`
    const response = await fetch(uri, {
      method: 'PUT',
      headers: this.GenHeaders(),
      body: JSON.stringify({ mode: params.mode, tags: params.tags }),
    })
    return response
  }

  async GetAdminStatus() {
    const response = await fetch(`${this.AnimapuApiHost}/admin/status`, {
      method: 'GET',
      headers: this.GenHeaders(),
    })
    return response
  }

  async GetReadManga(params) {
    var uri = `${this.AnimapuApiHost}/mangas/${params.manga_source}/read/${params.manga_id}/${params.chapter_id}`
    const response = await fetch(uri, {
      method: 'GET',
      headers: this.GenHeaders(),
    })
    return response
  }

  async DownloadMangaChapterPdf(params) {
    var uri = `${this.AnimapuApiHost}/mangas/${params.manga_source}/read/${params.manga_id}/${params.chapter_id}/download_pdf`
    const response = await fetch(uri, {
      method: 'GET',
      headers: this.GenHeaders(),
    })
    return response
  }

  DownloadMangaChapterPdfUri(params) {
    return `${this.AnimapuApiHost}/mangas/${params.manga_source}/read/${params.manga_id}/${params.chapter_id}/manga_chapter.pdf`
  }

  async SearchManga(params) {
    var uri = `${this.AnimapuApiHost}/mangas/${params.manga_source}/search?title=${params.title}`
    const response = await fetch(uri, {
      method: 'GET',
      headers: this.GenHeaders(),
    })
    return response
  }

  async GetSourceList(params) {
    var uri = `${this.AnimapuApiHost}/mangas/sources`
    const response = await fetch(uri, {
      method: 'GET',
      headers: this.GenHeaders(),
    })
    return response
  }

  async GetAnimeSourceList(params) {
    var uri = `${this.AnimapuApiHost}/animes/sources`
    const response = await fetch(uri, {
      method: 'GET',
      headers: this.GenHeaders(),
    })
    return response
  }

  async GetLogs(params) {
    var uri = `${this.AnimapuApiHost}/logs`
    const response = await fetch(uri, {
      method: 'GET',
      headers: this.GenHeaders(),
    })
    return response
  }

  async FlushCache() {
    const response = await fetch(`${this.AnimapuApiHost}/admin/cache/flush`, {
      method: 'POST',
      headers: this.GenHeaders(),
    })
    return response
  }

  async GetPopularMangas(params) {
    var uri = `${this.AnimapuApiHost}/mangas/popular`
    const response = await fetch(uri, {
      method: 'GET',
      headers: this.GenHeaders(),
    })
    return response
  }

  async PostUpvoteManga(params) {
    var uri = `${this.AnimapuApiHost}/mangas/upvote`
    const response = await fetch(uri, {
      method: 'POST',
      headers: this.GenHeaders(),
      body: JSON.stringify(params)
    })
    return response
  }

  async PostAddMangaToLibrary(params) {
    var uri = `${this.AnimapuApiHost}/users/mangas/libraries/${params.source}/${params.source_id}/add`
    const response = await fetch(uri, {
      method: 'POST',
      headers: this.GenHeaders(),
      body: JSON.stringify(params)
    })
    return response
  }

  async PostRemoveMangaFromLibrary(params) {
    var uri = `${this.AnimapuApiHost}/users/mangas/libraries/${params.source}/${params.source_id}/remove`
    const response = await fetch(uri, {
      method: 'POST',
      headers: this.GenHeaders(),
      body: JSON.stringify(params)
    })
    return response
  }

  async GetUserMangaLibraries(params) {
    var uri = `${this.AnimapuApiHost}/users/mangas/libraries?sort=${params.sort}`
    const response = await fetch(uri, {
      method: 'GET',
      headers: this.GenHeaders(),
    })
    return response
  }

  async PostUserHistories(params) {
    try {
      var uri = `${this.AnimapuApiHost}/users/mangas/histories`
      const response = await fetch(uri, {
        method: 'POST',
        headers: this.GenHeaders(),
        body: JSON.stringify(params)
      })
      return response
    } catch (e) {
      console.error(e)
      return {}
    }
  }

  async GetUserReadHistories() {
    var uri = `${this.AnimapuApiHost}/users/mangas/histories`
    const response = await fetch(uri, {
      method: 'GET',
      headers: this.GenHeaders(),
    })
    return response
  }

  async GetUserReadHistoriesV2(limit, page) {
    var uri = `${this.AnimapuApiHost}/users/mangas/histories_v2?limit=${limit}&page=${page}`
    const response = await fetch(uri, {
      method: 'GET',
      headers: this.GenHeaders(),
    })
    return response
  }

  async GetHistories(limit, page) {
    var uri = `${this.AnimapuApiHost}/users/histories?limit=${limit}&page=${page}`
    const response = await fetch(uri, {
      method: 'GET',
      headers: this.GenHeaders(),
    })
    return response
  }

  async GetUsersActivities(limit) {
    var uri = `${this.AnimapuApiHost}/users/activities?limit=${limit}`
    const response = await fetch(uri, {
      method: 'GET',
      headers: this.GenHeaders(),
    })
    return response
  }

  async GetAnimesBySeason(params) {
    var uri = `${this.AnimapuApiHost}/animes/${params.anime_source}/season/${params.year}/${params.season}`
    const response = await fetch(uri, {
      method: 'GET',
      headers: this.GenHeaders(),
    })
    return response
  }

  async GetAnimeCapabilities(params) {
    return fetch(`${this.AnimapuApiHost}/animes/${params.anime_source}/capabilities`, {
      method: 'GET',
      headers: this.GenHeaders(),
      signal: params.signal,
    })
  }

  async GetLatestAnime(params) {
    const query = new URLSearchParams({ page: params.page })
    if (params.special_filter) query.set("special_filter", params.special_filter)
    const uri = `${this.AnimapuApiHost}/animes/${params.anime_source}/latest?${query}`
    const response = await fetch(uri, {
      method: 'GET',
      headers: this.GenHeaders(),
      signal: params.signal,
    })
    return response
  }

  async GetAnimeHistory(params) {
    var uri = `${this.AnimapuApiHost}/users/animes/histories`
    const response = await fetch(uri, {
      method: 'GET',
      headers: this.GenHeaders(),
    })
    return response
  }

  async GetAnimeDetail(params) {
    var uri = `${this.AnimapuApiHost}/animes/${params.anime_source}/detail/${params.anime_id}`
    const response = await fetch(uri, {
      method: 'GET',
      signal: params.signal,
      headers: this.GenHeaders(),
    })
    return response
  }

  async GetAnimeWatch(params) {
    var uri = `${this.AnimapuApiHost}/animes/${params.anime_source}/watch/${params.anime_id}/${params.episode_id}?resolution=${params.resolution}&stream_idx=${params.stream_idx}`
    const response = await fetch(uri, {
      method: 'GET',
      signal: params.signal,
      headers: this.GenHeaders(),
    })
    return response
  }

  async SearchAnime(params) {
    var uri = `${this.AnimapuApiHost}/animes/${params.anime_source}/search?title=${params.title}&search_all=${params.search_all}`
    const response = await fetch(uri, {
      method: 'GET',
      headers: this.GenHeaders(),
    })
    return response
  }

  async GetAnimeRandom(params) {
    var uri = `${this.AnimapuApiHost}/animes/${params.anime_source}/random`
    const response = await fetch(uri, {
      method: 'GET',
      headers: this.GenHeaders(),
    })
    return response
  }

  GenHeaders() {
    var user = this.GetUserLogin()

    return {
      'Content-Type': 'application/json',
      'Animapu-User-Uid': user.uid,
      'Animapu-User-Email': user.email,
      'X-Visitor-Id': this.GetVisitorID(),
      'X-From-Path': this.GetFromPath(),
    }
  }

  GetActiveMangaSource() {
    if (typeof window !== "undefined") {
      if (localStorage.getItem("ANIMAPU_LITE:ACTIVE_MANGA_SOURCE")) {
        return localStorage.getItem("ANIMAPU_LITE:ACTIVE_MANGA_SOURCE")
      }
    }
    return "komikindo"
  }

  GetActiveAnimeSource() {
    if (typeof window !== "undefined") {
      if (localStorage.getItem("ANIMAPU_LITE:ACTIVE_ANIME_SOURCE")) {
        const source = localStorage.getItem("ANIMAPU_LITE:ACTIVE_ANIME_SOURCE")
        if (source === "hianime") {
          localStorage.setItem("ANIMAPU_LITE:ACTIVE_ANIME_SOURCE", "zanix")
          return "zanix"
        }
        return source
      }
    }
    return "otakudesu"
  }

  GetVisitorID() {
    if (typeof window !== "undefined" && localStorage.getItem("ANIMAPU_LITE:VISITOR_ID")) {
      return localStorage.getItem("ANIMAPU_LITE:VISITOR_ID")
    }

    if (typeof window !== "undefined" && !localStorage.getItem("ANIMAPU_LITE:VISITOR_ID")) {
      var visitorID = `VISITOR_ID:${uuidv4()}`
      localStorage.setItem("ANIMAPU_LITE:VISITOR_ID", visitorID)
      return visitorID
    }

    return ""
  }

  GetUserLogin() {
    if (typeof window !== "undefined" && localStorage) {
      return {
        "logged_in": localStorage.getItem("ANIMAPU_LITE:USER:LOGGED_IN") || "",
        "uid": localStorage.getItem("ANIMAPU_LITE:USER:UNIQUE_SHA") || "",
        "email": localStorage.getItem("ANIMAPU_LITE:USER:EMAIL") || "",
      }
    }

    return {
      "logged_in": "",
      "uid": "",
      "email": "",
    }
  }

  GetFromPath() {
    if (typeof window !== "undefined" && localStorage.getItem("ANIMAPU_LITE:VISITOR_ID")) {
      return window.location.href
    }
    return ""
  }
}

const animapuApi = new AnimapuApi()

export default animapuApi
