import type { Scene, PerspectiveCamera, Object3D } from 'three'
import type { Kind, Options, Motion, Move, Expression, Actor, Joint, Pose } from './core.js'
export * from './core.js'
export type Bark = 'woof' | 'hello' | 'ask' | 'excited' | 'cuddle' | 'whim' | 'protest' | 'hushed' | 'howl'
export const barks: Record<Bark, { label: string; text: string; notes: [number, number, number, string?][] }>
export const effectLabels: Record<string, string>
export const effects: Record<string, (number | string)[][]>
export function synthesize(id: string, white?: boolean, variant?: number): Float32Array
export const sampleRate: number
export type Pair =
  | 'highFive'
  | 'hug'
  | 'nuzzle'
  | 'nose'
  | 'handInHand'
  | 'comfort'
  | 'lean'
  | 'patHead'
  | 'squeezeBy'
  | 'bump'
  | 'chase'
  | 'hideBehind'
  | 'boo'
  | 'sneezeTogether'
  | 'mirror'
  | 'relay'
  | 'duet'
  | 'together'
  | 'celebrate'
  | 'greet'
  | 'secret'
  | 'request'
  | 'race'
  | 'apology'
export const pairs: Record<Pair, [string, number]>
export type Status = 'interrupted' | 'finished' | 'holding'
export interface Ensemble {
  pair(id: Pair, a?: Actor, b?: Actor): Promise<Status>
  current?: Pair
  auto: boolean
  stop(): void
  touch(): void
  update(dt: number, time: number, override?: Pose[]): Pose[]
}
export function ensemble(pets: Actor[], options?: { physics?: boolean; autonomous?: boolean }): Ensemble
export function listen(actor: Actor, stream?: MediaStream): Promise<{ step(dt: number): void; stop(): void }>
export type Pet = Actor &
  Record<Pair, (other: Actor) => Promise<Status>> & {
    expression(key: Expression): Pet
    act(id: Move | string, options?: { speed?: number }): Promise<Status>
    interact(key: Pair, other: Actor): Promise<Status>
    lookAt(other: Actor): Pet
    walkTo(
      other: Actor | { x: number; z: number },
      options?: { speed?: number; gap?: number },
    ): Promise<Status>
    say(text: string): Promise<Status>
    bark(id?: Bark): Promise<Status>
    mount(joint: Joint, node: Object3D): () => void
  }
export interface World {
  muted: boolean
  unlockAudio(): AudioContext | undefined
  setAudioLevels(voice: number, effects: number): void
  stopAudio(): void
  captureAudio(): { stream: MediaStream; dispose(): void } | null
  scene: Scene
  camera: PerspectiveCamera
  canvas: HTMLCanvasElement
  pets: Pet[]
  cast: Ensemble
  add(kind: Kind, options?: Options): Pet
  remove(pet: Pet): void
  step(dt: number): void
  view(angle?: number, zoom?: number, x?: number): void
  play(id: Pair, order?: Pet[]): Promise<Status>
  playTracks(input: { tracks: Partial<Record<Kind, Motion>> }): Promise<void>
  microphone(actor: Pet, stream?: MediaStream): Promise<void>
  stopMic(): void
  stop(): void
  debug: boolean
  autonomous: boolean
  resize(): void
  snapshot(): string
  frame(): void
  dispose(): void
}
export function createWorld(
  target: string | HTMLElement,
  options?: {
    interactive?: boolean
    transparent?: boolean
    physics?: boolean
    autonomous?: boolean
    manual?: boolean
    capture?: boolean
    background?: number | string
    density?: number
    pixelRatio?: number
    onCaption?: (text: string) => void
    beforeStep?: (dt: number, world: World) => void
  },
): World
export function definePet(tag?: string): void
declare global {
  interface HTMLElementTagNameMap {
    'maltese-pet': HTMLElement & { world: World | null }
  }
}
