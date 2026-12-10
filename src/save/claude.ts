/** Die Teile der Artefakt-Laufzeit (`window.claude`), die das Spiel nutzt. */
export interface DocSnap {
  exists: boolean;
  data(): Record<string, unknown> | undefined;
  metadata?: { fromCache?: boolean };
}

export interface DocRef {
  get(): Promise<DocSnap>;
  set(v: Record<string, unknown>): Promise<unknown>;
  delete(): Promise<unknown>;
}

export interface DbNamespace {
  doc(path: string): DocRef;
}

export interface UserNamespace {
  id(): Promise<string | null>;
}

export interface ClaudeApi {
  use(name: string): Promise<unknown>;
}
