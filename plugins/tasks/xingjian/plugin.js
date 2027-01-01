export const meta = {
  apiVersion: 1,
  key: "xingjian",
  name: { en: "Xingjian", zh: "星鉴" },
  icon: "text:XJ",
  description: {
    en: "Xingjian video watermark removal, upscale, and subtitle render",
    zh: "星鉴视频去水印、超清放大与字幕压制",
  },
  version: "1.0.1",
  author: { name: "QuantumNous" },
  channelTypes: [64],
  models: [
    "xj/video_remove_watermark",
    "xj/video_remove_watermark_audit",
    "xj/video_remove_watermark_vsr",
    "xj/video_upscale",
    "xj/xingjian_subtitle_render",
  ],
  fetchMode: "per_task",
  usageSchema: {
    seconds: {
      type: "number",
      unit: "second",
      description: { en: "Video generation unit price", zh: "视频生成单价" },
    },
  },
  usageProfiles: [
    {
      models: ["xj/video_remove_watermark"],
      schema: {
        seconds: {
          type: "number",
          unit: "second",
          description: { en: "Video generation unit price", zh: "视频生成单价" },
        },
        resolution: {
          enum: ["480p", "720p"],
          enumLabels: {
            "480p": { en: "480p", zh: "480p" },
            "720p": { en: "720p", zh: "720p" },
          },
          description: { en: "Output video resolution", zh: "输出视频分辨率" },
        },
      },
    },
    {
      models: ["xj/video_remove_watermark_audit"],
      schema: {
        seconds: {
          type: "number",
          unit: "second",
          description: { en: "Video generation unit price", zh: "视频生成单价" },
        },
        resolution: {
          enum: ["480p", "720p", "1080p"],
          enumLabels: {
            "480p": { en: "480p", zh: "480p" },
            "720p": { en: "720p", zh: "720p" },
            "1080p": { en: "1080p", zh: "1080p" },
          },
          description: { en: "Output video resolution", zh: "输出视频分辨率" },
        },
      },
    },
    {
      models: ["xj/video_remove_watermark_vsr"],
      schema: {
        seconds: {
          type: "number",
          unit: "second",
          description: { en: "Video generation unit price", zh: "视频生成单价" },
        },
        resolution: {
          enum: ["480p", "720p", "1080p", "1440p"],
          enumLabels: {
            "480p": { en: "480p", zh: "480p" },
            "720p": { en: "720p", zh: "720p" },
            "1080p": { en: "1080p", zh: "1080p" },
            "1440p": { en: "1440p", zh: "1440p" },
          },
          description: { en: "Output video resolution", zh: "输出视频分辨率" },
        },
      },
    },
    {
      models: ["xj/video_upscale"],
      schema: {
        seconds: {
          type: "number",
          unit: "second",
          description: { en: "Video generation unit price", zh: "视频生成单价" },
        },
        resolution: {
          enum: ["1080p"],
          enumLabels: {
            "1080p": { en: "1080p", zh: "1080p" },
          },
          description: { en: "Output video resolution", zh: "输出视频分辨率" },
        },
      },
    },
  ],
  protocols: ["openai_video"],
};

const VIDEO_MODELS = {
  "xj/video_remove_watermark": true,
  "xj/video_remove_watermark_audit": true,
  "xj/video_remove_watermark_vsr": true,
  "xj/video_upscale": true,
  "xj/xingjian_subtitle_render": true,
};

const RESOLUTION_TIERS = {
  "xj/video_remove_watermark": { allowed: ["480p", "720p"], fallback: "480p" },
  "xj/video_remove_watermark_audit": { allowed: ["480p", "720p", "1080p"], fallback: "480p" },
  "xj/video_remove_watermark_vsr": { allowed: ["480p", "720p", "1080p", "1440p"], fallback: "480p", sourceResolution: true },
  "xj/video_upscale": { allowed: ["1080p"], fallback: "1080p" },
};
const ALL_RESOLUTIONS = ["480p", "720p", "1080p", "1440p", "2160p"];
const DEFAULT_SECONDS = 5;
const MAX_SECONDS = 3600;

function trimmed(value) {
  return String(value || "").trim();
}

function parsePrompt(prompt) {
  if (prompt && typeof prompt === "object" && !Array.isArray(prompt)) return prompt;
  const text = trimmed(prompt);
  if (!text) throw new Error("prompt is required");
  if (text.charAt(0) === "{") {
    try {
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
    } catch (e) {
      throw new Error("prompt must be a JSON object or JSON object string");
    }
  }
  return { video_url: text };
}

