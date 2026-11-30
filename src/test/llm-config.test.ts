import { describe, expect, it } from "vitest";
import {
  emptyLLMConfiguration,
  sanitizeLLMConfiguration,
  validateLLMConfiguration,
} from "@/lib/llm-config";

const LLM = "Large language model";
describe("LLM configuration rules", () => {
  it("is not validated for non-LLM models", () => {
    expect(validateLLMConfiguration("Computer vision", emptyLLMConfiguration())).toEqual({});
  });
  it("requires an access method for LLMs", () => {
    expect(validateLLMConfiguration(LLM, emptyLLMConfiguration()).accessMethod).toBeTruthy();
  });
  it("requires endpoint URL for endpoint access and rejects unsupported schemes", () => {
    const c = { ...emptyLLMConfiguration(), accessMethod: "endpoint" as const };
    expect(validateLLMConfiguration(LLM, c).endpointUrl).toBeTruthy();
    c.endpoint = { ...c.endpoint, url: "ftp://model.id/x" };
    expect(validateLLMConfiguration(LLM, c).endpointUrl).toBeTruthy();
    c.endpoint = { ...c.endpoint, url: "https://api.model.id/v1", modelId: "gpt-4o-mini" };
    c.authorization = { ...c.authorization, confirmed: true };
    expect(validateLLMConfiguration(LLM, c)).toEqual({});
  });
  it("requires the testing authorization checkbox", () => {
    const c = { ...emptyLLMConfiguration(), accessMethod: "endpoint" as const };
    expect(validateLLMConfiguration(LLM, c).authorization).toBeTruthy();
  });
  it("rejects invalid JSON and unsupported placeholders in the body template", () => {
    const c = { ...emptyLLMConfiguration(), accessMethod: "endpoint" as const };
    c.endpoint = { ...c.endpoint, bodyTemplate: '{"x": "{{prompt}}"' };
    expect(validateLLMConfiguration(LLM, c).bodyTemplate).toBeTruthy();
    c.endpoint = { ...c.endpoint, bodyTemplate: '{"x": "{{evil}}", "p": "{{prompt}}"}' };
    expect(validateLLMConfiguration(LLM, c).bodyTemplate).toContain("{{evil}}");
  });
  it("requires both URLs when both methods are selected", () => {
    const e = validateLLMConfiguration(LLM, { ...emptyLLMConfiguration(), accessMethod: "both" });
    expect(e.endpointUrl && e.repositoryUrl).toBeTruthy();
  });
  it("defaults the HTTP method to POST", () => {
    expect(emptyLLMConfiguration().endpoint.method).toBe("POST");
  });
  it("drops stale config for non-LLM models and unselected blocks", () => {
    const c = { ...emptyLLMConfiguration(), accessMethod: "huggingface" as const };
    expect(sanitizeLLMConfiguration("Computer vision", c)).toBeNull();
    expect(sanitizeLLMConfiguration(LLM, c)).not.toHaveProperty("endpoint");
  });
});
