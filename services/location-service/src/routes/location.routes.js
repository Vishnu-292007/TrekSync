import { Router } from "express";
import { fail } from "../validators/location.js";

function writeLimit() {
  const windows = new Map();
  let reset = 0;
  return (req, res, next) => {
    const now = Date.now();
    if (now >= reset) {
      windows.clear();
      reset = now + 60000;
    }
    const count = (windows.get(req.userId) ?? 0) + 1;
    windows.set(req.userId, count);
    if (count > 60) fail(429, "RATE_LIMITED", "Too many location updates");
    next();
  };
}

export function locationRoutes(service, notify) {
  const router = Router();
  const limit = writeLimit();
  const sessions = "/trips/:tripId/location-sessions";
  const points = "/trips/:tripId/location-points";

  function reply(res, data, status = 200) {
    res.status(status).json({ success: true, message: "OK", data });
  }
  function write(res, result, status) {
    notify(result.scope);
    reply(res, result.data, status);
  }

  router.post(sessions, limit, async (req, res) => {
    write(res, await service.start(req.params.tripId, req.userId, req.body), 201);
  });
  router.get(sessions, async (req, res) => {
    reply(res, await service.snapshot(req.params.tripId, req.userId, true));
  });
  router.post("/location-sessions/:sessionId/update", limit, async (req, res) => {
    write(res, await service.update(req.params.sessionId, req.userId, req.body));
  });
  router.post("/location-sessions/:sessionId/stop", async (req, res) => {
    const scope = await service.stop(req.params.sessionId, req.userId);
    if (scope) notify(scope);
    res.sendStatus(204);
  });
  router.get("/trips/:tripId/locations", async (req, res) => {
    reply(res, await service.snapshot(req.params.tripId, req.userId));
  });
  router.get(points, async (req, res) => {
    reply(res, await service.listPoints(req.params.tripId, req.userId));
  });
  router.post(points, limit, async (req, res) => {
    write(res, await service.writePoint(req.params.tripId, req.userId, req.body), 201);
  });
  router.patch(points + "/:pointId", limit, async (req, res) => {
    write(res, await service.writePoint(req.params.tripId, req.userId, req.body, req.params.pointId));
  });
  router.delete(points + "/:pointId", limit, async (req, res) => {
    notify(await service.removePoint(req.params.tripId, req.userId, req.params.pointId));
    res.sendStatus(204);
  });
  return router;
}
