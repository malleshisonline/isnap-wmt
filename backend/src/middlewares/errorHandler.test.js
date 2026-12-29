import { describe, expect, it } from "vitest";
import { z } from "zod";
import { errorHandler } from "./errorHandler.js";

const respond = (err) => {
  const sent = {};
  const res = {
    status(code) { sent.status = code; return this; },
    json(body) { sent.body = body; },
  };
  errorHandler(err, {}, res, () => {});
  return sent;
};

describe("errorHandler", () => {
  it("returns validation errors as a readable 400", () => {
    const { error } = z.object({ customerName: z.string("Enter a name.") }).safeParse({});
    expect(respond(error)).toEqual({
      status: 400,
      body: {
        success: false,
        message: "Customer name: Enter a name.",
        details: [{ field: "customerName", message: "Enter a name." }],
      },
    });
  });

  it("keeps the status, message and details of other errors", () => {
    const err = Object.assign(new Error("Not ready"), { statusCode: 409, details: { missing: ["GST"] } });
    expect(respond(err)).toEqual({
      status: 409,
      body: { success: false, message: "Not ready", details: { missing: ["GST"] } },
    });
  });
});
