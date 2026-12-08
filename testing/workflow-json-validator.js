const fs = require("fs");
const path = require("path");

const WORKFLOW_DIR = path.join(__dirname, "..", "workflows");

const EXPECTED_SCHEMAS = {
  Inquiries: [
    "inquiry_id", "submitted_at", "name", "email", "phone", "message",
    "category", "urgency", "subject", "course", "deadline", "ai_summary",
    "needs_review", "review_reason", "status", "response_status",
    "response_sent_at", "response_minutes", "route_taken", "duplicate_of",
    "error_details"
  ],
  Errors: [
    "error_id", "occurred_at", "workflow_name", "workflow_id", "execution_id",
    "execution_url", "failed_node", "inquiry_id", "severity", "error_message",
    "error_stack", "notification_status", "status"
  ],
  Digest_Log: [
    "digest_id", "period_start", "period_end", "sent_at", "status", "notes"
  ]
};

const SECRET_PATTERNS = [
  { name: "Google API key", regex: /AIza[0-9A-Za-z_-]{20,}/ },
  { name: "Google OAuth token", regex: /ya29\.[0-9A-Za-z._-]+/ },
  { name: "Private key block", regex: /-----BEGIN [A-Z ]+PRIVATE KEY-----/ },
  { name: "Bearer token", regex: /Bearer\s+[A-Za-z0-9._-]{20,}/ }
];

