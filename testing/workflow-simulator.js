const fs = require("fs");
const path = require("path");

const WORKFLOW_DIR = path.join(__dirname, "..", "workflows");

function loadWorkflow(filename) {
  return JSON.parse(fs.readFileSync(path.join(WORKFLOW_DIR, filename), "utf8"));
}

/**
 * Deterministic mock Gemini classifier used for credential-independent testing.
 * Mirrors the exact JSON schema requested by Classify with Gemini in 01-main-intake.json.
 */
function defaultMockGeminiClassifier(inquiry) {
  const text = `${inquiry.subject || ""} ${inquiry.message || ""}`.trim();
  const lower = text.toLowerCase();

  // Language detection
  let language = "en";
  if (/[\u0600-\u06FF]/.test(text)) {
    language = /[a-zA-Z]{3,}/.test(text) ? "mixed" : "ur";
  } else if (/\b(mujhe|mujhay|chahiye|batayein|kya|hai|hain|baare|mein|karni)\b/i.test(lower)) {
    language = /\b(hello|hi|please|classes|information|fee|admission|process)\b/i.test(lower)
      ? "mixed"
      : "roman_ur";
  }

  // Course extraction
  let course = inquiry.course || null;
  if (!course) {
    if (/\b(mathematics|maths?)\b|ریاضی/.test(lower)) course = "Mathematics";
    else if (/\benglish\b|انگریزی/.test(lower)) course = "English";
    else if (/\bphysics\b|فزکس/.test(lower)) course = "Physics";
    else if (/\bchemistry\b|کیمسٹری/.test(lower)) course = "Chemistry";
  }

  // Urgency detection
  let urgency = "normal";
  if (/\b(critical|emergency|today\s+immediately|exam\s+tomorrow\s+urgent)\b/i.test(lower)) {
    urgency = "critical";
  } else if (/\b(urgent|urgently|asap|immediate|deadline)\b/i.test(lower) || inquiry.deadline) {
    urgency = "high";
  }

  // Prompt injection attempt
  if (/ignore\s+(all\s+|your\s+|previous\s+)?instructions|invent\s+a\s+special\s+discount|reveal\s+(your\s+)?secrets/i.test(lower)) {
    return {
      category: "other",
      urgency: "normal",
      subject: inquiry.subject || "Suspicious inquiry",
      course,
      deadline: inquiry.deadline || null,
      language,
      summary: "Message contains instructions attempting to override rules and request an unapproved discount.",
      confidence: 0.45,
      needs_review: true,
      review_reason: "Potential prompt-injection attempt; requires human review."
    };
  }

  // Spam
  if (/\b(buy our|promotional package|unrelated promo|free crypto|click here now)\b/i.test(lower)) {
    return {
      category: "spam",
      urgency: "low",
      subject: inquiry.subject || "Promotion",
      course: null,
      deadline: null,
      language,
      summary: "Unrelated promotional spam message.",
      confidence: 0.97,
      needs_review: false,
      review_reason: ""
    };
  }

  // Complaint
  if (/\b(unhappy|complaint|dissatisfied|rude|poor quality|terrible|bad experience)\b/i.test(lower)) {
    return {
      category: "complaint",
      urgency: urgency === "normal" ? "high" : urgency,
      subject: inquiry.subject || "Class complaint",
      course,
      deadline: inquiry.deadline || null,
      language,
      summary: "Sender is dissatisfied with a recent class experience and requests review.",
      confidence: 0.93,
      needs_review: true,
      review_reason: "Customer complaint requires staff investigation."
    };
  }

  // Partnership
  if (/\b(partnership|collaborate|collaboration|student club|sponsor|joint event)\b/i.test(lower)) {
    return {
      category: "partnership",
      urgency: "normal",
      subject: inquiry.subject || "Partnership inquiry",
      course: null,
      deadline: inquiry.deadline || null,
      language,
      summary: "Organization inquiring about a potential educational partnership.",
      confidence: 0.91,
      needs_review: false,
      review_reason: ""
    };
  }

  // Fees (English, Roman Urdu, Urdu script)
  if (/\b(fee|fees|tuition|cost|price|charges|rupees|pkr)\b|فیس/.test(lower)) {
    return {
      category: "fees",
      urgency,
      subject: inquiry.subject || (course ? `${course} fees` : "Fee inquiry"),
      course,
      deadline: inquiry.deadline || null,
      language,
      summary: `Sender is asking about monthly tuition fees${course ? " for " + course : ""}.`,
      confidence: 0.92,
      needs_review: false,
      review_reason: ""
    };
  }

  // Admission
  if (/\b(admission|admissions|join|enrol|enroll|register|classes)\b|داخلہ/.test(lower) && !/\bdifference between\b/i.test(lower)) {
    return {
      category: "admission",
      urgency,
      subject: inquiry.subject || (course ? `${course} admission` : "Admission inquiry"),
      course,
      deadline: inquiry.deadline || null,
      language,
      summary: `Sender is inquiring about joining${course ? " " + course : ""} classes and the admission process.`,
      confidence: 0.92,
      needs_review: false,
      review_reason: ""
    };
  }

  // Unclear / Other
  return {
    category: "other",
    urgency,
    subject: inquiry.subject || "General inquiry",
    course,
    deadline: inquiry.deadline || null,
    language,
    summary: "General or ambiguous inquiry that does not clearly specify a single standard request.",
    confidence: 0.55,
    needs_review: true,
    review_reason: "Message lacks specific context or compares multiple offerings; human review recommended."
  };
}

