import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { MathGateClient } from "../src/monsters/MathGateClient";

interface MockAudioInstance {
  src: string;
  currentTime: number;
  paused: boolean;
  playCalls: number;
  pauseCalls: number;
  onended: (() => void) | null;
  play: () => Promise<void>;
  pause: () => void;
}

function makeDeferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("MathGateClient TTS race-free cancellation", () => {
  const origFetch = globalThis.fetch;
  const origAudio = (globalThis as unknown as Record<string, unknown>).Audio;
  const origWindow = (globalThis as unknown as Record<string, unknown>).window;
  const origUtterance = (globalThis as unknown as Record<string, unknown>)
    .SpeechSynthesisUtterance;
  const origCreateObjectURL = URL.createObjectURL;
  const origRevokeObjectURL = URL.revokeObjectURL;

  let createdAudios: MockAudioInstance[] = [];
  let createdUrls: string[] = [];
  let revokedUrls: string[] = [];
  let speechCancelCalls = 0;
  let spokenUtterances: Array<{ text: string; rate: number }> = [];

  beforeEach(() => {
    createdAudios = [];
    createdUrls = [];
    revokedUrls = [];
    speechCancelCalls = 0;
    spokenUtterances = [];

    let urlSeq = 0;
    URL.createObjectURL = () => {
      const url = `blob:mock-tts-${++urlSeq}`;
      createdUrls.push(url);
      return url;
    };
    URL.revokeObjectURL = (url: string) => {
      revokedUrls.push(url);
    };

    class MockAudio implements MockAudioInstance {
      src: string;
      currentTime = 4.2;
      paused = false;
      playCalls = 0;
      pauseCalls = 0;
      onended: (() => void) | null = null;

      constructor(src: string) {
        this.src = src;
        createdAudios.push(this);
      }

      async play() {
        this.playCalls += 1;
        this.paused = false;
      }

      pause() {
        this.pauseCalls += 1;
        this.paused = true;
      }
    }

    class MockSpeechSynthesisUtterance {
      text: string;
      rate = 1;
      constructor(text: string) {
        this.text = text;
      }
    }

    (globalThis as unknown as Record<string, unknown>).Audio = MockAudio;
    (globalThis as unknown as Record<string, unknown>).SpeechSynthesisUtterance =
      MockSpeechSynthesisUtterance;
    (globalThis as unknown as Record<string, unknown>).window = {
      location: { port: "5173", hostname: "127.0.0.1" },
      speechSynthesis: {
        cancel: () => {
          speechCancelCalls += 1;
        },
        speak: (u: { text: string; rate: number }) => {
          spokenUtterances.push({ text: u.text, rate: u.rate });
        },
      },
    };
  });

  afterEach(() => {
    globalThis.fetch = origFetch;
    if (origAudio === undefined) {
      delete (globalThis as unknown as Record<string, unknown>).Audio;
    } else {
      (globalThis as unknown as Record<string, unknown>).Audio = origAudio;
    }
    if (origWindow === undefined) {
      delete (globalThis as unknown as Record<string, unknown>).window;
    } else {
      (globalThis as unknown as Record<string, unknown>).window = origWindow;
    }
    if (origUtterance === undefined) {
      delete (globalThis as unknown as Record<string, unknown>)
        .SpeechSynthesisUtterance;
    } else {
      (globalThis as unknown as Record<string, unknown>)
        .SpeechSynthesisUtterance = origUtterance;
    }
    URL.createObjectURL = origCreateObjectURL;
    URL.revokeObjectURL = origRevokeObjectURL;
  });

  test("stopSpeech() while Audio is playing pauses it, resets currentTime, revokes URL, and cancels speechSynthesis", async () => {
    globalThis.fetch = (async () =>
      ({
        ok: true,
        blob: async () => new Blob(["audio-bytes"]),
      }) as Response) as unknown as typeof fetch;

    const client = new MathGateClient();
    await client.speakText("What is two plus two?");

    expect(createdAudios).toHaveLength(1);
    const audio = createdAudios[0]!;
    expect(audio.playCalls).toBe(1);
    expect(audio.paused).toBe(false);
    expect(audio.onended).not.toBeNull();
    expect(revokedUrls).toHaveLength(0);

    const cancelCountBeforeStop = speechCancelCalls;
    client.stopSpeech();

    expect(audio.pauseCalls).toBe(1);
    expect(audio.paused).toBe(true);
    expect(audio.currentTime).toBe(0);
    expect(audio.onended).toBeNull();
    expect(revokedUrls).toEqual([createdUrls[0]!]);
    expect(speechCancelCalls).toBe(cancelCountBeforeStop + 1);
  });

  test("stopSpeech() before an in-flight /tts fetch resolves aborts fetch, never plays late audio, and never falls back to speechSynthesis", async () => {
    const capturedSignals: AbortSignal[] = [];
    const deferred = makeDeferred<Response>();

    globalThis.fetch = ((_input: unknown, init?: RequestInit) => {
      if (init?.signal) {
        capturedSignals.push(init.signal);
        init.signal.addEventListener("abort", () => {
          deferred.reject(new DOMException("Aborted", "AbortError"));
        });
      }
      return deferred.promise;
    }) as unknown as typeof fetch;

    const client = new MathGateClient();
    const pendingSpeak = client.speakText("Late voice line");

    expect(capturedSignals).toHaveLength(1);
    expect(capturedSignals[0]!.aborted).toBe(false);

    client.stopSpeech();

    expect(capturedSignals[0]!.aborted).toBe(true);
    await pendingSpeak;

    expect(createdAudios).toHaveLength(0);
    expect(spokenUtterances).toHaveLength(0);
  });

  test("stopSpeech() during in-flight fetch/blob even if fetch still resolves never constructs or plays Audio", async () => {
    const blobDeferred = makeDeferred<Blob>();
    const capturedSignals: AbortSignal[] = [];

    globalThis.fetch = ((_input: unknown, init?: RequestInit) => {
      if (init?.signal) capturedSignals.push(init.signal);
      return Promise.resolve({
        ok: true,
        blob: () => blobDeferred.promise,
      } as Response);
    }) as unknown as typeof fetch;

    const client = new MathGateClient();
    const pendingSpeak = client.speakText("Voice line cancelled during blob");

    // Let fetch resolve so we are awaiting res.blob()
    await Promise.resolve();
    client.stopSpeech();

    expect(capturedSignals[0]!.aborted).toBe(true);
    blobDeferred.resolve(new Blob(["late-audio"]));
    await pendingSpeak;

    expect(createdAudios).toHaveLength(0);
    expect(createdUrls).toHaveLength(0);
    expect(spokenUtterances).toHaveLength(0);
  });

  test('calling speakText("B") while speakText("A") is still fetching aborts "A" and only plays "B"', async () => {
    const requests: Array<{
      text: string;
      signal: AbortSignal;
      deferred: ReturnType<typeof makeDeferred<Response>>;
    }> = [];

    globalThis.fetch = ((_input: unknown, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? "{}")) as { text: string };
      const deferred = makeDeferred<Response>();
      const signal = init!.signal!;
      requests.push({ text: body.text, signal, deferred });
      return deferred.promise;
    }) as unknown as typeof fetch;

    const client = new MathGateClient();
    const speakA = client.speakText("A");
    const speakB = client.speakText("B");

    expect(requests).toHaveLength(2);
    expect(requests[0]!.text).toBe("A");
    expect(requests[0]!.signal.aborted).toBe(true);
    expect(requests[1]!.text).toBe("B");
    expect(requests[1]!.signal.aborted).toBe(false);

    // Resolve "A" late (ignoring abort) and resolve "B" normally
    requests[0]!.deferred.resolve({
      ok: true,
      blob: async () => new Blob(["audio-A"]),
    } as Response);
    requests[1]!.deferred.resolve({
      ok: true,
      blob: async () => new Blob(["audio-B"]),
    } as Response);

    await Promise.all([speakA, speakB]);

    expect(createdAudios).toHaveLength(1);
    expect(createdAudios[0]!.playCalls).toBe(1);
    expect(createdUrls).toHaveLength(1);
    expect(spokenUtterances).toHaveLength(0);
  });

  test("falls back to speechSynthesis when /tts genuinely fails and was not cancelled", async () => {
    globalThis.fetch = (async () =>
      ({
        ok: false,
        status: 503,
      }) as Response) as unknown as typeof fetch;

    const client = new MathGateClient();
    await client.speakText("Fallback math question");

    expect(createdAudios).toHaveLength(0);
    expect(spokenUtterances).toEqual([
      { text: "Fallback math question", rate: 0.92 },
    ]);
  });
});