function validateWorkflowFile(filename) {
  const fullPath = path.join(WORKFLOW_DIR, filename);
  const raw = fs.readFileSync(fullPath, "utf8");
  const issues = [];

  // 1. Valid JSON
  let wf;
  try {
    wf = JSON.parse(raw);
  } catch (err) {
    return { filename, valid: false, issues: [`Invalid JSON: ${err.message}`] };
  }

  // 2. Secret scan
  for (const p of SECRET_PATTERNS) {
    if (p.regex.test(raw)) {
      issues.push(`Potential secret detected (${p.name})`);
    }
  }

  // 3. Inactive by default
  if (wf.active !== false) {
    issues.push("Workflow export should have active=false before user activation.");
  }

  // 4. Timezone
  if (wf.settings?.timezone !== "Asia/Karachi") {
    issues.push(`Expected settings.timezone='Asia/Karachi', got '${wf.settings?.timezone}'.`);
  }

  // 5. Node map and duplicate names/IDs
  const nodeNames = new Set();
  const nodeIds = new Set();
  for (const node of wf.nodes || []) {
    if (nodeNames.has(node.name)) issues.push(`Duplicate node name: ${node.name}`);
    if (nodeIds.has(node.id)) issues.push(`Duplicate node id: ${node.id}`);
    nodeNames.add(node.name);
    nodeIds.add(node.id);
  }

  // 6. Connections integrity
  for (const [source, outputs] of Object.entries(wf.connections || {})) {
    if (!nodeNames.has(source)) {
      issues.push(`Connection source node does not exist: ${source}`);
    }
    for (const branch of outputs.main || []) {
      for (const edge of branch || []) {
        if (!nodeNames.has(edge.node)) {
          issues.push(`Connection target node does not exist: ${edge.node} (from ${source})`);
        }
      }
    }
  }

  // 7. Node-level checks
  for (const node of wf.nodes || []) {
    // Check Code node syntax and $('Node Name') references
    if (node.type === "n8n-nodes-base.code") {
      const code = node.parameters?.jsCode || "";
      try {
        new Function("$json", "$input", "$", "$vars", code);
      } catch (err) {
        issues.push(`Syntax error in Code node '${node.name}': ${err.message}`);
      }
      const refMatches = [...code.matchAll(/\$\(\s*['"]([^'"]+)['"]\s*\)/g)];
      for (const m of refMatches) {
        if (!nodeNames.has(m[1])) {
          issues.push(`Broken node reference $('${m[1]}') inside '${node.name}'`);
        }
      }
    }

    // Check expression references in all string parameters
    const paramStr = JSON.stringify(node.parameters || {});
    const exprRefs = [...paramStr.matchAll(/\$\(\s*['"]([^'"]+)['"]\s*\)/g)];
    for (const m of exprRefs) {
      if (!nodeNames.has(m[1])) {
        issues.push(`Broken expression reference $('${m[1]}') inside '${node.name}'`);
      }
    }
    const legacyRefs = [...paramStr.matchAll(/\$node\[['"]([^'"]+)['"]\]/g)];
    for (const m of legacyRefs) {
      issues.push(`Legacy $node['${m[1]}'] reference found inside '${node.name}'; use $('...') instead.`);
    }

    // Check Google Sheets append schema alignment
    if (node.type === "n8n-nodes-base.googleSheets" && node.parameters?.operation === "append") {
      const sheetName = node.parameters?.sheetName?.value;
      const expectedCols = EXPECTED_SCHEMAS[sheetName];
      if (!expectedCols) {
        issues.push(`Unexpected Google Sheets tab '${sheetName}' in '${node.name}'`);
      } else {
        const valueKeys = Object.keys(node.parameters?.columns?.value || {});
        const schemaIds = (node.parameters?.columns?.schema || []).map(s => s.id);
        if (JSON.stringify(valueKeys) !== JSON.stringify(expectedCols)) {
          issues.push(`Column mapping mismatch in '${node.name}' (${sheetName}): expected [${expectedCols.join(", ")}], got [${valueKeys.join(", ")}]`);
        }
        if (JSON.stringify(schemaIds) !== JSON.stringify(expectedCols)) {
          issues.push(`Column schema mismatch/empty in '${node.name}' (${sheetName}): schema has ${schemaIds.length} entries, expected ${expectedCols.length}`);
        }
      }
    }

    // Check bounded retries on external nodes
    if (["n8n-nodes-base.googleSheets", "n8n-nodes-base.gmail", "n8n-nodes-base.httpRequest"].includes(node.type)) {
      if (!node.retryOnFail || !node.maxTries || node.maxTries > 5) {
        issues.push(`External node '${node.name}' must have bounded retryOnFail (maxTries <= 5).`);
      }
      // Ensure no hardcoded credential IDs are leaked
      for (const cred of Object.values(node.credentials || {})) {
        if (cred && cred.id) {
          issues.push(`Credential ID should not be hardcoded in exported node '${node.name}'.`);
        }
      }
    }

    // Check Schedule Trigger validity
    if (node.type === "n8n-nodes-base.scheduleTrigger") {
      if (Object.prototype.hasOwnProperty.call(node.parameters || {}, "timezone")) {
        issues.push(`Schedule Trigger '${node.name}' should not include node-level 'timezone'; set settings.timezone instead.`);
      }
      const cron = node.parameters?.rule?.interval?.[0]?.expression;
      if (cron !== "0 10 * * 1-5") {
        issues.push(`Expected cron '0 10 * * 1-5' in '${node.name}', got '${cron}'.`);
      }
    }
  }

  // 8. Workflow-specific invariants
  if (filename === "02-error-handler.json") {
    const hasErrorTrigger = (wf.nodes || []).some(n => n.type === "n8n-nodes-base.errorTrigger");
    if (!hasErrorTrigger) {
      issues.push("Error Handler workflow must contain an Error Trigger node.");
    }
    if (wf.settings?.errorWorkflow) {
      issues.push("Error Handler must NOT assign an errorWorkflow to itself (prevents recursive loops).");
    }
    for (const name of ["Append Error Log", "Notify Staff of Workflow Failure"]) {
      const n = (wf.nodes || []).find(x => x.name === name);
      if (!n || n.onError !== "continueRegularOutput") {
        issues.push(`Node '${name}' in Error Handler must set onError='continueRegularOutput' to prevent recursive/blocking failures.`);
      }
    }
  }

  if (filename === "03-daily-digest.json") {
    const readDigestLog = (wf.nodes || []).find(n => n.name === "Read Digest Log");
    if (!readDigestLog || readDigestLog.executeOnce !== true) {
      issues.push("Node 'Read Digest Log' in Daily Digest must set executeOnce=true to avoid reading Digest_Log once per inquiry row.");
    }
  }

  return { filename, valid: issues.length === 0, issues, nodeCount: (wf.nodes || []).length };
}

function validateAllWorkflows() {
  const files = [
    "01-main-intake.json",
    "02-error-handler.json",
    "03-daily-digest.json"
  ];
  return files.map(validateWorkflowFile);
}

if (require.main === module) {
  console.log("\n========== WORKFLOW JSON STRUCTURAL & SECURITY VALIDATION ==========");
  const results = validateAllWorkflows();
  let failed = 0;
  for (const r of results) {
    if (r.valid) {
      console.log(`PASS: ${r.filename} (${r.nodeCount} nodes — valid schema, connections, syntax, and security)`);
    } else {
      failed++;
      console.log(`FAIL: ${r.filename}`);
      for (const issue of r.issues) {
        console.log(`      - ${issue}`);
      }
    }
  }
  if (failed > 0) process.exitCode = 1;
}

module.exports = {
  EXPECTED_SCHEMAS,
  validateWorkflowFile,
  validateAllWorkflows
};
