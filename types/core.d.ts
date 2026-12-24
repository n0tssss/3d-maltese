/// <reference types="@webgpu/types" />
import type { Object3D, Group, Vector3 } from 'three'
export type Kind = 'gold' | 'white'
export type Expression =
  | 'smile'
  | 'happy'
  | 'laugh'
  | 'sparkle'
  | 'wink'
  | 'shy'
  | 'puzzled'
  | 'surprise'
  | 'sad'
  | 'cry'
  | 'angry'
  | 'snooze'
  | 'watery'
  | 'protest'
  | 'worried'
  | 'fond'
  | 'stunned'
  | 'pout'
  | 'tongue'
  | 'nervous'
  | 'smug'
  | 'skeptical'
  | 'longing'
  | 'tearsOfJoy'
  | 'grumpy'
  | 'dizzy'
  | 'guilty'
  | 'shocked'
  | 'sleepy'
  | 'brave'
  | 'kiss'
  | 'giggle'
  | 'squeeze'
export type Move =
  | 'idle'
  | 'wave'
  | 'hop'
  | 'sit'
  | 'walk'
  | 'bow'
  | 'shake'
  | 'stretch'
  | 'turn'
  | 'sleep'
  | 'chinPaws'
  | 'complain'
  | 'slide'
  | 'jumpTurn'
  | 'rocker'
  | 'curious'
  | 'sniff'
  | 'yawn'
  | 'scratch'
  | 'groom'
  | 'sneeze'
  | 'shiver'
  | 'wag'
  | 'ears'
  | 'shakeOff'
  | 'nap'
  | 'doze'
  | 'dream'
  | 'run'
  | 'tiptoe'
  | 'backUp'
  | 'sideStep'
  | 'stomp'
  | 'leap'
  | 'bounce'
  | 'chaseTail'
  | 'tumble'
  | 'bellyUp'
  | 'salute'
  | 'thanks'
  | 'clap'
  | 'heart'
  | 'cheer'
  | 'pointLeft'
  | 'pointRight'
  | 'pointUp'
  | 'dance'
  | 'groove'
  | 'sing'
  | 'tap'
  | 'listen'
  | 'bye'
  | 'hide'
  | 'peek'
  | 'wipe'
  | 'flinch'
  | 'blowKiss'
  | 'giggles'
  | 'beg'
  | 'sulk'
  | 'poutArms'
  | 'surpriseSit'
  | 'proud'
  | 'please'
  | 'think'
  | 'nodOff'
  | 'welcome'
  | 'present'
export type Channel =
  | 'headTilt'
  | 'nod'
  | 'look'
  | 'leftArm'
  | 'rightArm'
  | 'spread'
  | 'leftEar'
  | 'rightEar'
  | 'tail'
  | 'yaw'
  | 'roll'
  | 'pitch'
  | 'stride'
  | 'sit'
  | 'jump'
  | 'x'
  | 'z'
  | 'open'
  | 'round'
  | 'blush'
export type Frame = Partial<Record<Channel, number>> & {
  expression?: Expression
  ease?: 'smooth' | 'linear' | 'hold'
  event?: string
  sound?: string
}
export type Motion = {
  version?: 1
  name: string
  duration: number
  loop?: boolean
  base?: Move
  keyframes: (Frame & { time: number })[]
}
export type Size = [number, number, number]
export interface Shape {
  name: string
  head: Size
  body: Size
  earSize: Size
  earOrigin: Size
  headY: number
  arms: number
  feet: number
  eyeGap: number
  eyeSize: number
  faceY: number
  mouthScale: number
  fur: number
  coat: string
  ink: number
  pad: number
}
export type Outfit = 'none' | 'sailor' | 'berry' | 'garden'
export type Accessory = 'none' | 'beret' | 'bow' | 'daisy' | 'sprout'
export interface Wardrobe {
  outfit: Outfit
  accessory: Accessory
}
export const outfits: Record<Outfit, string>
export const accessories: Record<Accessory, string>
export interface Options extends Partial<Shape>, Partial<Wardrobe> {
  x?: number
  z?: number
  yaw?: number
  density?: number
  personality?: { energy?: number; social?: number; favourites?: Move[] }
}
export interface Pose {
  action: boolean
  hand: [number, number]
  roll: number
  pitch: number
  yaw: number
  turn: number
  tilt: number
  nod: number
  offset: Vector3
  stretch: number
  eyes: string
  mouth: string
  blush: number
  stride?: number
  sit?: number
  open?: number
  round?: number
  spread?: number
  ear?: number
  tail?: number
}
export type Callback = (pose: Pose, seconds: number, actor: Actor) => void
export type ActorEvent = {
  type: string
  actor: Actor
  other?: Actor
  part?: string
  otherPart?: string
  name?: string
  time?: number
  depth?: number
  status?: string
  rms?: number
  open?: number
}
export type Joint =
  | 'root'
  | 'body'
  | 'head'
  | 'neck'
  | 'tail'
  | 'leftEar'
  | 'rightEar'
  | 'leftArm'
  | 'rightArm'
  | 'leftPalm'
  | 'rightPalm'
  | 'leftForearm'
  | 'rightForearm'
  | 'leftShoulder'
  | 'rightShoulder'
  | 'leftThigh'
  | 'rightThigh'
  | 'leftLeg'
  | 'rightLeg'
export interface Actor {
  readonly kind: Kind
  readonly wardrobe: Readonly<Wardrobe>
  wear(change: Partial<Wardrobe>): this
  root: Group
  joints: Record<Joint, Group>
  home: Vector3
  config: Shape & Options
  colliders: {
    balls: { part: string; node: Object3D; center: Vector3; radius: number; solid: boolean }[]
    update(): void
  }
  readonly clip: string
  readonly emotion: Expression
  setExpression(key: Expression): this
  play(key: Move | string | Callback, options?: { speed?: number }): this
  on(name: string, fn: (detail: ActorEvent) => void): () => void
  setMouth(open: number | null, round?: number): this
  loadMotion(data: string | Motion): Promise<string>
  preview(data: Motion | null, seconds?: number, audible?: boolean): this
  layer(frame: Frame | null): this
  poseAt(emotion: Expression, key: Move, seconds: number): Pose
  update(
    dt: number,
    params?: {
      pose?: Pose
      other?: Actor
      time?: number
      pointer?: { x: number; y: number; time: number } | null
    },
  ): Pose
  dispose(): void
}
export const characters: Record<Kind, Shape>
export const expressions: Record<Expression, { label: string; eyes: string; mouth: string }>
export const movements: Record<Move, [string, number]>
export const controls: Record<Channel, [string, number, number]>
export function neutral(): Pose
export function perform(pose: Pose, id: Move, t: number, side?: number): Pose
export function validateMotion(input: unknown): Motion
export function sampleMotion(input: Motion, t: number): Frame
export function applyFrame(pose: Pose, frame: Frame): Pose
export function createActor(kind: Kind, options?: Options): Actor
export function contactSolver(): (
  actors: Actor[],
  params?: { soft?: boolean | ((a: Actor, b: Actor) => boolean) },
) => number
