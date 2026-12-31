#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const manifestPath = process.argv[2];
if (!manifestPath) {
  console.error("Usage: node validate-package.mjs <path-to-manifest.json>");
  process.exit(1);
}

const resolved = path.resolve(manifestPath);
if (!fs.existsSync(resolved)) {
  console.error(`File not found: ${resolved}`);
  process.exit(1);
}

let m;
try {
  m = JSON.parse(fs.readFileSync(resolved, "utf8"));
} catch (err) {
  console.error(`Invalid JSON: ${err.message}`);
  process.exit(1);
}

const errors = [];
const warnings = [];
const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const upperSnakeRe = /^[A-Z][A-Z0-9_]{0,49}$/;

// 1. Top-level PackageManifestSchema checks
if (m.package) {
  errors.push('Top-level "package" wrapper is not allowed; put name, version, description at manifest root.');
}
if (m.formatVersion !== "1.0") errors.push(`formatVersion must be "1.0" (got ${JSON.stringify(m.formatVersion)})`);
if (typeof m.name !== "string" || !m.name.trim()) errors.push("manifest.name is required (non-empty string)");
if (typeof m.version !== "string" || !m.version.trim()) errors.push("manifest.version is required (non-empty string)");
if (typeof m.createdAt !== "string" || !m.createdAt.trim()) errors.push("manifest.createdAt is required (ISO string)");
if (typeof m.createdBy !== "string" || !m.createdBy.trim()) errors.push("manifest.createdBy is required (string)");
if (!Array.isArray(m.components)) {
  errors.push("manifest.components must be an array");
  reportAndExit();
}

const byId = new Map();
for (const c of m.components) {
  if (c && typeof c.id === "string") {
    if (byId.has(c.id)) errors.push(`Duplicate component id: ${c.id}`);
    byId.set(c.id, c);
  }
}

