import { describe, expect, it } from "vitest";
import { formatarProtocolo } from "@/core/protocolo";

describe("protocolo", () => {
  it("formata com 6 dígitos", () => {
    expect(formatarProtocolo("MAN", 2027, 123)).toBe("MAN-2027-000123");
  });
});