function boundedSeconds(value) {
  const seconds = Number(value);
  if (!Number.isFinite(seconds) || seconds <= 0) return DEFAULT_SECONDS;
  return Math.min(seconds, MAX_SECONDS);
}

function usesSourceResolution(model) {
  const tiers = RESOLUTION_TIERS[model];
  return !!(tiers && tiers.sourceResolution);
}

function requestResolution(model, req) {
  const tiers = RESOLUTION_TIERS[model];
  if (!tiers) return "";
  // Billed by the source video resolution; a client value is ignored.
  if (tiers.sourceResolution) return "";
  let resolution = trimmed(req.resolution || tiers.fallback).toLowerCase();
  // Upstream upscale @1080p covers 1080p and below.
  if (model === "xj/video_upscale" && (resolution === "480p" || resolution === "720p")) resolution = "1080p";
  if (tiers.allowed.indexOf(resolution) < 0) throw new Error("resolution must be " + tiers.allowed.join(", "));
  return resolution;
}

function sanitizeErrorMessage(message) {
  const text = trimmed(message);
  if (!text) return "The video task failed";
  // Never expose non-ASCII (e.g. Chinese) upstream failure strings to public API callers.
  if (/[^\x20-\x7e]/.test(text)) return "The video task failed";
  const lower = text.toLowerCase();
  const leaks = ["litellm", "openaiexception", "openai exception", "miaojiang", "aiaipic", "aiaibase", "internal_video_id", "upstream_task_id", "http://", "https://", "upstream"];
  for (let i = 0; i < leaks.length; i++) {
    if (lower.indexOf(leaks[i]) >= 0) return "The video task failed";
  }
  if (text.indexOf("video_") >= 0 && text.length > 40) return "The video task failed";
  return text;
}

function sanitizedTaskData(body) {
  const data = body && typeof body === "object" ? Object.assign({}, body) : {};
  delete data.internal_video_id;
  delete data.upstream;
  delete data.upstream_task_id;
  delete data.build_commit;
  if (data.error && typeof data.error === "object") {
    data.error = {
      code: data.error.code || "generation_failed",
      message: sanitizeErrorMessage(data.error.message),
    };
  }
  return data;
}

export function buildSubmitRequest(ctx) {
  const req = ctx.requestBody || {};
  const model = ctx.upstreamModel || ctx.model;
  if (!VIDEO_MODELS[model] && !VIDEO_MODELS[ctx.model]) throw new Error("unsupported video model");
  const prompt = parsePrompt(req.prompt);
  if (!trimmed(prompt.video_url) && !trimmed(req.video_url)) throw new Error("video_url is required");
  if (!trimmed(prompt.video_url) && trimmed(req.video_url)) prompt.video_url = trimmed(req.video_url);
  const body = {
    model: model,
    prompt: JSON.stringify(prompt),
  };
  const resolution = requestResolution(model, req);
  if (resolution) body.resolution = resolution;
  if (usesSourceResolution(model)) {
    // This capability keeps the source resolution; do not send resolution or size.
    delete body.resolution;
    delete body.size;
    delete prompt.resolution;
    delete prompt.size;
    body.prompt = JSON.stringify(prompt);
  }
  return {
    url: ctx.baseUrl.replace(/\/$/, "") + "/v1/videos",
    method: "POST",
    headers: { Authorization: "Bearer " + ctx.apiKey, "Content-Type": "application/json" },
    body: body,
  };
}

export function parseSubmitResponse(ctx, resp) {
  const body = (resp && resp.body) || {};
  const taskId = body.id || body.task_id;
  if (!taskId) throw new Error("task_id is empty");
  const parsed = { taskId: taskId, taskData: sanitizedTaskData(body) };
  const status = String(body.status || "").toLowerCase();
  const resultUrl = trimmed(body.url);
  if ((status === "completed" || status === "succeeded" || status === "success") && resultUrl) {
    parsed.immediate = {
      status: "SUCCESS",
      progress: "100%",
      url: resultUrl,
    };
  }
  return parsed;
}

export function extractUsage(ctx) {
  const req = ctx.requestBody || {};
  const model = ctx.upstreamModel || ctx.model;
  const facts = { seconds: boundedSeconds(req.seconds || req.duration || DEFAULT_SECONDS) };
  const resolution = requestResolution(model, req);
  if (resolution) facts.resolution = resolution;
  return facts;
}

