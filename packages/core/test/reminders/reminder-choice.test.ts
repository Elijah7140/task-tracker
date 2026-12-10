import { describe, expect, it } from "@effect/vitest";
import {
  MetadataRuleError,
  sameReminderChoice,
  validateReminderChoice,
  type ReminderChoice,
} from "../../src/index.js";

describe("validateReminderChoice", () => {
  it("Accepts Default, None and any whole offset up to 60 weeks", () => {
    const choices: ReminderChoice[] = [
      { kind: "default" },
      { kind: "none" },
      { kind: "offset", minutes: 0 },
      { kind: "offset", minutes: 10 },
      { kind: "offset", minutes: 3 * 1440 },
      { kind: "offset", minutes: 604800 },
    ];

    const validated = choices.map(validateReminderChoice);

    expect(validated).toEqual(choices);
  });

  it.each([-5, 1.5, 604801])("Refuses an offset of %s minutes", (minutes) => {
    const attempt = () => validateReminderChoice({ kind: "offset", minutes });

    expect(attempt).toThrow(MetadataRuleError);
    expect(attempt).toThrow("Choose a reminder offset from 0 minutes to 60 weeks.");
  });
});

describe("sameReminderChoice", () => {
  it("Compares the kind and the offset", () => {
    const fifteen: ReminderChoice = { kind: "offset", minutes: 15 };

    const results = [
      sameReminderChoice(fifteen, { kind: "offset", minutes: 15 }),
      sameReminderChoice(fifteen, { kind: "offset", minutes: 30 }),
      sameReminderChoice({ kind: "default" }, { kind: "none" }),
    ];

    expect(results).toEqual([true, false, false]);
  });
});
