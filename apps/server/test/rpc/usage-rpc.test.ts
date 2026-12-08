import { expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { connectRenderer, withRendererRpc } from "./support/renderer-rpc.js";

it.effect("Records usage only after tracking is turned on and reports it", () =>
  withRendererRpc(
    Effect.gen(function* () {
      const client = yield* connectRenderer;
      const event = { kind: "shortcut", name: "Ctrl+Shift+K", surface: "main", uses: 2 } as const;
      const whileOff = yield* client.RecordUsage({ events: [event] });
      yield* client.SetUsageTracking({ enabled: true });

      const whileOn = yield* client.RecordUsage({ events: [event] });
      const report = yield* client.GetUsageReport();

      expect(whileOff).toEqual({ enabled: false });
      expect(whileOn).toEqual({ enabled: true });
      expect(report.enabled).toBe(true);
      expect(report.enabledSinceUtc).toMatch(/Z$/);
      expect(report.entries).toEqual([
        {
          ...event,
          firstSeenAtUtc: expect.stringMatching(/Z$/),
          lastUsedAtUtc: expect.stringMatching(/Z$/),
        },
      ]);
    }),
  ),
);

it.effect("Clearing usage empties the report", () =>
  withRendererRpc(
    Effect.gen(function* () {
      const client = yield* connectRenderer;
      yield* client.SetUsageTracking({ enabled: true });
      yield* client.RecordUsage({
        events: [{ kind: "view", name: "/settings", surface: "main", uses: 1 }],
      });

      yield* client.ClearUsage();
      yield* client.SetUsageTracking({ enabled: false });
      const report = yield* client.GetUsageReport();

      expect(report).toEqual({ enabled: false, enabledSinceUtc: null, entries: [] });
    }),
  ),
);