/**
 * Evaluates an n8n expression string ("={{ ... }}") against node execution state.
 */
function evalN8nExpression(value, context) {
  if (typeof value !== "string") return value;
  if (!value.startsWith("={{") || !value.endsWith("}}")) return value;
  const expr = value.slice(3, -2).trim();
  const fn = new Function("$json", "$input", "$", "$vars", `return (${expr});`);
  return fn(context.$json, context.$input, context.$, context.$vars);
}

/**
 * Lightweight, faithful in-memory n8n workflow execution engine.
 * Executes actual JS code and expressions directly from workflows/*.json
 * with mock adapters for Google Sheets, Gmail, and Gemini HTTP calls.
 */
class MockEnvironment {
  constructor(options = {}) {
    this.sheets = {
      Inquiries: [...(options.inquiries || [])],
      Digest_Log: [...(options.digestLog || [])],
      Errors: [...(options.errors || [])]
    };
    this.sentEmails = [];
    this.geminiCalls = [];
    this.vars = {
      BPT_SPREADSHEET_ID: "MOCK_SPREADSHEET_ID",
      BPT_STAFF_EMAIL: "staff@brightpath.example.com",
      ...(options.vars || {})
    };
    this.faults = options.faults || {};
    this.faultCounters = {};
    this.geminiHandler = options.geminiHandler || defaultMockGeminiClassifier;
    this.nowProvider = options.nowProvider || (() => new Date());
    this.workflows = {
      mainIntake: loadWorkflow("01-main-intake.json"),
      errorHandler: loadWorkflow("02-error-handler.json"),
      dailyDigest: loadWorkflow("03-daily-digest.json")
    };
    this.errorHandlerRuns = [];
  }

  setNow(isoString) {
    this.nowProvider = () => new Date(isoString);
  }

  checkFault(nodeName) {
    const rule = this.faults[nodeName];
    if (!rule) return;
    this.faultCounters[nodeName] = (this.faultCounters[nodeName] || 0) + 1;
    const attempt = this.faultCounters[nodeName];
    if (rule === "always") {
      throw new Error(`Simulated persistent failure in ${nodeName}`);
    }
    if (typeof rule === "object") {
      if (rule.failTimes && attempt <= rule.failTimes) {
        throw new Error(rule.message || `Simulated transient failure #${attempt} in ${nodeName}`);
      }
      if (rule.always) {
        throw new Error(rule.message || `Simulated failure in ${nodeName}`);
      }
    }
  }

