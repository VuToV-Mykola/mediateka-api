import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import express from "express";
import request from "supertest";
import { afterAll, describe, expect, it, vi } from "vitest";
import { errorHandler } from "../middleware/error-handler.ts";
import { notFound } from "../middleware/not-found.ts";
import { createDocsRouter, forwardSendFileError } from "./docs.router.ts";

const OPENAPI_FILE = path.join(import.meta.dirname, "../../docs/openapi.yaml");

// The same middleware order as in app.ts, with the docs router alone.
function createApp(openapiRoot?: string) {
  const app = express();
  app.use("/docs", createDocsRouter({ openapiRoot }));
  app.use(notFound);
  app.use(errorHandler);
  return app;
}

describe("GET /docs/openapi.yaml", () => {
  const emptyRoot = mkdtempSync(path.join(tmpdir(), "docs-router-"));

  afterAll(() => {
    rmSync(emptyRoot, { recursive: true, force: true });
  });

  it("returns the file as application/yaml", async () => {
    const res = await request(createApp()).get("/docs/openapi.yaml");

    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toBe("application/yaml");
    expect(res.text).toBe(readFileSync(OPENAPI_FILE, "utf8"));
  });

  it("answers 500 when the file is missing", async () => {
    const res = await request(createApp(emptyRoot)).get("/docs/openapi.yaml");

    expect(res.status).toBe(500);
    expect(res.headers["content-type"]).toMatch(/^application\/json/);
    expect(res.body).toEqual({ message: "Internal server error" });
  });
});

describe("forwardSendFileError", () => {
  function errorWith(fields: Record<string, string>): Error {
    return Object.assign(new Error("send failed"), fields);
  }

  it("does nothing when the file was sent", () => {
    const next = vi.fn();
    forwardSendFileError(undefined, next);
    expect(next).not.toHaveBeenCalled();
  });

  it("ignores a request the client aborted", () => {
    const next = vi.fn();
    forwardSendFileError(errorWith({ code: "ECONNABORTED" }), next);
    expect(next).not.toHaveBeenCalled();
  });

  it("ignores an error while writing the response", () => {
    const next = vi.fn();
    forwardSendFileError(errorWith({ code: "EPIPE", syscall: "write" }), next);
    expect(next).not.toHaveBeenCalled();
  });

  it("passes on any other error as a plain Error with the cause", () => {
    const next = vi.fn();
    const cause = errorWith({ code: "ENOENT" });
    forwardSendFileError(cause, next);
    expect(next).toHaveBeenCalledOnce();
    const [forwarded] = next.mock.calls[0] as [Error];
    expect(forwarded).toBeInstanceOf(Error);
    expect(forwarded.cause).toBe(cause);
  });
});
