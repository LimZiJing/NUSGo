export interface ArrivalPollSchedule {
  /** Delay until the next poll, measured from the moment the snapshot reached the client. */
  readonly delayMs: number
  /** The snapshot's backend window had already elapsed when it arrived, so retry briefly. */
  readonly catchUp: boolean
}