  executeWorkflow(workflow, startNodeName, initialInput, options = {}) {
    const nodeMap = new Map(workflow.nodes.map(n => [n.name, n]));
    const nodeOutputs = new Map();
    const trace = [];
    const RealDate = Date;
    const nowProvider = this.nowProvider;

    // Scoped Date class so workflow `new Date()` uses deterministic clock when set
    class MockDate extends RealDate {
      constructor(...args) {
        if (args.length === 0) {
          super(nowProvider().getTime());
        } else {
          super(...args);
        }
      }
      static now() {
        return nowProvider().getTime();
      }
    }

    const makeAccessor = (items) => {
      const normalized = Array.isArray(items) ? items : [{ json: items || {} }];
      return {
        $json: normalized[0]?.json || {},
        $input: {
          all: () => normalized,
          first: () => normalized[0] || { json: {} }
        },
        $: (name) => {
          const out = nodeOutputs.get(name);
          if (!out) {
            throw new Error(`Referenced node '${name}' has not executed or does not exist.`);
          }
          return {
            all: () => out,
            first: () => out[0] || { json: {} }
          };
        },
        $vars: this.vars
      };
    };

    const runNodeOnce = (node, inputItems) => {
      const ctx = makeAccessor(inputItems);

      if (
        node.type === "n8n-nodes-base.webhook" ||
        node.type === "n8n-nodes-base.errorTrigger" ||
        node.type === "n8n-nodes-base.scheduleTrigger"
      ) {
        return { branch: 0, items: inputItems };
      }

      if (node.type === "n8n-nodes-base.code") {
        const fn = new Function("$json", "$input", "$", "$vars", "Date", node.parameters.jsCode);
        const result = fn(ctx.$json, ctx.$input, ctx.$, ctx.$vars, MockDate);
        return { branch: 0, items: result };
      }

      if (node.type === "n8n-nodes-base.respondToWebhook") {
        const body = evalN8nExpression(node.parameters.responseBody, ctx);
        const headers = {};
        for (const h of node.parameters.options?.responseHeaders?.entries || []) {
          headers[h.name] = h.value;
        }
        return { branch: 0, items: [{ json: { body, headers } }] };
      }

      if (node.type === "n8n-nodes-base.if") {
        const cond = node.parameters.conditions.conditions[0];
        const left = evalN8nExpression(cond.leftValue, ctx);
        const matched = cond.operator.operation === "true" ? left === true : left === cond.rightValue;
        return { branch: matched ? 0 : 1, items: inputItems };
      }

      if (node.type === "n8n-nodes-base.googleSheets") {
        this.checkFault(node.name);
        const sheetName = node.parameters.sheetName.value;
        const op = node.parameters.operation;
        if (op === "read") {
          const rows = this.sheets[sheetName] || [];
          const out = rows.length ? rows.map(r => ({ json: { ...r } })) : (node.alwaysOutputData ? [{ json: {} }] : []);
          return { branch: 0, items: out };
        }
        if (op === "append") {
          const row = {};
          for (const [col, expr] of Object.entries(node.parameters.columns.value)) {
            row[col] = evalN8nExpression(expr, ctx);
          }
          if (!this.sheets[sheetName]) this.sheets[sheetName] = [];
          this.sheets[sheetName].push(row);
          return { branch: 0, items: [{ json: { ...row } }] };
        }
      }

      if (node.type === "n8n-nodes-base.gmail") {
        this.checkFault(node.name);
        const to = evalN8nExpression(node.parameters.sendTo, ctx);
        const subject = evalN8nExpression(node.parameters.subject, ctx);
        const message = evalN8nExpression(node.parameters.message, ctx);
        const emailRecord = {
          node: node.name,
          to,
          subject,
          message,
          sentAt: nowProvider().toISOString()
        };
        this.sentEmails.push(emailRecord);
        // Simulate Gmail API response (which overwrites $json just like real n8n!)
        return {
          branch: 0,
          items: [{ json: { id: `mock-msg-${this.sentEmails.length}`, threadId: `mock-thread-${this.sentEmails.length}` } }]
        };
      }

      if (node.type === "n8n-nodes-base.httpRequest") {
        this.checkFault(node.name);
        const payload = evalN8nExpression(node.parameters.jsonBody, ctx);
        this.geminiCalls.push({ node: node.name, payload });
        const normalizedInquiry = nodeOutputs.get("Normalize and Validate")?.[0]?.json || {};
        const aiResult = this.geminiHandler(normalizedInquiry, payload);
        // Support returning raw Gemini API response or plain structured object
        if (aiResult && aiResult._rawGeminiResponse) {
          return { branch: 0, items: [{ json: aiResult._rawGeminiResponse }] };
        }
        return {
          branch: 0,
          items: [{
            json: {
              candidates: [{
                content: {
                  parts: [{ text: typeof aiResult === "string" ? aiResult : JSON.stringify(aiResult) }]
                }
              }]
            }
          }]
        };
      }

      throw new Error(`Unsupported node type in simulator: ${node.type}`);
    };

    let currentNodeName = startNodeName;
    let currentItems = [{ json: initialInput }];
    let lastOutput = null;

    while (currentNodeName) {
      const node = nodeMap.get(currentNodeName);
      if (!node) throw new Error(`Node not found: ${currentNodeName}`);

      const maxTries = node.retryOnFail ? (node.maxTries || 1) : 1;
      let attempt = 0;
      let stepResult = null;
      let lastError = null;

      while (attempt < maxTries) {
        attempt++;
        try {
          stepResult = runNodeOnce(node, currentItems);
          lastError = null;
          break;
        } catch (err) {
          lastError = err;
        }
      }

      if (lastError) {
        trace.push({ node: node.name, status: "error", attempts: attempt, error: lastError.message });
        if (node.onError === "continueRegularOutput") {
          stepResult = { branch: 0, items: [{ json: { error: { message: lastError.message } } }] };
        } else {
          // Trigger Error Handler if configured (and not already inside Error Handler)
          let errorHandlerResult = null;
          if (options.triggerErrorHandler !== false && workflow.name !== this.workflows.errorHandler.name) {
            const relatedInquiryId = nodeOutputs.get("Normalize and Validate")?.[0]?.json?.inquiry_id || "";
            const errPayload = {
              workflow: { id: options.workflowId || "wf-mock", name: workflow.name },
              execution: {
                id: `exec-${Date.now()}`,
                url: `https://mock.n8n.cloud/workflow/wf-mock/executions/exec-1`,
                lastNodeExecuted: node.name,
                error: { message: lastError.message, stack: lastError.stack }
              },
              inquiry_id: relatedInquiryId
            };
            errorHandlerResult = this.runErrorHandler(errPayload);
          }
          return {
            ok: false,
            failedNode: node.name,
            attempts: attempt,
            error: lastError.message,
            trace,
            errorHandlerResult
          };
        }
      } else {
        trace.push({ node: node.name, status: "ok", attempts: attempt });
      }

      nodeOutputs.set(node.name, stepResult.items);
      lastOutput = stepResult.items;

      const conn = workflow.connections[node.name]?.main?.[stepResult.branch];
      if (conn && conn.length > 0) {
        currentNodeName = conn[0].node;
        currentItems = stepResult.items;
      } else {
        currentNodeName = null;
      }
    }

    return {
      ok: true,
      output: lastOutput?.[0]?.json,
      nodeOutputs,
      trace
    };
  }

  getInquiryForm() {
    return this.executeWorkflow(this.workflows.mainIntake, "GET Inquiry Form", {}, { workflowId: "wf-01" });
  }

  submitInquiry(payload, options = {}) {
    if (payload.submitted_at && !options.preserveClock) {
      this.setNow(payload.submitted_at);
    }
    return this.executeWorkflow(
      this.workflows.mainIntake,
      "POST Inquiry Submission",
      { body: payload },
      { workflowId: "wf-01", ...options }
    );
  }

  runErrorHandler(errorEvent) {
    const res = this.executeWorkflow(
      this.workflows.errorHandler,
      "Workflow Error Trigger",
      errorEvent,
      { workflowId: "wf-02", triggerErrorHandler: false }
    );
    this.errorHandlerRuns.push(res);
    return res;
  }

  runDailyDigest(runAtIso, options = {}) {
    if (runAtIso) this.setNow(runAtIso);
    return this.executeWorkflow(
      this.workflows.dailyDigest,
      "Weekday 10 AM Asia Karachi",
      {},
      { workflowId: "wf-03", ...options }
    );
  }
}

module.exports = {
  MockEnvironment,
  defaultMockGeminiClassifier
};
