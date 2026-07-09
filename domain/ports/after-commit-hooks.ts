export interface AfterCommitHooks {
  run(fn: () => Promise<void>): Promise<void>;
}
