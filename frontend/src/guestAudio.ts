// Call play() synchronously from the user's tap, not after an asynchronous setup.
export async function playGuestMusic(audio:Pick<HTMLAudioElement,'play'|'paused'>):Promise<boolean>{
 await audio.play()
 return !audio.paused
}