// 2. Per-component checks
for (let i = 0; i < m.components.length; i++) {
  const c = m.components[i];
  const tag = `[${i}] ${c?.type || "?"} (${c?.name || c?.id || "unnamed"})`;

  if (!c || typeof c !== "object") {
    errors.push(`${tag}: component must be an object`);
    continue;
  }
  if (!c.id || !uuidRe.test(c.id)) {
    errors.push(`${tag}: component.id "${c.id}" must be a valid UUID v4`);
  }
  if (!c.type || typeof c.type !== "string") errors.push(`${tag}: missing component.type`);
  if (!c.name || typeof c.name !== "string") errors.push(`${tag}: missing component.name`);

  if (typeof c.data !== "string") {
    errors.push(`${tag}: component.data MUST be a JSON-stringified string (got ${typeof c.data})`);
    continue;
  }

  let d;
  try {
    d = JSON.parse(c.data);
  } catch (err) {
    errors.push(`${tag}: component.data is not valid JSON (${err.message})`);
    continue;
  }

  if (c.dependencies !== undefined) {
    if (!Array.isArray(c.dependencies)) {
      errors.push(`${tag}: dependencies must be an array of { type, id?, name?, required? }`);
    } else {
      for (const dep of c.dependencies) {
        if (typeof dep === "string" || !dep || typeof dep !== "object" || !dep.type) {
          errors.push(`${tag}: dependency must be an object { type, id?, required? }, got ${JSON.stringify(dep)}`);
        } else if (dep.id && !byId.has(dep.id)) {
          errors.push(`${tag}: dangling dependency id "${dep.id}"`);
        }
      }
    }
  }

  if (c.parentId && !byId.has(c.parentId)) {
    errors.push(`${tag}: dangling top-level parentId "${c.parentId}"`);
  }

  // Type-specific checks
  if (c.type === "app") {
    if (d.config && (d.config.layout || d.config.theme)) {
      errors.push(`${tag}: move theme/layout out of data.config to top level of data`);
    }
    if (!d.navigationMenus?.length && !d.layout?.activeMenuId) {
      warnings.push(`${tag}: missing navigationMenus / layout.activeMenuId; menu may not auto-bind to app sidebar`);
    }
    for (const nm of d.navigationMenus || []) {
      if (nm.menuId && !byId.has(nm.menuId)) {
        errors.push(`${tag}: dangling navigationMenus.menuId "${nm.menuId}"`);
      }
    }
  }

  if (c.type === "experience") {
    if (c.parentType !== "app" || !c.parentId) {
      errors.push(`${tag}: experience must set top-level parentType: "app" and parentId: "<app-uuid>"`);
    }
    if (!d.navigationMenus?.length && !d.layout?.activeMenuId) {
      warnings.push(`${tag}: experience missing navigationMenus / layout.activeMenuId`);
    }
  }

  if (c.type === "menu_item") {
    if ((c.parentType !== "menu" && c.parentType !== "menu_item") || !c.parentId) {
      errors.push(`${tag}: menu_item must set top-level parentType ("menu"|"menu_item") and parentId`);
    }
    if (d.entityId && !byId.has(d.entityId)) errors.push(`${tag}: dangling entityId "${d.entityId}"`);
    if (d.defaultViewId && !byId.has(d.defaultViewId)) errors.push(`${tag}: dangling defaultViewId "${d.defaultViewId}"`);
    if (d.queryId && !byId.has(d.queryId)) errors.push(`${tag}: dangling queryId "${d.queryId}"`);
  }

  if (c.type === "entity") {
    const seenFields = new Set();
    for (const f of d.fields || []) {
      if (f.name) {
        if (seenFields.has(f.name)) errors.push(`${tag}: duplicate field "${f.name}"`);
        seenFields.add(f.name);
      }
      if (f.defaultValue !== undefined && typeof f.defaultValue !== "string") {
        errors.push(`${tag}: field "${f.name}" defaultValue must be a string (got ${typeof f.defaultValue})`);
      }
    }
    for (const att of d.attachmentTypes || []) {
      if (!att.id || typeof att.id !== "string") {
        errors.push(`${tag}: attachmentTypes["${att.code || "?"}"] missing required string "id"`);
      }
      if (!att.code || !upperSnakeRe.test(att.code)) {
        errors.push(`${tag}: attachmentTypes.code "${att.code}" must be UPPER_SNAKE_CASE`);
      }
      if (!att.label) {
        errors.push(`${tag}: attachmentTypes["${att.code || "?"}"] missing "label"`);
      }
    }
  }

  if (c.type === "data_form" || c.type === "entity_action") {
    if (c.parentType !== "entity" || !c.parentId) {
      errors.push(`${tag}: must set top-level parentType: "entity" and parentId: "<entity-uuid>"`);
    }
    if (d.entityId && !byId.has(d.entityId)) errors.push(`${tag}: dangling entityId "${d.entityId}"`);
    if (c.type === "entity_action" && d.flowId && !byId.has(d.flowId)) {
      errors.push(`${tag}: dangling flowId "${d.flowId}"`);
    }
  }

  if (c.type === "view") {
    if (!d.label || typeof d.label !== "string") errors.push(`${tag}: view.data.label is required`);
    if (d.sourceKind || d.sourceId) {
      errors.push(`${tag}: use data.source: { kind, id } instead of sourceKind/sourceId`);
    }
    if (!d.source?.kind || !d.source?.id) {
      errors.push(`${tag}: view.data.source { kind, id } is required`);
    } else {
      if (!uuidRe.test(d.source.id)) errors.push(`${tag}: view.data.source.id "${d.source.id}" must be a valid UUID`);
      if (!byId.has(d.source.id)) errors.push(`${tag}: dangling view.data.source.id "${d.source.id}"`);
    }
    if (c.parentType !== "entity" || !c.parentId) {
      warnings.push(`${tag}: recommended to set top-level parentType: "entity" and parentId`);
    }
  }

  if (c.type === "query_builder" && d.storageKind === "builder") {
    if (!Array.isArray(d.select) || d.select.length === 0) {
      errors.push(`${tag}: query_builder.select must contain at least 1 column`);
    } else {
      for (const col of d.select) {
        if (col.kind === "aggregate" && col.fn && !col.aggFn) {
          errors.push(`${tag}: aggregate column "${col.alias || col.columnName}" must use "aggFn" instead of "fn"`);
        }
      }
      if (d.queryType === "list" && d.primarySource?.kind === "entity" && (!d.groupBy || d.groupBy.length === 0)) {
        const hasRecId = d.select.some((x) => x.kind === "column" && (x.columnName || "").toLowerCase() === "recid");
        const hasRecVer = d.select.some((x) => x.kind === "column" && (x.columnName || "").toLowerCase() === "recversion");
        if (!hasRecId || !hasRecVer) {
          warnings.push(`${tag}: list query on entity should include hidden RecId and RecVersion columns for View/Edit/Delete`);
        }
      }
    }
    for (const g of d.groupBy || []) {
      if (typeof g === "string" || !g?.sourceAlias || !g?.columnName) {
        errors.push(`${tag}: groupBy items must be { sourceAlias, columnName } objects (got ${JSON.stringify(g)})`);
      }
    }
    for (const r of d.where?.rules || []) {
      if (!r.left || !r.right) {
        errors.push(`${tag}: where.rules must use DecisionConditionGroupSchema { id, operator, left, right }`);
      }
    }
  }

  if ((c.type === "blueprint_node" || c.type === "blueprint_root_node") && (c.parentType !== "blueprint" || !c.parentId)) {
    errors.push(`${tag}: ${c.type} must set top-level parentType: "blueprint" and parentId`);
  }
}

reportAndExit();

function reportAndExit() {
  console.log(`Validated ${Array.isArray(m?.components) ? m.components.length : 0} components in ${resolved}`);
  if (warnings.length) {
    console.log(`\nWarnings (${warnings.length}):`);
    for (const w of warnings) console.log(`  - ${w}`);
  }
  if (errors.length) {
    console.error(`\nErrors (${errors.length}):`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }
  console.log("\nPASS: 0 schema or binding errors.");
  process.exit(0);
}
