import path from "node:path";
import { type NextFunction, Router } from "express";
import swaggerUi from "swagger-ui-express";

// Served with `root`, so that only the file name is checked against the
// dotfiles rule, not every folder above the repository.
const DEFAULT_OPENAPI_ROOT = path.join(import.meta.dirname, "../../docs");

// The files the Swagger UI page loads. swagger-ui-express serves the whole
// swagger-ui-dist folder, so every other path is passed on to the 404 handler.
const PAGE_FILES = new Set([
  "/swagger-ui.css",
  "/swagger-ui-bundle.js",
  "/swagger-ui-standalone-preset.js",
  "/swagger-ui-init.js",
  "/favicon-32x32.png",
  "/favicon-16x16.png",
]);

const uiOptions = {
  customSiteTitle: "mediateka-api docs",
  swaggerOptions: {
    url: "/docs/openapi.yaml",
    // No online validator badge: the page must work without internet access.
    validatorUrl: null,
  },
};

// Called by res.sendFile when it is done. With a callback, Express leaves
// errors to us, so this repeats what Express does without one: it ignores a
// request the client aborted and an error while writing the response. Any
// other error, such as a missing file, is a server fault: a plain Error
// answers 500, while the 404 from send would blame the client.
export function forwardSendFileError(
  error: (Error & { code?: string; syscall?: string }) | undefined,
  next: NextFunction,
): void {
  if (
    error === undefined ||
    error.code === "ECONNABORTED" ||
    error.syscall === "write"
  ) {
    return;
  }
  next(new Error("Cannot send docs/openapi.yaml", { cause: error }));
}

type DocsRouterOptions = {
  // The folder that holds openapi.yaml. Tests pass another folder.
  openapiRoot?: string;
};

export function createDocsRouter({
  openapiRoot = DEFAULT_OPENAPI_ROOT,
}: DocsRouterOptions = {}): Router {
  const docsRouter = Router();

  docsRouter.get("/openapi.yaml", (_req, res, next) => {
    res.sendFile(
      "openapi.yaml",
      {
        root: openapiRoot,
        // Express would pick text/yaml from the file extension. Set here, the
        // type applies only when the file is sent, not to an error response.
        headers: { "Content-Type": "application/yaml" },
      },
      (error) => {
        forwardSendFileError(error, next);
      },
    );
  });

  // The page links its files with relative paths, so it must be served at
  // /docs/ and not at /docs.
  docsRouter.get(
    "/",
    (req, res, next) => {
      // Split at the first "?" only: the query itself may contain "?".
      const queryStart = req.originalUrl.indexOf("?");
      const pathname =
        queryStart === -1
          ? req.originalUrl
          : req.originalUrl.slice(0, queryStart);
      const query = queryStart === -1 ? "" : req.originalUrl.slice(queryStart);
      if (!pathname.endsWith("/")) {
        // baseUrl is the mount path: a raw absolute-form request target in
        // originalUrl must not choose the redirect host.
        res.redirect(`${req.baseUrl}/${query}`);
        return;
      }
      next();
    },
    swaggerUi.setup(null, uiOptions),
  );

  docsRouter.use((req, _res, next) => {
    next(PAGE_FILES.has(req.path) ? undefined : "router");
  });
  docsRouter.use(swaggerUi.serveFiles(undefined, uiOptions));

  return docsRouter;
}

export const docsRouter = createDocsRouter();