export function extractUsageOnComplete(task, taskResult, body) {
  const facts = {};
  const completeModel = (task && (task.upstreamModel || task.model)) || "";
  if (usesSourceResolution(completeModel)) {
    // Keep both the source resolution tier and probed video duration from submit time.
    return facts;
  }
  // Do not overwrite the probed source video duration with upstream body.seconds.
  const resolution = trimmed((body || {}).resolution || ((task && task.data) || {}).resolution).toLowerCase();
  if (ALL_RESOLUTIONS.indexOf(resolution) >= 0) facts.resolution = resolution;
  return facts;
}

export function buildQueryRequest(ctx) {
  return {
    url: ctx.baseUrl.replace(/\/$/, "") + "/v1/videos/" + encodeURIComponent(ctx.taskId),
    method: "GET",
    headers: { Authorization: "Bearer " + ctx.apiKey },
  };
}

export function parseTaskResult(ctx, body) {
  const statuses = {
    queued: "QUEUED",
    pending: "QUEUED",
    processing: "IN_PROGRESS",
    in_progress: "IN_PROGRESS",
    completed: "SUCCESS",
    succeeded: "SUCCESS",
    failed: "FAILURE",
    cancelled: "FAILURE",
  };
  const mapped = statuses[String((body || {}).status || "").toLowerCase()];
  const result = { status: mapped || "UNKNOWN" };
  if (!mapped) result.reason = "unrecognized status: " + String((body || {}).status || "");
  if (result.status === "FAILURE") {
    const message = body && body.error && body.error.message ? body.error.message : "task failed";
    result.reason = sanitizeErrorMessage(message);
  }
  if (body && body.url) result.url = body.url;
  return result;
}

export function listArtifacts(task) {
  return task.status === "SUCCESS" ? [{ key: "video", type: "video" }] : [];
}

export function buildContentRequest(ctx) {
  if (ctx.artifactKey !== "video") throw new Error("artifact_not_found");
  return {
    url: ctx.baseUrl.replace(/\/$/, "") + "/v1/videos/" + encodeURIComponent(ctx.upstreamTaskId) + "/content",
    method: ctx.clientRequest.method,
    headers: { Authorization: "Bearer " + ctx.apiKey },
  };
}

export const protocols = {
  openai_video: {
    decodeRequest: function (ctx) {
      if (!ctx.body || (ctx.body.kind !== "json" && ctx.body.kind !== "multipart")) throw new Error("JSON or multipart body required");
      let req;
      if (ctx.body.kind === "json") {
        if (!ctx.body.value || Array.isArray(ctx.body.value)) throw new Error("JSON object required");
        req = Object.assign({}, ctx.body.value);
      } else {
        req = {};
        const fields = ctx.body.fields || {};
        for (const name of Object.keys(fields)) {
          const values = fields[name] || [];
          if (values.length > 1) throw new Error(name + " must be provided once");
          req[name] = values[0];
        }
      }
      const model = ctx.model || req.model;
      if (!VIDEO_MODELS[model] && !VIDEO_MODELS[ctx.upstreamModel]) throw new Error("unsupported video model");
      if (req.prompt === undefined && req.video_url) req.prompt = req.video_url;
      parsePrompt(req.prompt);
      requestResolution(ctx.upstreamModel || model, req);
      if (req.seconds !== undefined) {
        const seconds = Number(req.seconds);
        if (!Number.isFinite(seconds) || seconds <= 0 || seconds > MAX_SECONDS) throw new Error("seconds must be between 1 and 3600");
      }
      return {
        kind: "submit",
        model: ctx.model,
        action: "video_edit",
        requestBody: Object.assign({}, req, { model: ctx.model }),
      };
    },
    render: function (ctx, task) {
      const statuses = { NOT_START: "queued", SUBMITTED: "queued", QUEUED: "queued", IN_PROGRESS: "in_progress", SUCCESS: "completed", FAILURE: "failed" };
      const data = (task && task.data) || {};
      const output = {
        id: task.task_id,
        object: "video",
        model: (task.properties || {}).origin_model_name || "",
        status: statuses[task.status] || "unknown",
        progress: Number(String(task.progress || "0").replace("%", "")),
        created_at: Number(task.created_at || 0),
        seconds: data.seconds || null,
        size: null,
        url: null,
        error: null,
      };
      const completedAt = Number(task.finished_at || task.updated_at || 0);
      if (completedAt > 0) output.completed_at = completedAt;
      if (task.status === "SUCCESS") {
        output.url = "/v1/videos/" + task.task_id + "/content";
      }
      if (task.status === "FAILURE") {
        output.error = { code: "generation_failed", message: sanitizeErrorMessage(task.fail_reason || (data.error && data.error.message) || "The video task failed") };
      }
      return output;
    },
  },
};
