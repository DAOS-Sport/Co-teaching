/* daos-auth-client v0.1.0 */

// src/router.ts
import express from "express";

// ../../node_modules/oauth4webapi/build/index.js
var USER_AGENT;
if (typeof navigator === "undefined" || !navigator.userAgent?.startsWith?.("Mozilla/5.0 ")) {
  const NAME = "oauth4webapi";
  const VERSION = "v3.8.9";
  USER_AGENT = `${NAME}/${VERSION}`;
}
function looseInstanceOf(input, expected) {
  if (input == null) {
    return false;
  }
  try {
    return input instanceof expected || Object.getPrototypeOf(input)[Symbol.toStringTag] === expected.prototype[Symbol.toStringTag];
  } catch {
    return false;
  }
}
var ERR_INVALID_ARG_VALUE = "ERR_INVALID_ARG_VALUE";
var ERR_INVALID_ARG_TYPE = "ERR_INVALID_ARG_TYPE";
function CodedTypeError(message, code, cause) {
  const err = new TypeError(message, { cause });
  Object.assign(err, { code });
  return err;
}
var allowInsecureRequests = Symbol();
var clockSkew = Symbol();
var clockTolerance = Symbol();
var customFetch = Symbol();
var modifyAssertion = Symbol();
var jweDecrypt = Symbol();
var jwksCache = Symbol();
var encoder = new TextEncoder();
var decoder = new TextDecoder();
function buf(input) {
  if (typeof input === "string") {
    return encoder.encode(input);
  }
  return decoder.decode(input);
}
var encodeBase64Url;
if (Uint8Array.prototype.toBase64) {
  encodeBase64Url = (input) => {
    if (input instanceof ArrayBuffer) {
      input = new Uint8Array(input);
    }
    return input.toBase64({ alphabet: "base64url", omitPadding: true });
  };
} else {
  const CHUNK_SIZE = 32768;
  encodeBase64Url = (input) => {
    if (input instanceof ArrayBuffer) {
      input = new Uint8Array(input);
    }
    const arr = [];
    for (let i = 0; i < input.byteLength; i += CHUNK_SIZE) {
      arr.push(String.fromCharCode.apply(null, input.subarray(i, i + CHUNK_SIZE)));
    }
    return btoa(arr.join("")).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
  };
}
var decodeBase64Url;
if (Uint8Array.fromBase64) {
  decodeBase64Url = (input) => {
    try {
      return Uint8Array.fromBase64(input, { alphabet: "base64url" });
    } catch (cause) {
      throw CodedTypeError("The input to be decoded is not correctly encoded.", ERR_INVALID_ARG_VALUE, cause);
    }
  };
} else {
  decodeBase64Url = (input) => {
    try {
      const binary = atob(input.replace(/-/g, "+").replace(/_/g, "/").replace(/\s/g, ""));
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      return bytes;
    } catch (cause) {
      throw CodedTypeError("The input to be decoded is not correctly encoded.", ERR_INVALID_ARG_VALUE, cause);
    }
  };
}
function b64u(input) {
  if (typeof input === "string") {
    return decodeBase64Url(input);
  }
  return encodeBase64Url(input);
}
var UnsupportedOperationError = class extends Error {
  code;
  constructor(message, options) {
    super(message, options);
    this.name = this.constructor.name;
    this.code = UNSUPPORTED_OPERATION;
    Error.captureStackTrace?.(this, this.constructor);
  }
};
var OperationProcessingError = class extends Error {
  code;
  constructor(message, options) {
    super(message, options);
    this.name = this.constructor.name;
    if (options?.code) {
      this.code = options?.code;
    }
    Error.captureStackTrace?.(this, this.constructor);
  }
};
function OPE(message, code, cause) {
  return new OperationProcessingError(message, { code, cause });
}
function isJsonObject(input) {
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    return false;
  }
  return true;
}
function prepareHeaders(input) {
  if (looseInstanceOf(input, Headers)) {
    input = Object.fromEntries(input.entries());
  }
  const headers2 = new Headers(input ?? {});
  if (USER_AGENT && !headers2.has("user-agent")) {
    headers2.set("user-agent", USER_AGENT);
  }
  if (headers2.has("authorization")) {
    throw CodedTypeError('"options.headers" must not include the "authorization" header name', ERR_INVALID_ARG_VALUE);
  }
  return headers2;
}
function signal(url, value) {
  if (value !== void 0) {
    if (typeof value === "function") {
      value = value(url.href);
    }
    if (!(value instanceof AbortSignal)) {
      throw CodedTypeError('"options.signal" must return or be an instance of AbortSignal', ERR_INVALID_ARG_TYPE);
    }
    return value;
  }
  return void 0;
}
function prependWellKnown(url, wellKnown, allowTerminatingSlash = false) {
  if (url.pathname === "/") {
    url.pathname = wellKnown;
  } else {
    const pathname = allowTerminatingSlash ? url.pathname : url.pathname.replace(/\/$/, "");
    url.pathname = `${wellKnown}${pathname}`;
  }
  return url;
}
function appendWellKnown(url, wellKnown) {
  url.pathname = `${url.pathname.replace(/\/$/, "")}/${wellKnown}`;
  return url;
}
async function performDiscovery(input, urlName, transform, options) {
  if (!(input instanceof URL)) {
    throw CodedTypeError(`"${urlName}" must be an instance of URL`, ERR_INVALID_ARG_TYPE);
  }
  checkProtocol(input, options?.[allowInsecureRequests] !== true);
  const url = transform(new URL(input.href));
  const headers2 = prepareHeaders(options?.headers);
  headers2.set("accept", "application/json");
  return (options?.[customFetch] || fetch)(url.href, {
    body: void 0,
    headers: Object.fromEntries(headers2.entries()),
    method: "GET",
    redirect: "manual",
    signal: signal(url, options?.signal)
  });
}
async function discoveryRequest(issuerIdentifier, options) {
  return performDiscovery(issuerIdentifier, "issuerIdentifier", (url) => {
    switch (options?.algorithm) {
      case void 0:
      case "oidc":
        appendWellKnown(url, ".well-known/openid-configuration");
        break;
      case "oauth2":
        prependWellKnown(url, ".well-known/oauth-authorization-server");
        break;
      default:
        throw CodedTypeError('"options.algorithm" must be "oidc" (default), or "oauth2"', ERR_INVALID_ARG_VALUE);
    }
    return url;
  }, options);
}
function assertNumber(input, allow0, it, code, cause) {
  try {
    if (typeof input !== "number" || !Number.isFinite(input)) {
      throw CodedTypeError(`${it} must be a number`, ERR_INVALID_ARG_TYPE, cause);
    }
    if (input > 0)
      return;
    if (allow0) {
      if (input !== 0) {
        throw CodedTypeError(`${it} must be a non-negative number`, ERR_INVALID_ARG_VALUE, cause);
      }
      return;
    }
    throw CodedTypeError(`${it} must be a positive number`, ERR_INVALID_ARG_VALUE, cause);
  } catch (err) {
    if (code) {
      throw OPE(err.message, code, cause);
    }
    throw err;
  }
}
function assertString(input, it, code, cause) {
  try {
    if (typeof input !== "string") {
      throw CodedTypeError(`${it} must be a string`, ERR_INVALID_ARG_TYPE, cause);
    }
    if (input.length === 0) {
      throw CodedTypeError(`${it} must not be empty`, ERR_INVALID_ARG_VALUE, cause);
    }
  } catch (err) {
    if (code) {
      throw OPE(err.message, code, cause);
    }
    throw err;
  }
}
async function processDiscoveryResponse(expectedIssuerIdentifier, response) {
  const expected = expectedIssuerIdentifier;
  if (!(expected instanceof URL) && expected !== _nodiscoverycheck) {
    throw CodedTypeError('"expectedIssuerIdentifier" must be an instance of URL', ERR_INVALID_ARG_TYPE);
  }
  if (!looseInstanceOf(response, Response)) {
    throw CodedTypeError('"response" must be an instance of Response', ERR_INVALID_ARG_TYPE);
  }
  if (response.status !== 200) {
    throw OPE('"response" is not a conform Authorization Server Metadata response (unexpected HTTP status code)', RESPONSE_IS_NOT_CONFORM, response);
  }
  assertReadableResponse(response);
  const json = await getResponseJsonBody(response);
  assertString(json.issuer, '"response" body "issuer" property', INVALID_RESPONSE, { body: json });
  if (expected !== _nodiscoverycheck && new URL(json.issuer).href !== expected.href) {
    throw OPE('"response" body "issuer" property does not match the expected value', JSON_ATTRIBUTE_COMPARISON, { expected: expected.href, body: json, attribute: "issuer" });
  }
  return json;
}
function assertApplicationJson(response) {
  assertContentType(response, "application/json");
}
function notJson(response, ...types) {
  let msg = '"response" content-type must be ';
  if (types.length > 2) {
    const last = types.pop();
    msg += `${types.join(", ")}, or ${last}`;
  } else if (types.length === 2) {
    msg += `${types[0]} or ${types[1]}`;
  } else {
    msg += types[0];
  }
  return OPE(msg, RESPONSE_IS_NOT_JSON, response);
}
function assertContentType(response, contentType) {
  if (getContentType(response) !== contentType) {
    throw notJson(response, contentType);
  }
}
function randomBytes() {
  return b64u(crypto.getRandomValues(new Uint8Array(32)));
}
function generateRandomCodeVerifier() {
  return randomBytes();
}
function generateRandomState() {
  return randomBytes();
}
async function calculatePKCECodeChallenge(codeVerifier) {
  assertString(codeVerifier, "codeVerifier");
  return b64u(await crypto.subtle.digest("SHA-256", buf(codeVerifier)));
}
function getClockSkew(client) {
  const skew = client?.[clockSkew];
  return typeof skew === "number" && Number.isFinite(skew) ? skew : 0;
}
function getClockTolerance(client) {
  const tolerance = client?.[clockTolerance];
  return typeof tolerance === "number" && Number.isFinite(tolerance) && Math.sign(tolerance) !== -1 ? tolerance : 30;
}
function epochTime() {
  return Math.floor(Date.now() / 1e3);
}
function assertAs(as) {
  if (typeof as !== "object" || as === null) {
    throw CodedTypeError('"as" must be an object', ERR_INVALID_ARG_TYPE);
  }
  assertString(as.issuer, '"as.issuer"');
}
function assertClient(client) {
  if (typeof client !== "object" || client === null) {
    throw CodedTypeError('"client" must be an object', ERR_INVALID_ARG_TYPE);
  }
  assertString(client.client_id, '"client.client_id"');
}
function formUrlEncode(token) {
  return encodeURIComponent(token).replace(/(?:[-_.!~*'()]|%20)/g, (substring) => {
    switch (substring) {
      case "-":
      case "_":
      case ".":
      case "!":
      case "~":
      case "*":
      case "'":
      case "(":
      case ")":
        return `%${substring.charCodeAt(0).toString(16).toUpperCase()}`;
      case "%20":
        return "+";
      default:
        throw new Error();
    }
  });
}
function ClientSecretPost(clientSecret) {
  assertString(clientSecret, '"clientSecret"');
  return (_as, client, body, _headers) => {
    body.set("client_id", client.client_id);
    body.set("client_secret", clientSecret);
  };
}
function ClientSecretBasic(clientSecret) {
  assertString(clientSecret, '"clientSecret"');
  return (_as, client, _body, headers2) => {
    const username = formUrlEncode(client.client_id);
    const password = formUrlEncode(clientSecret);
    const credentials = btoa(`${username}:${password}`);
    headers2.set("authorization", `Basic ${credentials}`);
  };
}
function None() {
  return (_as, client, body, _headers) => {
    body.set("client_id", client.client_id);
  };
}
var URLParse = URL.parse ? (url, base) => URL.parse(url, base) : (url, base) => {
  try {
    return new URL(url, base);
  } catch {
    return null;
  }
};
function checkProtocol(url, enforceHttps) {
  if (enforceHttps && url.protocol !== "https:") {
    throw OPE("only requests to HTTPS are allowed", HTTP_REQUEST_FORBIDDEN, url);
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw OPE("only HTTP and HTTPS requests are allowed", REQUEST_PROTOCOL_FORBIDDEN, url);
  }
}
function validateEndpoint(value, endpoint, useMtlsAlias, enforceHttps) {
  let url;
  if (typeof value !== "string" || !(url = URLParse(value))) {
    throw OPE(`authorization server metadata does not contain a valid ${useMtlsAlias ? `"as.mtls_endpoint_aliases.${endpoint}"` : `"as.${endpoint}"`}`, value === void 0 ? MISSING_SERVER_METADATA : INVALID_SERVER_METADATA, { attribute: useMtlsAlias ? `mtls_endpoint_aliases.${endpoint}` : endpoint });
  }
  checkProtocol(url, enforceHttps);
  return url;
}
function resolveEndpoint(as, endpoint, useMtlsAlias, enforceHttps) {
  if (useMtlsAlias && as.mtls_endpoint_aliases && endpoint in as.mtls_endpoint_aliases) {
    return validateEndpoint(as.mtls_endpoint_aliases[endpoint], endpoint, useMtlsAlias, enforceHttps);
  }
  return validateEndpoint(as[endpoint], endpoint, useMtlsAlias, enforceHttps);
}
function isDPoPNonceError(err) {
  if (err instanceof WWWAuthenticateChallengeError) {
    return err.cause.some((challenge) => challenge.scheme === "dpop" && challenge.parameters.error === "use_dpop_nonce");
  }
  if (err instanceof ResponseBodyError) {
    return err.error === "use_dpop_nonce";
  }
  return false;
}
var ResponseBodyError = class extends Error {
  cause;
  code;
  error;
  status;
  error_description;
  response;
  constructor(message, options) {
    super(message, options);
    this.name = this.constructor.name;
    this.code = RESPONSE_BODY_ERROR;
    this.cause = options.cause;
    this.error = options.cause.error;
    this.status = options.response.status;
    this.error_description = options.cause.error_description;
    Object.defineProperty(this, "response", { enumerable: false, value: options.response });
    Error.captureStackTrace?.(this, this.constructor);
  }
};
var AuthorizationResponseError = class extends Error {
  cause;
  code;
  error;
  error_description;
  constructor(message, options) {
    super(message, options);
    this.name = this.constructor.name;
    this.code = AUTHORIZATION_RESPONSE_ERROR;
    this.cause = options.cause;
    this.error = options.cause.get("error");
    this.error_description = options.cause.get("error_description") ?? void 0;
    Error.captureStackTrace?.(this, this.constructor);
  }
};
var WWWAuthenticateChallengeError = class extends Error {
  cause;
  code;
  response;
  status;
  constructor(message, options) {
    super(message, options);
    this.name = this.constructor.name;
    this.code = WWW_AUTHENTICATE_CHALLENGE;
    this.cause = options.cause;
    this.status = options.response.status;
    this.response = options.response;
    Object.defineProperty(this, "response", { enumerable: false });
    Error.captureStackTrace?.(this, this.constructor);
  }
};
var tokenMatch = "[a-zA-Z0-9!#$%&\\'\\*\\+\\-\\.\\^_`\\|~]+";
var token68Match = "[a-zA-Z0-9\\-\\._\\~\\+\\/]+={0,2}";
var quotedMatch = '"((?:[^"\\\\]|\\\\[\\s\\S])*)"';
var quotedParamMatcher = "(" + tokenMatch + ")\\s*=\\s*" + quotedMatch;
var paramMatcher = "(" + tokenMatch + ")\\s*=\\s*(" + tokenMatch + ")";
var schemeRE = new RegExp("^[,\\s]*(" + tokenMatch + ")");
var quotedParamRE = new RegExp("^[,\\s]*" + quotedParamMatcher + "[,\\s]*(.*)");
var unquotedParamRE = new RegExp("^[,\\s]*" + paramMatcher + "[,\\s]*(.*)");
var token68ParamRE = new RegExp("^(" + token68Match + ")(?:$|[,\\s])(.*)");
function parseWwwAuthenticateChallenges(response) {
  if (!looseInstanceOf(response, Response)) {
    throw CodedTypeError('"response" must be an instance of Response', ERR_INVALID_ARG_TYPE);
  }
  const header = response.headers.get("www-authenticate");
  if (header === null) {
    return void 0;
  }
  const challenges = [];
  let rest = header;
  while (rest) {
    let match = rest.match(schemeRE);
    const scheme = match?.["1"].toLowerCase();
    if (!scheme) {
      if (/^[, \t]+$/.test(rest)) {
        break;
      }
      return void 0;
    }
    const afterScheme = rest.substring(match[0].length);
    if (afterScheme && !afterScheme.match(/^[\s,]/)) {
      return void 0;
    }
    const spaceMatch = afterScheme.match(/^\s+(.*)$/);
    const hasParameters = !!spaceMatch;
    rest = spaceMatch ? spaceMatch[1] : void 0;
    const parameters = {};
    let token68;
    if (hasParameters) {
      while (rest) {
        let key;
        let value;
        if (match = rest.match(quotedParamRE)) {
          ;
          [, key, value, rest] = match;
          if (value.includes("\\")) {
            value = value.replace(/\\([\s\S])/g, "$1");
          }
          parameters[key.toLowerCase()] = value;
          continue;
        }
        if (match = rest.match(unquotedParamRE)) {
          ;
          [, key, value, rest] = match;
          parameters[key.toLowerCase()] = value;
          continue;
        }
        if (rest.startsWith(",")) {
          break;
        }
        if (match = rest.match(token68ParamRE)) {
          if (Object.keys(parameters).length) {
            break;
          }
          ;
          [, token68, rest] = match;
          break;
        }
        return void 0;
      }
    } else {
      rest = afterScheme || void 0;
    }
    const challenge = { scheme, parameters };
    if (token68) {
      challenge.token68 = token68;
    }
    challenges.push(challenge);
  }
  if (!challenges.length) {
    return void 0;
  }
  return challenges;
}
async function parseOAuthResponseErrorBody(response) {
  if (response.status > 399 && response.status < 500) {
    assertReadableResponse(response);
    assertApplicationJson(response);
    try {
      const json = await response.clone().json();
      if (isJsonObject(json) && typeof json.error === "string" && json.error.length) {
        return json;
      }
    } catch {
    }
  }
  return void 0;
}
async function checkOAuthBodyError(response, expected, label) {
  if (response.status !== expected) {
    checkAuthenticationChallenges(response);
    let err;
    if (err = await parseOAuthResponseErrorBody(response)) {
      await response.body?.cancel();
      throw new ResponseBodyError("server responded with an error in the response body", {
        cause: err,
        response
      });
    }
    throw OPE(`"response" is not a conform ${label} response (unexpected HTTP status code)`, RESPONSE_IS_NOT_CONFORM, response);
  }
}
function assertDPoP(option) {
  if (!branded.has(option)) {
    throw CodedTypeError('"options.DPoP" is not a valid DPoPHandle', ERR_INVALID_ARG_VALUE);
  }
}
var skipSubjectCheck = Symbol();
function getContentType(input) {
  return input.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
}
async function authenticatedRequest(as, client, clientAuthentication, url, body, headers2, options) {
  await clientAuthentication(as, client, body, headers2);
  headers2.set("content-type", "application/x-www-form-urlencoded;charset=UTF-8");
  return (options?.[customFetch] || fetch)(url.href, {
    body,
    headers: Object.fromEntries(headers2.entries()),
    method: "POST",
    redirect: "manual",
    signal: signal(url, options?.signal)
  });
}
async function tokenEndpointRequest(as, client, clientAuthentication, grantType, parameters, options) {
  const url = resolveEndpoint(as, "token_endpoint", client.use_mtls_endpoint_aliases, options?.[allowInsecureRequests] !== true);
  parameters.set("grant_type", grantType);
  const headers2 = prepareHeaders(options?.headers);
  headers2.set("accept", "application/json");
  if (options?.DPoP !== void 0) {
    assertDPoP(options.DPoP);
    await options.DPoP.addProof(url, headers2, "POST");
  }
  const response = await authenticatedRequest(as, client, clientAuthentication, url, parameters, headers2, options);
  options?.DPoP?.cacheNonce(response, url);
  return response;
}
var idTokenClaims = /* @__PURE__ */ new WeakMap();
var jwtRefs = /* @__PURE__ */ new WeakMap();
function getValidatedIdTokenClaims(ref) {
  if (!ref.id_token) {
    return void 0;
  }
  const claims = idTokenClaims.get(ref);
  if (!claims) {
    throw CodedTypeError('"ref" was already garbage collected or did not resolve from the proper sources', ERR_INVALID_ARG_VALUE);
  }
  return claims;
}
async function processGenericAccessTokenResponse(as, client, response, additionalRequiredIdTokenClaims, decryptFn, recognizedTokenTypes) {
  assertAs(as);
  assertClient(client);
  if (!looseInstanceOf(response, Response)) {
    throw CodedTypeError('"response" must be an instance of Response', ERR_INVALID_ARG_TYPE);
  }
  await checkOAuthBodyError(response, 200, "Token Endpoint");
  assertReadableResponse(response);
  const json = await getResponseJsonBody(response);
  assertString(json.access_token, '"response" body "access_token" property', INVALID_RESPONSE, {
    body: json
  });
  assertString(json.token_type, '"response" body "token_type" property', INVALID_RESPONSE, {
    body: json
  });
  json.token_type = json.token_type.toLowerCase();
  if (json.expires_in !== void 0) {
    let expiresIn = typeof json.expires_in !== "number" ? parseFloat(json.expires_in) : json.expires_in;
    assertNumber(expiresIn, true, '"response" body "expires_in" property', INVALID_RESPONSE, {
      body: json
    });
    json.expires_in = expiresIn;
  }
  if (json.refresh_token !== void 0) {
    assertString(json.refresh_token, '"response" body "refresh_token" property', INVALID_RESPONSE, {
      body: json
    });
  }
  if (json.scope !== void 0 && typeof json.scope !== "string") {
    throw OPE('"response" body "scope" property must be a string', INVALID_RESPONSE, { body: json });
  }
  if (json.id_token !== void 0) {
    assertString(json.id_token, '"response" body "id_token" property', INVALID_RESPONSE, {
      body: json
    });
    const requiredClaims = [];
    if (client.require_auth_time === true) {
      requiredClaims.push("auth_time");
    }
    if (client.default_max_age !== void 0) {
      assertNumber(client.default_max_age, true, '"client.default_max_age"');
      requiredClaims.push("auth_time");
    }
    if (additionalRequiredIdTokenClaims?.length) {
      requiredClaims.push(...additionalRequiredIdTokenClaims);
    }
    const { claims, jwt } = await validateIdTokenClaims(as, client, json.id_token, requiredClaims, decryptFn);
    validateIdTokenAuthorizedParty(client, claims);
    validateIdTokenAuthTimeClaim(claims);
    jwtRefs.set(response, jwt);
    idTokenClaims.set(json, claims);
  }
  if (recognizedTokenTypes?.[json.token_type] !== void 0) {
    recognizedTokenTypes[json.token_type](response, json);
  } else if (json.token_type !== "dpop" && json.token_type !== "bearer") {
    throw new UnsupportedOperationError("unsupported `token_type` value", { cause: { body: json } });
  }
  return json;
}
function checkAuthenticationChallenges(response) {
  let challenges;
  if (challenges = parseWwwAuthenticateChallenges(response)) {
    throw new WWWAuthenticateChallengeError("server responded with a challenge in the WWW-Authenticate HTTP Header", { cause: challenges, response });
  }
}
function validateAudience(expected, result) {
  if (Array.isArray(result.claims.aud)) {
    if (!result.claims.aud.includes(expected)) {
      throw OPE('unexpected JWT "aud" (audience) claim value', JWT_CLAIM_COMPARISON, {
        expected,
        claims: result.claims,
        claim: "aud"
      });
    }
  } else if (result.claims.aud !== expected) {
    throw OPE('unexpected JWT "aud" (audience) claim value', JWT_CLAIM_COMPARISON, {
      expected,
      claims: result.claims,
      claim: "aud"
    });
  }
  return result;
}
function validateIssuer(as, result) {
  const expected = as[_expectedIssuer]?.(result) ?? as.issuer;
  if (result.claims.iss !== expected) {
    throw OPE('unexpected JWT "iss" (issuer) claim value', JWT_CLAIM_COMPARISON, {
      expected,
      claims: result.claims,
      claim: "iss"
    });
  }
  return result;
}
var branded = /* @__PURE__ */ new WeakSet();
function brand(searchParams) {
  branded.add(searchParams);
  return searchParams;
}
var nopkce = Symbol();
async function authorizationCodeGrantRequest(as, client, clientAuthentication, callbackParameters, redirectUri, codeVerifier, options) {
  assertAs(as);
  assertClient(client);
  if (!branded.has(callbackParameters)) {
    throw CodedTypeError('"callbackParameters" must be an instance of URLSearchParams obtained from "validateAuthResponse()", or "validateJwtAuthResponse()', ERR_INVALID_ARG_VALUE);
  }
  assertString(redirectUri, '"redirectUri"');
  const code = getURLSearchParameter(callbackParameters, "code");
  if (!code) {
    throw OPE('no authorization code in "callbackParameters"', INVALID_RESPONSE);
  }
  const parameters = new URLSearchParams(options?.additionalParameters);
  parameters.set("redirect_uri", redirectUri);
  parameters.set("code", code);
  if (codeVerifier !== nopkce) {
    assertString(codeVerifier, '"codeVerifier"');
    parameters.set("code_verifier", codeVerifier);
  }
  return tokenEndpointRequest(as, client, clientAuthentication, "authorization_code", parameters, options);
}
var jwtClaimNames = {
  aud: "audience",
  c_hash: "code hash",
  client_id: "client id",
  exp: "expiration time",
  iat: "issued at",
  iss: "issuer",
  jti: "jwt id",
  nonce: "nonce",
  s_hash: "state hash",
  sub: "subject",
  ath: "access token hash",
  htm: "http method",
  htu: "http uri",
  cnf: "confirmation",
  auth_time: "authentication time"
};
function validatePresence(required, result) {
  for (const claim of required) {
    if (result.claims[claim] === void 0) {
      throw OPE(`JWT "${claim}" (${jwtClaimNames[claim]}) claim missing`, INVALID_RESPONSE, {
        claims: result.claims
      });
    }
  }
  return result;
}
function validateStringClaim(claim, result) {
  if (typeof result.claims[claim] !== "string") {
    throw OPE(`unexpected JWT "${claim}" (${jwtClaimNames[claim]}) claim type`, INVALID_RESPONSE, {
      claims: result.claims
    });
  }
  return result;
}
function validateIdTokenClaims(as, client, idToken, requiredClaims, decryptFn) {
  return validateJwt(idToken, checkSigningAlgorithm.bind(void 0, client.id_token_signed_response_alg, as.id_token_signing_alg_values_supported, "RS256"), getClockSkew(client), getClockTolerance(client), decryptFn).then(validatePresence.bind(void 0, ["aud", "exp", "iat", "iss", "sub", ...requiredClaims])).then(validateIssuer.bind(void 0, as)).then(validateAudience.bind(void 0, client.client_id)).then(validateStringClaim.bind(void 0, "sub"));
}
function resolveIdTokenMaxAge(client, maxAge) {
  if (maxAge === skipAuthTimeCheck) {
    return maxAge;
  }
  const fromClient = maxAge === void 0;
  if (fromClient) {
    maxAge = client.default_max_age;
  }
  if (maxAge === void 0) {
    return skipAuthTimeCheck;
  }
  assertNumber(maxAge, true, fromClient ? '"client.default_max_age"' : '"maxAge" argument');
  return maxAge;
}
function validateIdTokenAuthTimeClaim(claims) {
  if (claims.auth_time !== void 0) {
    assertNumber(claims.auth_time, true, 'ID Token "auth_time" (authentication time)', INVALID_RESPONSE, { claims });
  }
}
function validateIdTokenAuthTime(client, claims, maxAge) {
  if (maxAge === skipAuthTimeCheck) {
    return;
  }
  const now = epochTime() + getClockSkew(client);
  const tolerance = getClockTolerance(client);
  if (claims.auth_time + maxAge < now - tolerance) {
    throw OPE("too much time has elapsed since the last End-User authentication", JWT_TIMESTAMP_CHECK, { claims, now, tolerance, claim: "auth_time" });
  }
}
function validateIdTokenNonce(claims, expectedNonce) {
  const expected = expectedNonce === expectNoNonce ? void 0 : expectedNonce;
  if (claims.nonce !== expected) {
    throw OPE('unexpected ID Token "nonce" claim value', JWT_CLAIM_COMPARISON, {
      expected,
      claims,
      claim: "nonce"
    });
  }
}
function validateIdTokenAuthorizedParty(client, claims) {
  if (Array.isArray(claims.aud) && claims.aud.length !== 1) {
    if (claims.azp === void 0) {
      throw OPE('ID Token "aud" (audience) claim includes additional untrusted audiences', JWT_CLAIM_COMPARISON, { claims, claim: "aud" });
    }
    if (claims.azp !== client.client_id) {
      throw OPE('unexpected ID Token "azp" (authorized party) claim value', JWT_CLAIM_COMPARISON, {
        expected: client.client_id,
        claims,
        claim: "azp"
      });
    }
  }
}
var expectNoNonce = Symbol();
var skipAuthTimeCheck = Symbol();
async function processAuthorizationCodeResponse(as, client, response, options) {
  if (typeof options?.expectedNonce === "string" || typeof options?.maxAge === "number" || options?.requireIdToken) {
    return processAuthorizationCodeOpenIDResponse(as, client, response, options.expectedNonce, options.maxAge, options[jweDecrypt], options.recognizedTokenTypes);
  }
  return processAuthorizationCodeOAuth2Response(as, client, response, options?.maxAge, options?.[jweDecrypt], options?.recognizedTokenTypes);
}
async function processAuthorizationCodeOpenIDResponse(as, client, response, expectedNonce, maxAge, decryptFn, recognizedTokenTypes) {
  const additionalRequiredClaims = [];
  switch (expectedNonce) {
    case void 0:
      expectedNonce = expectNoNonce;
      break;
    case expectNoNonce:
      break;
    default:
      assertString(expectedNonce, '"expectedNonce" argument');
      additionalRequiredClaims.push("nonce");
  }
  maxAge = resolveIdTokenMaxAge(client, maxAge);
  if (maxAge !== skipAuthTimeCheck) {
    additionalRequiredClaims.push("auth_time");
  }
  const result = await processGenericAccessTokenResponse(as, client, response, additionalRequiredClaims, decryptFn, recognizedTokenTypes);
  assertString(result.id_token, '"response" body "id_token" property', INVALID_RESPONSE, {
    body: result
  });
  const claims = getValidatedIdTokenClaims(result);
  validateIdTokenAuthTime(client, claims, maxAge);
  validateIdTokenNonce(claims, expectedNonce);
  return result;
}
async function processAuthorizationCodeOAuth2Response(as, client, response, maxAge, decryptFn, recognizedTokenTypes) {
  const result = await processGenericAccessTokenResponse(as, client, response, void 0, decryptFn, recognizedTokenTypes);
  const claims = getValidatedIdTokenClaims(result);
  if (claims) {
    validateIdTokenAuthTime(client, claims, resolveIdTokenMaxAge(client, maxAge));
    validateIdTokenNonce(claims, expectNoNonce);
  }
  return result;
}
var WWW_AUTHENTICATE_CHALLENGE = "OAUTH_WWW_AUTHENTICATE_CHALLENGE";
var RESPONSE_BODY_ERROR = "OAUTH_RESPONSE_BODY_ERROR";
var UNSUPPORTED_OPERATION = "OAUTH_UNSUPPORTED_OPERATION";
var AUTHORIZATION_RESPONSE_ERROR = "OAUTH_AUTHORIZATION_RESPONSE_ERROR";
var PARSE_ERROR = "OAUTH_PARSE_ERROR";
var INVALID_RESPONSE = "OAUTH_INVALID_RESPONSE";
var RESPONSE_IS_NOT_JSON = "OAUTH_RESPONSE_IS_NOT_JSON";
var RESPONSE_IS_NOT_CONFORM = "OAUTH_RESPONSE_IS_NOT_CONFORM";
var HTTP_REQUEST_FORBIDDEN = "OAUTH_HTTP_REQUEST_FORBIDDEN";
var REQUEST_PROTOCOL_FORBIDDEN = "OAUTH_REQUEST_PROTOCOL_FORBIDDEN";
var JWT_TIMESTAMP_CHECK = "OAUTH_JWT_TIMESTAMP_CHECK_FAILED";
var JWT_CLAIM_COMPARISON = "OAUTH_JWT_CLAIM_COMPARISON_FAILED";
var JSON_ATTRIBUTE_COMPARISON = "OAUTH_JSON_ATTRIBUTE_COMPARISON_FAILED";
var MISSING_SERVER_METADATA = "OAUTH_MISSING_SERVER_METADATA";
var INVALID_SERVER_METADATA = "OAUTH_INVALID_SERVER_METADATA";
function assertReadableResponse(response) {
  if (response.bodyUsed) {
    throw CodedTypeError('"response" body has been used already', ERR_INVALID_ARG_VALUE);
  }
}
async function validateJwt(jws, checkAlg, clockSkew2, clockTolerance2, decryptJwt) {
  let { 0: protectedHeader, 1: payload, length } = jws.split(".");
  if (length === 5) {
    if (decryptJwt !== void 0) {
      jws = await decryptJwt(jws);
      ({ 0: protectedHeader, 1: payload, length } = jws.split("."));
    } else {
      throw new UnsupportedOperationError("JWE decryption is not configured", { cause: jws });
    }
  }
  if (length !== 3) {
    throw OPE("Invalid JWT", INVALID_RESPONSE, jws);
  }
  let header;
  try {
    header = JSON.parse(buf(b64u(protectedHeader)));
  } catch (cause) {
    throw OPE("failed to parse JWT Header body as base64url encoded JSON", PARSE_ERROR, cause);
  }
  if (!isJsonObject(header)) {
    throw OPE("JWT Header must be a top level object", INVALID_RESPONSE, jws);
  }
  checkAlg(header);
  if (header.crit !== void 0) {
    throw new UnsupportedOperationError('no JWT "crit" header parameter extensions are supported', {
      cause: { header }
    });
  }
  let claims;
  try {
    claims = JSON.parse(buf(b64u(payload)));
  } catch (cause) {
    throw OPE("failed to parse JWT Payload body as base64url encoded JSON", PARSE_ERROR, cause);
  }
  if (!isJsonObject(claims)) {
    throw OPE("JWT Payload must be a top level object", INVALID_RESPONSE, jws);
  }
  const now = epochTime() + clockSkew2;
  if (claims.exp !== void 0) {
    if (typeof claims.exp !== "number") {
      throw OPE('unexpected JWT "exp" (expiration time) claim type', INVALID_RESPONSE, { claims });
    }
    if (claims.exp <= now - clockTolerance2) {
      throw OPE('unexpected JWT "exp" (expiration time) claim value, expiration is past current timestamp', JWT_TIMESTAMP_CHECK, { claims, now, tolerance: clockTolerance2, claim: "exp" });
    }
  }
  if (claims.iat !== void 0) {
    if (typeof claims.iat !== "number") {
      throw OPE('unexpected JWT "iat" (issued at) claim type', INVALID_RESPONSE, { claims });
    }
  }
  if (claims.iss !== void 0) {
    if (typeof claims.iss !== "string") {
      throw OPE('unexpected JWT "iss" (issuer) claim type', INVALID_RESPONSE, { claims });
    }
  }
  if (claims.nbf !== void 0) {
    if (typeof claims.nbf !== "number") {
      throw OPE('unexpected JWT "nbf" (not before) claim type', INVALID_RESPONSE, { claims });
    }
    if (claims.nbf > now + clockTolerance2) {
      throw OPE('unexpected JWT "nbf" (not before) claim value', JWT_TIMESTAMP_CHECK, {
        claims,
        now,
        tolerance: clockTolerance2,
        claim: "nbf"
      });
    }
  }
  if (claims.aud !== void 0) {
    if (typeof claims.aud !== "string" && !Array.isArray(claims.aud)) {
      throw OPE('unexpected JWT "aud" (audience) claim type', INVALID_RESPONSE, { claims });
    }
  }
  return { header, claims, jwt: jws };
}
async function consumeStream(request) {
  if (request.bodyUsed) {
    throw CodedTypeError("form_post Request instances must contain a readable body", ERR_INVALID_ARG_VALUE, { cause: request });
  }
  return request.text();
}
async function formPostResponse(request) {
  if (request.method !== "POST") {
    throw CodedTypeError("form_post responses are expected to use the POST method", ERR_INVALID_ARG_VALUE, { cause: request });
  }
  if (getContentType(request) !== "application/x-www-form-urlencoded") {
    throw CodedTypeError("form_post responses are expected to use the application/x-www-form-urlencoded content-type", ERR_INVALID_ARG_VALUE, { cause: request });
  }
  return consumeStream(request);
}
function checkSigningAlgorithm(client, issuer, fallback, header) {
  if (client !== void 0) {
    if (typeof client === "string" ? header.alg !== client : !client.includes(header.alg)) {
      throw OPE('unexpected JWT "alg" header parameter', INVALID_RESPONSE, {
        header,
        expected: client,
        reason: "client configuration"
      });
    }
    return;
  }
  if (Array.isArray(issuer)) {
    if (!issuer.includes(header.alg)) {
      throw OPE('unexpected JWT "alg" header parameter', INVALID_RESPONSE, {
        header,
        expected: issuer,
        reason: "authorization server metadata"
      });
    }
    return;
  }
  if (fallback !== void 0) {
    if (typeof fallback === "string" ? header.alg !== fallback : typeof fallback === "function" ? !fallback(header.alg) : !fallback.includes(header.alg)) {
      throw OPE('unexpected JWT "alg" header parameter', INVALID_RESPONSE, {
        header,
        expected: fallback,
        reason: "default value"
      });
    }
    return;
  }
  throw OPE('missing client or server configuration to verify used JWT "alg" header parameter', void 0, { client, issuer, fallback });
}
function getURLSearchParameter(parameters, name) {
  const { 0: value, length } = parameters.getAll(name);
  if (length > 1) {
    throw OPE(`"${name}" parameter must be provided only once`, INVALID_RESPONSE);
  }
  return value;
}
var skipStateCheck = Symbol();
var expectNoState = Symbol();
function validateAuthResponse(as, client, parameters, expectedState) {
  assertAs(as);
  assertClient(client);
  if (parameters instanceof URL) {
    parameters = parameters.searchParams;
  }
  if (!(parameters instanceof URLSearchParams)) {
    throw CodedTypeError('"parameters" must be an instance of URLSearchParams, or URL', ERR_INVALID_ARG_TYPE);
  }
  if (getURLSearchParameter(parameters, "response")) {
    throw OPE('"parameters" contains a JARM response, use validateJwtAuthResponse() instead of validateAuthResponse()', INVALID_RESPONSE, { parameters });
  }
  const iss = getURLSearchParameter(parameters, "iss");
  const state = getURLSearchParameter(parameters, "state");
  if (!iss && as.authorization_response_iss_parameter_supported) {
    throw OPE('response parameter "iss" (issuer) missing', INVALID_RESPONSE, { parameters });
  }
  if (iss && iss !== as.issuer) {
    throw OPE('unexpected "iss" (issuer) response parameter value', INVALID_RESPONSE, {
      expected: as.issuer,
      parameters
    });
  }
  switch (expectedState) {
    case void 0:
    case expectNoState:
      if (state !== void 0) {
        throw OPE('unexpected "state" response parameter encountered', INVALID_RESPONSE, {
          expected: void 0,
          parameters
        });
      }
      break;
    case skipStateCheck:
      break;
    default:
      assertString(expectedState, '"expectedState" argument');
      if (state !== expectedState) {
        throw OPE(state === void 0 ? 'response parameter "state" missing' : 'unexpected "state" response parameter value', INVALID_RESPONSE, { expected: expectedState, parameters });
      }
  }
  const error = getURLSearchParameter(parameters, "error");
  if (error) {
    throw new AuthorizationResponseError("authorization response from the server is an error", {
      cause: parameters
    });
  }
  const id_token = getURLSearchParameter(parameters, "id_token");
  const token = getURLSearchParameter(parameters, "token");
  if (id_token !== void 0 || token !== void 0) {
    throw new UnsupportedOperationError("implicit and hybrid flows are not supported");
  }
  return brand(new URLSearchParams(parameters));
}
async function getResponseJsonBody(response, check = assertApplicationJson) {
  let json;
  try {
    json = await response.json();
  } catch (cause) {
    check(response);
    throw OPE('failed to parse "response" body as JSON', PARSE_ERROR, cause);
  }
  if (!isJsonObject(json)) {
    throw OPE('"response" body must be a top level object', INVALID_RESPONSE, { body: json });
  }
  return json;
}
var _nodiscoverycheck = Symbol();
var _expectedIssuer = Symbol();

// ../../node_modules/openid-client/build/index.js
var headers;
var USER_AGENT2;
if (typeof navigator === "undefined" || !navigator.userAgent?.startsWith?.("Mozilla/5.0 ")) {
  const NAME = "openid-client";
  const VERSION = "v6.9.1";
  USER_AGENT2 = `${NAME}/${VERSION}`;
  headers = { "user-agent": USER_AGENT2 };
}
var int = (config) => {
  return props.get(config);
};
var props;
function ClientSecretPost2(clientSecret) {
  if (clientSecret !== void 0) {
    return ClientSecretPost(clientSecret);
  }
  const cache = /* @__PURE__ */ new WeakMap();
  return (as, client, body, headers2) => {
    let auth;
    if (!(auth = cache.get(client))) {
      assertString2(client.client_secret, '"metadata.client_secret"');
      auth = ClientSecretPost(client.client_secret);
      cache.set(client, auth);
    }
    return auth(as, client, body, headers2);
  };
}
function assertString2(input, it) {
  if (typeof input !== "string") {
    throw CodedTypeError2(`${it} must be a string`, ERR_INVALID_ARG_TYPE2);
  }
  if (input.length === 0) {
    throw CodedTypeError2(`${it} must not be empty`, ERR_INVALID_ARG_VALUE2);
  }
}
function ClientSecretBasic2(clientSecret) {
  if (clientSecret !== void 0) {
    return ClientSecretBasic(clientSecret);
  }
  const cache = /* @__PURE__ */ new WeakMap();
  return (as, client, body, headers2) => {
    let auth;
    if (!(auth = cache.get(client))) {
      assertString2(client.client_secret, '"metadata.client_secret"');
      auth = ClientSecretBasic(client.client_secret);
      cache.set(client, auth);
    }
    return auth(as, client, body, headers2);
  };
}
function None2() {
  return None();
}
var customFetch2 = customFetch;
var ERR_INVALID_ARG_VALUE2 = "ERR_INVALID_ARG_VALUE";
var ERR_INVALID_ARG_TYPE2 = "ERR_INVALID_ARG_TYPE";
function CodedTypeError2(message, code, cause) {
  const err = new TypeError(message, { cause });
  Object.assign(err, { code });
  return err;
}
function calculatePKCECodeChallenge2(codeVerifier) {
  return calculatePKCECodeChallenge(codeVerifier);
}
function randomPKCECodeVerifier() {
  return generateRandomCodeVerifier();
}
function randomState() {
  return generateRandomState();
}
var ClientError = class extends Error {
  code;
  constructor(message, options) {
    super(message, options);
    this.name = this.constructor.name;
    this.code = options?.code;
    Error.captureStackTrace?.(this, this.constructor);
  }
};
var decoder2 = new TextDecoder();
function e(msg, cause, code) {
  return new ClientError(msg, { cause, code });
}
function errorHandler(err) {
  if (err instanceof TypeError || err instanceof ClientError || err instanceof ResponseBodyError || err instanceof AuthorizationResponseError || err instanceof WWWAuthenticateChallengeError) {
    throw err;
  }
  if (err instanceof OperationProcessingError) {
    switch (err.code) {
      case HTTP_REQUEST_FORBIDDEN:
        throw e("only requests to HTTPS are allowed", err, err.code);
      case REQUEST_PROTOCOL_FORBIDDEN:
        throw e("only requests to HTTP or HTTPS are allowed", err, err.code);
      case RESPONSE_IS_NOT_CONFORM:
        throw e("unexpected HTTP response status code", err.cause, err.code);
      case RESPONSE_IS_NOT_JSON:
        throw e("unexpected response content-type", err.cause, err.code);
      case PARSE_ERROR:
        throw e("parsing error occured", err, err.code);
      case INVALID_RESPONSE:
        throw e("invalid response encountered", err, err.code);
      case JWT_CLAIM_COMPARISON:
        throw e("unexpected JWT claim value encountered", err, err.code);
      case JSON_ATTRIBUTE_COMPARISON:
        throw e("unexpected JSON attribute value encountered", err, err.code);
      case JWT_TIMESTAMP_CHECK:
        throw e("JWT timestamp claim value failed validation", err, err.code);
      default:
        throw e(err.message, err, err.code);
    }
  }
  if (err instanceof UnsupportedOperationError) {
    throw e("unsupported operation", err, err.code);
  }
  if (err instanceof DOMException) {
    switch (err.name) {
      case "OperationError":
        throw e("runtime operation error", err, UNSUPPORTED_OPERATION);
      case "NotSupportedError":
        throw e("runtime unsupported operation", err, UNSUPPORTED_OPERATION);
      case "TimeoutError":
        throw e("operation timed out", err, "OAUTH_TIMEOUT");
      case "AbortError":
        throw e("operation aborted", err, "OAUTH_ABORT");
    }
  }
  throw new ClientError("something went wrong", { cause: err });
}
function handleEntraId(server, as, options) {
  if (server.origin === "https://login.microsoftonline.com" && (!options?.algorithm || options.algorithm === "oidc")) {
    as[kEntraId] = true;
    return true;
  }
  return false;
}
function handleB2Clogin(server, options) {
  if (server.hostname.endsWith(".b2clogin.com") && (!options?.algorithm || options.algorithm === "oidc")) {
    return true;
  }
  return false;
}
async function discovery(server, clientId, metadata, clientAuthentication, options) {
  const as = await performDiscovery2(server, options);
  const instance = new Configuration(as, clientId, metadata, clientAuthentication);
  let internals = int(instance);
  if (options?.[customFetch2]) {
    internals.fetch = options[customFetch2];
  }
  if (options?.timeout !== void 0) {
    internals.timeout = options.timeout;
  }
  if (options?.execute) {
    for (const extension of options.execute) {
      extension(instance);
    }
  }
  return instance;
}
async function performDiscovery2(server, options) {
  if (!(server instanceof URL)) {
    throw CodedTypeError2('"server" must be an instance of URL', ERR_INVALID_ARG_TYPE2);
  }
  const resolve = !server.href.includes("/.well-known/");
  const timeout = options?.timeout ?? 30;
  const signal3 = AbortSignal.timeout(timeout * 1e3);
  const as = await (resolve ? discoveryRequest(server, {
    algorithm: options?.algorithm,
    [customFetch]: options?.[customFetch2],
    [allowInsecureRequests]: options?.execute?.includes(allowInsecureRequests2),
    signal: signal3,
    headers: new Headers(headers)
  }) : (options?.[customFetch2] || fetch)((() => {
    checkProtocol(server, options?.execute?.includes(allowInsecureRequests2) ? false : true);
    return server.href;
  })(), {
    headers: Object.fromEntries(new Headers({ accept: "application/json", ...headers }).entries()),
    body: void 0,
    method: "GET",
    redirect: "manual",
    signal: signal3
  })).then((response) => processDiscoveryResponse(_nodiscoverycheck, response)).catch(errorHandler);
  if (resolve && new URL(as.issuer).href !== server.href) {
    handleEntraId(server, as, options) || handleB2Clogin(server, options) || (() => {
      throw new ClientError("discovered metadata issuer does not match the expected issuer", {
        code: JSON_ATTRIBUTE_COMPARISON,
        cause: {
          expected: server.href,
          body: as,
          attribute: "issuer"
        }
      });
    })();
  }
  return as;
}
var decryptedResponses;
function setDecryptedResponse(result, signed) {
  if (signed !== void 0) {
    decryptedResponses ||= /* @__PURE__ */ new WeakMap();
    decryptedResponses.set(result, signed);
  }
  return result;
}
function captureDecryptedResponse(decrypt) {
  let signed;
  return {
    decrypt: decrypt && (async (jwe) => signed = await decrypt(jwe)),
    get: () => signed
  };
}
function getServerHelpers(metadata) {
  return {
    supportsPKCE: {
      __proto__: null,
      value(method = "S256") {
        return metadata.code_challenge_methods_supported?.includes(method) === true;
      }
    }
  };
}
function addServerHelpers(metadata) {
  Object.defineProperties(metadata, getServerHelpers(metadata));
}
var kEntraId = Symbol();
var Configuration = class {
  constructor(server, clientId, metadata, clientAuthentication) {
    if (typeof clientId !== "string" || !clientId.length) {
      throw CodedTypeError2('"clientId" must be a non-empty string', ERR_INVALID_ARG_TYPE2);
    }
    if (typeof metadata === "string") {
      metadata = { client_secret: metadata };
    }
    if (metadata?.client_id !== void 0 && clientId !== metadata.client_id) {
      throw CodedTypeError2('"clientId" and "metadata.client_id" must be the same', ERR_INVALID_ARG_VALUE2);
    }
    const client = {
      ...structuredClone(metadata),
      client_id: clientId
    };
    client[clockSkew] = metadata?.[clockSkew] ?? 0;
    client[clockTolerance] = metadata?.[clockTolerance] ?? 30;
    let auth;
    if (clientAuthentication) {
      auth = clientAuthentication;
    } else {
      if (typeof client.client_secret === "string" && client.client_secret.length) {
        auth = ClientSecretPost2(client.client_secret);
      } else {
        auth = None2();
      }
    }
    let c = Object.freeze(client);
    const clone = structuredClone(server);
    if (kEntraId in server) {
      clone[_expectedIssuer] = ({ claims: { tid } }) => server.issuer.replace("{tenantid}", tid);
    }
    let as = Object.freeze(clone);
    props ||= /* @__PURE__ */ new WeakMap();
    props.set(this, {
      __proto__: null,
      as,
      c,
      auth,
      tlsOnly: true,
      timeout: 30,
      jwksCache: {}
    });
  }
  serverMetadata() {
    const metadata = structuredClone(int(this).as);
    addServerHelpers(metadata);
    return metadata;
  }
  clientMetadata() {
    const metadata = structuredClone(int(this).c);
    return metadata;
  }
  get timeout() {
    return int(this).timeout;
  }
  set timeout(value) {
    int(this).timeout = value;
  }
  get [customFetch2]() {
    return int(this).fetch;
  }
  set [customFetch2](value) {
    int(this).fetch = value;
  }
};
Object.freeze(Configuration.prototype);
function getHelpers(response) {
  let exp = void 0;
  if (response.expires_in !== void 0) {
    exp = Date.now() + response.expires_in * 1e3;
  }
  return {
    expiresIn: {
      __proto__: null,
      value() {
        if (exp) {
          const now = Date.now();
          if (exp > now) {
            return Math.floor((exp - now) / 1e3);
          }
          return 0;
        }
        return void 0;
      }
    },
    claims: {
      __proto__: null,
      value() {
        return getValidatedIdTokenClaims(response);
      }
    }
  };
}
function addHelpers(response) {
  Object.defineProperties(response, getHelpers(response));
}
function allowInsecureRequests2(config) {
  int(config).tlsOnly = false;
}
function stripParams(url) {
  url = new URL(url);
  url.search = "";
  url.hash = "";
  return url.href;
}
function webInstanceOf(input, toStringTag) {
  try {
    return Object.getPrototypeOf(input)[Symbol.toStringTag] === toStringTag;
  } catch {
    return false;
  }
}
async function authorizationCodeGrant(config, currentUrl, checks, tokenEndpointParameters, options) {
  checkConfig(config);
  if (options?.flag !== retry && !(currentUrl instanceof URL) && !webInstanceOf(currentUrl, "Request")) {
    throw CodedTypeError2('"currentUrl" must be an instance of URL, or Request', ERR_INVALID_ARG_TYPE2);
  }
  let authResponse;
  let redirectUri;
  const { as, c, auth, fetch: fetch2, tlsOnly, jarm, hybrid, nonRepudiation, timeout, decrypt, implicit } = int(config);
  if (options?.flag === retry) {
    authResponse = options.authResponse;
    redirectUri = options.redirectUri;
  } else {
    if (!(currentUrl instanceof URL)) {
      const request = currentUrl;
      currentUrl = new URL(currentUrl.url);
      switch (request.method) {
        case "GET":
          break;
        case "POST":
          const params = new URLSearchParams(await formPostResponse(request));
          if (hybrid) {
            currentUrl.hash = params.toString();
          } else {
            for (const [k, v] of params.entries()) {
              currentUrl.searchParams.append(k, v);
            }
          }
          break;
        default:
          throw CodedTypeError2("unexpected Request HTTP method", ERR_INVALID_ARG_VALUE2);
      }
    }
    redirectUri = stripParams(currentUrl);
    switch (true) {
      case !!jarm:
        authResponse = await jarm(currentUrl, checks?.expectedState);
        break;
      case !!hybrid:
        authResponse = await hybrid(currentUrl, checks?.expectedNonce, checks?.expectedState, checks?.maxAge);
        break;
      case !!implicit:
        throw new TypeError("authorizationCodeGrant() cannot be used by response_type=id_token clients");
      default:
        try {
          authResponse = validateAuthResponse(as, c, currentUrl.searchParams, checks?.expectedState);
        } catch (err) {
          errorHandler(err);
        }
    }
  }
  const response = await authorizationCodeGrantRequest(as, c, auth, authResponse, redirectUri, checks?.pkceCodeVerifier || nopkce, {
    additionalParameters: tokenEndpointParameters,
    [customFetch]: fetch2,
    [allowInsecureRequests]: !tlsOnly,
    DPoP: options?.DPoP,
    headers: new Headers(headers),
    signal: signal2(timeout)
  }).catch(errorHandler);
  const signed = captureDecryptedResponse(decrypt);
  const p = processAuthorizationCodeResponse(as, c, response, {
    expectedNonce: checks?.expectedNonce,
    maxAge: checks?.maxAge,
    requireIdToken: checks?.idTokenExpected,
    [jweDecrypt]: signed.decrypt
  });
  let result;
  try {
    result = await p;
  } catch (err) {
    if (retryable(err, options)) {
      return authorizationCodeGrant(config, void 0, checks, tokenEndpointParameters, {
        ...options,
        flag: retry,
        authResponse,
        redirectUri
      });
    }
    errorHandler(err);
  }
  result.id_token && await nonRepudiation?.(response);
  addHelpers(result);
  const authorization = decryptedResponses?.get(authResponse);
  const tokenEndpoint = signed.get();
  let jwts;
  if (tokenEndpoint || authorization) {
    const authorizationEndpoint = authorization?.id_token?.authorization_endpoint;
    jwts = Object.freeze({
      ...authorization?.authorization_response && {
        authorization_response: authorization.authorization_response
      },
      ...(tokenEndpoint || authorizationEndpoint) && {
        id_token: Object.freeze({
          ...tokenEndpoint && { token_endpoint: tokenEndpoint },
          ...authorizationEndpoint && {
            authorization_endpoint: authorizationEndpoint
          }
        })
      }
    });
  }
  return setDecryptedResponse(result, jwts);
}
function buildAuthorizationUrl(config, parameters) {
  checkConfig(config);
  const { as, c, tlsOnly, hybrid, jarm, implicit } = int(config);
  const authorizationEndpoint = resolveEndpoint(as, "authorization_endpoint", false, tlsOnly);
  parameters = new URLSearchParams(parameters);
  if (!parameters.has("client_id")) {
    parameters.set("client_id", c.client_id);
  }
  if (!parameters.has("request_uri") && !parameters.has("request")) {
    if (!parameters.has("response_type")) {
      parameters.set("response_type", hybrid ? "code id_token" : implicit ? "id_token" : "code");
    }
    if (implicit && !parameters.has("nonce")) {
      throw CodedTypeError2("response_type=id_token clients must provide a nonce parameter in their authorization request parameters", ERR_INVALID_ARG_VALUE2);
    }
    if (jarm) {
      parameters.set("response_mode", "jwt");
    }
  }
  for (const [k, v] of parameters.entries()) {
    authorizationEndpoint.searchParams.append(k, v);
  }
  return authorizationEndpoint;
}
function checkConfig(input) {
  if (!(input instanceof Configuration)) {
    throw CodedTypeError2('"config" must be an instance of Configuration', ERR_INVALID_ARG_TYPE2);
  }
  if (Object.getPrototypeOf(input) !== Configuration.prototype) {
    throw CodedTypeError2("subclassing Configuration is not allowed", ERR_INVALID_ARG_VALUE2);
  }
}
function signal2(timeout) {
  return timeout ? AbortSignal.timeout(timeout * 1e3) : void 0;
}
function retryable(err, options) {
  if (options?.DPoP && options.flag !== retry) {
    return isDPoPNonceError(err);
  }
  return false;
}
var retry = Symbol();

// src/breakGlass.ts
function isBreakGlassEnabled() {
  return process.env.DAOS_AUTH_BREAK_GLASS === "1";
}
function createBreakGlassReporter(options) {
  const fetchFn = options.fetchImpl ?? globalThis.fetch;
  const log = options.onLog ?? ((level, message) => {
    if (level === "warn") {
      console.warn(message);
    } else {
      console.info(message);
    }
  });
  const authHeader = `Basic ${Buffer.from(`${options.clientId}:${options.clientSecret}`, "utf8").toString("base64")}`;
  return async (note = "") => {
    const safeNote = typeof note === "string" ? note.slice(0, 500) : "";
    log("info", `[daos-auth-client] break-glass login invoked for client=${options.clientId}`);
    const ac = new AbortController();
    const timeoutId = setTimeout(() => ac.abort(), 3e3);
    timeoutId.unref?.();
    try {
      const res = await fetchFn(`${options.issuerUrl}/api/events`, {
        method: "POST",
        headers: {
          authorization: authHeader,
          "content-type": "application/json"
        },
        body: JSON.stringify({
          type: "break_glass",
          note: safeNote
        }),
        signal: ac.signal
      });
      if (!res.ok) {
        log(
          "warn",
          `[daos-auth-client] Failed to report break_glass event (HTTP ${res.status})`
        );
      }
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      log(
        "warn",
        `[daos-auth-client] Central unreachable while reporting break_glass event: ${detail}`
      );
    } finally {
      clearTimeout(timeoutId);
    }
  };
}

// src/flowReporter.ts
function sanitizeDurationMs(raw) {
  if (!Number.isFinite(raw) || raw < 0) {
    return 1e-3;
  }
  return Math.max(1e-3, Math.round(raw * 1e3) / 1e3);
}
function sanitizeReason(raw) {
  if (typeof raw !== "string") {
    return null;
  }
  const normalized = raw.trim().toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 64);
  return normalized || null;
}
var MAX_IN_FLIGHT = 20;
function createFlowCallbackReporter(options) {
  const fetchFn = options.fetchImpl ?? globalThis.fetch;
  const timeoutMs = options.timeoutMs ?? 2e3;
  const authHeader = `Basic ${Buffer.from(`${options.clientId}:${options.clientSecret}`, "utf8").toString("base64")}`;
  const inFlight = /* @__PURE__ */ new Set();
  let closed = false;
  const report = (event) => {
    if (closed || inFlight.size >= MAX_IN_FLIGHT) {
      return;
    }
    let ac = null;
    let timeoutId = null;
    try {
      ac = new AbortController();
      inFlight.add(ac);
      const currentAc = ac;
      timeoutId = setTimeout(() => currentAc.abort(), timeoutMs);
      timeoutId.unref?.();
      const body = JSON.stringify({
        stage: "client_callback",
        ms: {
          token: event.tokenMs === null ? null : sanitizeDurationMs(event.tokenMs),
          total: sanitizeDurationMs(event.totalMs)
        },
        ok: Boolean(event.ok),
        reason: event.ok ? null : sanitizeReason(event.reason)
      });
      const currentTimeout = timeoutId;
      Promise.resolve().then(
        () => fetchFn(`${options.issuerUrl}/api/events`, {
          method: "POST",
          headers: {
            authorization: authHeader,
            "content-type": "application/json"
          },
          body,
          signal: currentAc.signal
        })
      ).catch(() => {
      }).finally(() => {
        clearTimeout(currentTimeout);
        inFlight.delete(currentAc);
      });
    } catch {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
      if (ac) {
        inFlight.delete(ac);
      }
    }
  };
  const close = () => {
    closed = true;
    for (const ac of inFlight) {
      ac.abort();
    }
    inFlight.clear();
  };
  return { report, close };
}

// src/cookie.ts
import { createHmac, timingSafeEqual } from "node:crypto";
var STAFF_COOKIE_NAME = "daos_auth";
var TX_COOKIE_NAME = "daos_auth_tx";
var STAFF_COOKIE_KEY_LABEL = "daos_auth";
var TX_COOKIE_KEY_LABEL = "daos_auth_tx";
var MIN_SECRET_BYTES = 32;
function deriveCookieSigningKey(cookieSecret, purposeLabel, context) {
  assertCookieSecret(cookieSecret);
  const normalizedIssuer = context.issuer.replace(/\/+$/, "");
  const origin = new URL(context.baseUrl).origin;
  const info = `${purposeLabel}|${normalizedIssuer}|${context.clientId}|${origin}`;
  return createHmac("sha256", cookieSecret).update(info, "utf8").digest("hex");
}
function assertCookieSecret(secret) {
  if (typeof secret !== "string" || Buffer.byteLength(secret, "utf8") < MIN_SECRET_BYTES) {
    throw new Error(`cookieSecret must be at least ${MIN_SECRET_BYTES} bytes`);
  }
}
function signCookieJson(payload, secret) {
  assertCookieSecret(secret);
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = createHmac("sha256", secret).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}
function verifyCookieJson(raw, secret) {
  assertCookieSecret(secret);
  if (typeof raw !== "string" || raw.length === 0) {
    return null;
  }
  const dot = raw.indexOf(".");
  if (dot <= 0 || raw.indexOf(".", dot + 1) !== -1) {
    return null;
  }
  const encoded = raw.slice(0, dot);
  const sig = raw.slice(dot + 1);
  if (!sig) {
    return null;
  }
  const expectedSig = createHmac("sha256", secret).update(encoded).digest("base64url");
  const sigBuf = Buffer.from(sig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}
function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function isStringArray(value) {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}
function isNullableString(value) {
  return value === null || typeof value === "string";
}
function isStaffProfile(value) {
  if (!isRecord(value)) {
    return false;
  }
  return typeof value.employmentStatus === "string" && isNullableString(value.accountStatus) && isNullableString(value.employmentType) && isNullableString(value.grade);
}
function signStaffCookie(payload, secret) {
  return signCookieJson(payload, secret);
}
function verifyStaffCookie(raw, secret, nowMs = Date.now()) {
  const parsed = verifyCookieJson(raw, secret);
  if (!isRecord(parsed)) {
    return null;
  }
  if (typeof parsed.e !== "string" || parsed.e.length === 0 || typeof parsed.sid !== "string" || parsed.sid.length === 0 || typeof parsed.n !== "string" || typeof parsed.exp !== "number" || !Number.isFinite(parsed.exp) || parsed.exp <= nowMs || !isStringArray(parsed.r) || !isStringArray(parsed.v) || !isStaffProfile(parsed.p)) {
    return null;
  }
  return {
    e: parsed.e,
    sid: parsed.sid,
    exp: parsed.exp,
    r: parsed.r,
    v: parsed.v,
    n: parsed.n,
    p: {
      employmentStatus: parsed.p.employmentStatus,
      accountStatus: parsed.p.accountStatus,
      employmentType: parsed.p.employmentType,
      grade: parsed.p.grade
    }
  };
}
function verifyTxCookie(raw, secret, nowMs = Date.now()) {
  const parsed = verifyCookieJson(raw, secret);
  if (!isRecord(parsed)) {
    return null;
  }
  if (typeof parsed.v !== "string" || parsed.v.length === 0 || typeof parsed.s !== "string" || parsed.s.length === 0 || typeof parsed.rt !== "string" || typeof parsed.exp !== "number" || !Number.isFinite(parsed.exp) || parsed.exp <= nowMs) {
    return null;
  }
  return {
    v: parsed.v,
    s: parsed.s,
    rt: parsed.rt,
    exp: parsed.exp
  };
}
function formatCookieAttributes(opts) {
  const maxAge = Math.max(0, Math.floor(opts.maxAgeSec));
  return `Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${opts.secure ? "; Secure" : ""}`;
}
function buildDaosAuthCookieHeader(value, opts) {
  return `${STAFF_COOKIE_NAME}=${value}; ${formatCookieAttributes(opts)}`;
}
function buildTxCookieHeader(value, opts) {
  return `${TX_COOKIE_NAME}=${value}; ${formatCookieAttributes(opts)}`;
}
function buildClearCookieHeader(name, opts) {
  return `${name}=; ${formatCookieAttributes({ maxAgeSec: 0, secure: opts.secure })}`;
}
function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader) {
    return out;
  }
  const raw = Array.isArray(cookieHeader) ? cookieHeader.join("; ") : cookieHeader;
  if (!raw) {
    return out;
  }
  for (const segment of raw.split(";")) {
    const eqIdx = segment.indexOf("=");
    if (eqIdx === -1) {
      continue;
    }
    const name = segment.slice(0, eqIdx).trim();
    if (!name || name === "__proto__" || name === "constructor" || name === "prototype") {
      continue;
    }
    let value = segment.slice(eqIdx + 1).trim();
    if (value.length >= 2 && value.startsWith('"') && value.endsWith('"')) {
      value = value.slice(1, -1);
    }
    try {
      out[name] = decodeURIComponent(value);
    } catch {
      out[name] = value;
    }
  }
  return out;
}

// src/noAccess.ts
var NO_ACCESS_HTML = `<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>\u6C92\u6709\u6B64\u7CFB\u7D71\u6B0A\u9650</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; margin: 0; padding: 48px 16px; background: #f8fafc; color: #0f172a; }
    main { max-width: 480px; margin: 0 auto; background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 24px; }
    h1 { margin: 0 0 12px; font-size: 20px; }
    p { margin: 0; color: #475569; line-height: 1.6; }
  </style>
</head>
<body>
  <main>
    <h1>\u6C92\u6709\u6B64\u7CFB\u7D71\u6B0A\u9650</h1>
    <p>\u60A8\u7684\u5E33\u865F\u76EE\u524D\u6C92\u6709\u5B58\u53D6\u6B64\u5F8C\u53F0\u7684\u6B0A\u9650\uFF0C\u5982\u9700\u958B\u901A\u8ACB\u806F\u7D61\u7BA1\u7406\u54E1\u3002</p>
  </main>
</body>
</html>`;
var CENTRAL_UNAVAILABLE_HTML = `<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>\u767B\u5165\u4E2D\u5FC3\u66AB\u6642\u7121\u6CD5\u9023\u7DDA</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; margin: 0; padding: 48px 16px; background: #f8fafc; color: #0f172a; }
    main { max-width: 480px; margin: 0 auto; background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 24px; }
    h1 { margin: 0 0 12px; font-size: 20px; }
    p { margin: 0; color: #475569; line-height: 1.6; }
  </style>
</head>
<body>
  <main>
    <h1>\u767B\u5165\u4E2D\u5FC3\u66AB\u6642\u7121\u6CD5\u9023\u7DDA</h1>
    <p>\u7121\u6CD5\u9023\u7DDA\u81F3\u4E2D\u592E\u767B\u5165\u670D\u52D9\uFF0C\u8ACB\u7A0D\u5F8C\u518D\u8A66\u3002</p>
  </main>
</body>
</html>`;
function isNonNavigateFetch(req) {
  const modeHeader = req.headers["sec-fetch-mode"];
  const raw = Array.isArray(modeHeader) ? modeHeader[0] : modeHeader;
  if (typeof raw !== "string") {
    return false;
  }
  const mode = raw.trim().toLowerCase();
  return mode.length > 0 && mode !== "navigate";
}
function isApiRequest(req) {
  const acceptHeader = req.headers.accept;
  const accept = (Array.isArray(acceptHeader) ? acceptHeader.join(",") : acceptHeader ?? "").toLowerCase();
  return accept.includes("application/json") && !accept.includes("text/html");
}
function renderNoAccess(res) {
  const req = res.req;
  if (req && isApiRequest(req)) {
    res.status(403).json({ code: "NO_ACCESS" });
    return;
  }
  res.status(403).type("html").send(NO_ACCESS_HTML);
}
function renderCentralUnavailable(req, res) {
  const acceptHeader = req.headers.accept;
  const accept = (Array.isArray(acceptHeader) ? acceptHeader.join(",") : acceptHeader ?? "").toLowerCase();
  if (isApiRequest(req) || isNonNavigateFetch(req) && !accept.includes("text/html")) {
    res.status(503).json({ code: "CENTRAL_UNAVAILABLE" });
    return;
  }
  res.status(503).type("html").send(CENTRAL_UNAVAILABLE_HTML);
}

// src/returnTo.ts
var CONTROL_OR_BACKSLASH_RE = /[\u0000-\u001f\u007f\\]/;
var DUMMY_ORIGIN = "http://localhost";
var MAX_RETURN_TO_LENGTH = 2e3;
function sanitizeReturnTo(raw) {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > MAX_RETURN_TO_LENGTH) {
    return "/";
  }
  if (CONTROL_OR_BACKSLASH_RE.test(raw)) {
    return "/";
  }
  if (!raw.startsWith("/") || raw.startsWith("//")) {
    return "/";
  }
  try {
    const parsed = new URL(raw, DUMMY_ORIGIN);
    if (parsed.origin !== DUMMY_ORIGIN || parsed.username !== "" || parsed.password !== "" || !parsed.pathname.startsWith("/") || parsed.pathname.startsWith("//")) {
      return "/";
    }
    const result = `${parsed.pathname}${parsed.search}${parsed.hash}`;
    return result.length > MAX_RETURN_TO_LENGTH ? "/" : result;
  } catch {
    return "/";
  }
}

// src/revocations.ts
function isRecord2(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function parseRevocationPayload(raw) {
  if (!isRecord2(raw)) {
    return null;
  }
  if (typeof raw.cursor !== "number" || !Number.isFinite(raw.cursor) || typeof raw.full !== "boolean" || !Array.isArray(raw.sessions) || !Array.isArray(raw.employees)) {
    return null;
  }
  const sessions = [];
  for (const item of raw.sessions) {
    if (typeof item === "string" && item.length > 0) {
      sessions.push(item);
    }
  }
  const employees = [];
  for (const item of raw.employees) {
    if (typeof item === "string" && item.length > 0) {
      employees.push(item);
    }
  }
  return {
    cursor: raw.cursor,
    sessions,
    employees,
    full: raw.full
  };
}
function createRevocationPoller(options) {
  let revokedSids = /* @__PURE__ */ new Set();
  let revokedEmployees = /* @__PURE__ */ new Set();
  let cursor = null;
  const fetchFn = options.fetchImpl ?? globalThis.fetch;
  const warn = options.onWarn ?? ((msg) => console.warn(msg));
  const isRevoked = (sid, employeeCode) => revokedSids.has(sid) || revokedEmployees.has(employeeCode);
  if (!Number.isFinite(options.pollMs) || options.pollMs <= 0) {
    return {
      isRevoked,
      pollNow: async () => {
      },
      isReady: () => true,
      shouldWaitForInitialSync: () => false,
      waitForInitialSync: async () => {
      },
      close() {
      }
    };
  }
  const FULL_REFRESH_EVERY_POLLS = 10;
  let closed = false;
  let inFlight = false;
  let activePollPromise = null;
  let activeController = null;
  let incrementalPollsSinceFull = 0;
  let initialDone = false;
  let initialWaitSettled = false;
  let warnedInitialWait = false;
  let initialWaitPromise = null;
  const authHeader = `Basic ${Buffer.from(`${options.clientId}:${options.clientSecret}`, "utf8").toString("base64")}`;
  const warnInitialOnce = () => {
    if (!warnedInitialWait) {
      warnedInitialWait = true;
      warn(
        "[daos-auth-client] Initial revocation sync unavailable within 3000ms; allowing valid cookie (FR-034)"
      );
    }
  };
  const applyPayload = (payload) => {
    if (payload.full) {
      revokedSids = new Set(payload.sessions);
      revokedEmployees = new Set(payload.employees);
      incrementalPollsSinceFull = 0;
    } else {
      for (const sid of payload.sessions) {
        revokedSids.add(sid);
      }
      for (const code of payload.employees) {
        revokedEmployees.add(code);
      }
      incrementalPollsSinceFull += 1;
    }
    cursor = payload.cursor;
    initialDone = true;
    initialWaitSettled = true;
  };
  const pollOnce = () => {
    if (closed) {
      return Promise.resolve();
    }
    if (inFlight && activePollPromise) {
      return activePollPromise;
    }
    inFlight = true;
    const ac = new AbortController();
    activeController = ac;
    const timeoutId = setTimeout(() => ac.abort(), 3e3);
    timeoutId.unref?.();
    const shouldFullRefresh = cursor === null || incrementalPollsSinceFull >= FULL_REFRESH_EVERY_POLLS - 1;
    const url = shouldFullRefresh ? `${options.issuerUrl}/api/revocations` : `${options.issuerUrl}/api/revocations?since=${cursor}`;
    const run = (async () => {
      try {
        const res = await fetchFn(url, {
          headers: {
            authorization: authHeader,
            accept: "application/json"
          },
          signal: ac.signal
        });
        if (closed) {
          return;
        }
        if (!res.ok) {
          warn(`[daos-auth-client] Revocation poll returned HTTP ${res.status} from ${options.issuerUrl}`);
          return;
        }
        const parsed = parseRevocationPayload(await res.json());
        if (!parsed) {
          warn(`[daos-auth-client] Revocation poll received malformed payload from ${options.issuerUrl}`);
          return;
        }
        if (!closed) {
          applyPayload(parsed);
        }
      } catch (err) {
        if (!closed) {
          const msg = err instanceof Error ? err.message : String(err);
          warn(`[daos-auth-client] Revocation poll failed for ${options.issuerUrl}: ${msg}`);
        }
      } finally {
        clearTimeout(timeoutId);
        if (activeController === ac) {
          activeController = null;
        }
        inFlight = false;
        activePollPromise = null;
      }
    })();
    activePollPromise = run;
    return run;
  };
  const shouldAutoStart = options.autoStart !== false;
  let initialImmediate = shouldAutoStart ? setImmediate(() => {
    initialImmediate = null;
    void pollOnce();
  }) : null;
  initialImmediate?.unref?.();
  const timer = shouldAutoStart ? setInterval(() => {
    void pollOnce();
  }, options.pollMs) : null;
  timer?.unref?.();
  const isReady = () => initialDone;
  const shouldWaitForInitialSync = () => !closed && !initialDone && !initialWaitSettled;
  const waitForInitialSync = (timeoutMs = 3e3) => {
    if (!shouldWaitForInitialSync()) {
      return Promise.resolve();
    }
    if (initialWaitPromise) {
      return initialWaitPromise;
    }
    if (initialImmediate) {
      clearImmediate(initialImmediate);
      initialImmediate = null;
    }
    let waitTimer = null;
    const waitPromise = new Promise((resolve) => {
      waitTimer = setTimeout(() => {
        waitTimer = null;
        if (!initialDone) {
          initialWaitSettled = true;
          warnInitialOnce();
        }
        resolve();
      }, timeoutMs);
      waitTimer.unref?.();
      void pollOnce().finally(() => {
        if (waitTimer) {
          clearTimeout(waitTimer);
          waitTimer = null;
        }
        if (!initialDone && !initialWaitSettled && !closed) {
          initialWaitSettled = true;
          warnInitialOnce();
        }
        resolve();
      });
    }).finally(() => {
      initialWaitPromise = null;
    });
    initialWaitPromise = waitPromise;
    return waitPromise;
  };
  return {
    isRevoked,
    pollNow: pollOnce,
    isReady,
    shouldWaitForInitialSync,
    waitForInitialSync,
    close() {
      closed = true;
      if (initialImmediate) {
        clearImmediate(initialImmediate);
        initialImmediate = null;
      }
      if (timer) clearInterval(timer);
      activeController?.abort();
    }
  };
}

// src/router.ts
var TX_COOKIE_TTL_SEC = 600;
var DEFAULT_SESSION_TTL_MS = 36e6;
var OIDC_TIMEOUT_MS = 3e3;
function isLoopbackHttp(url) {
  return url.protocol === "http:" && (url.hostname === "127.0.0.1" || url.hostname === "localhost" || url.hostname === "[::1]" || url.hostname === "::1");
}
function normalizeRoutePrefix(raw) {
  const trimmed = (raw ?? "/__auth").trim();
  if (!trimmed || trimmed === "/") {
    return "";
  }
  const withLeading = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return withLeading.replace(/\/+$/, "");
}
function isRecord3(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function toStringArray(raw) {
  if (!Array.isArray(raw)) {
    return [];
  }
  const out = [];
  for (const item of raw) {
    if (typeof item === "string") {
      out.push(item);
    }
  }
  return out;
}
function parseProfileClaim(raw) {
  if (!isRecord3(raw)) {
    return {
      employmentStatus: "",
      accountStatus: null,
      employmentType: null,
      grade: null
    };
  }
  return {
    employmentStatus: typeof raw.employmentStatus === "string" ? raw.employmentStatus : "",
    accountStatus: typeof raw.accountStatus === "string" ? raw.accountStatus : null,
    employmentType: typeof raw.employmentType === "string" ? raw.employmentType : null,
    grade: typeof raw.grade === "string" ? raw.grade : null
  };
}
function toStaffIdentity(payload) {
  return {
    employeeCode: payload.e,
    name: payload.n,
    roles: payload.r,
    venues: payload.v,
    profile: payload.p,
    sid: payload.sid,
    expiresAt: payload.exp
  };
}
function escapeScriptJson(value) {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}
function injectReplaceState(html, returnTo) {
  const script = `<script>history.replaceState(null,"",${escapeScriptJson(returnTo)})</script>`;
  const bodyCloseIdx = html.toLowerCase().lastIndexOf("</body>");
  if (bodyCloseIdx !== -1) {
    return `${html.slice(0, bodyCloseIdx)}${script}${html.slice(bodyCloseIdx)}`;
  }
  return `${html}${script}`;
}
function interceptSendForReplaceState(res, returnTo) {
  const originalSend = res.send.bind(res);
  res.send = function patchedSend(body) {
    res.send = originalSend;
    if (res.statusCode === 204 || res.statusCode === 304 || res.req?.method === "HEAD") {
      return originalSend(body);
    }
    const ctHeader = res.getHeader("content-type");
    const ct = (Array.isArray(ctHeader) ? ctHeader.join(",") : String(ctHeader ?? "")).toLowerCase();
    const isNonHtmlContentType = ct.length > 0 && !ct.includes("text/html") && !ct.includes("application/xhtml+xml");
    if (isNonHtmlContentType) {
      return originalSend(body);
    }
    if (typeof body === "string") {
      const isHtml = ct.includes("text/html") || ct.includes("application/xhtml+xml") || body.trimStart().startsWith("<") || /<\/body>/i.test(body);
      if (isHtml) {
        return originalSend(injectReplaceState(body, returnTo));
      }
    }
    return originalSend(body);
  };
}
function isNetworkOrTimeoutError(err) {
  if (!isRecord3(err)) {
    return false;
  }
  if (err.code === "OAUTH_TIMEOUT" || err.name === "TimeoutError") {
    return true;
  }
  if (typeof err.code === "string" && /^(ECONN|ENOTFOUND|ETIMEDOUT|EHOSTUNREACH|UND_ERR_)/.test(err.code)) {
    return true;
  }
  if (err.name === "TypeError" && typeof err.message === "string" && err.message.includes("fetch failed")) {
    return true;
  }
  if (err.cause instanceof Response && err.cause.status >= 500) {
    return true;
  }
  if (Array.isArray(err.errors) && err.errors.some(isNetworkOrTimeoutError)) {
    return true;
  }
  return isNetworkOrTimeoutError(err.cause);
}
function isSameOriginRequest(req, expectedOrigin) {
  const originHeader = req.headers.origin;
  if (originHeader !== void 0) {
    if (Array.isArray(originHeader)) {
      return false;
    }
    try {
      return new URL(originHeader.trim()).origin === expectedOrigin;
    } catch {
      return false;
    }
  }
  const refererHeader = req.headers.referer;
  if (refererHeader !== void 0) {
    if (Array.isArray(refererHeader)) {
      return false;
    }
    try {
      return new URL(refererHeader.trim()).origin === expectedOrigin;
    } catch {
      return false;
    }
  }
  return false;
}
function buildDaosAuth(options) {
  assertCookieSecret(options.cookieSecret);
  const issuerUrl = new URL(options.issuer);
  const issuerStr = options.issuer.replace(/\/+$/, "");
  const baseUrlObj = new URL(options.baseUrl);
  const secureCookie = baseUrlObj.protocol === "https:";
  const prefix = normalizeRoutePrefix(options.routePrefix);
  const callbackUrl = new URL(`${prefix}/callback`, baseUrlObj).href;
  const now = options.now ?? (() => Date.now());
  const pollMs = options.revocationPollMs ?? 3e4;
  const directReturn = options.directReturn !== false;
  const keyContext = {
    issuer: issuerStr,
    clientId: options.clientId,
    baseUrl: options.baseUrl
  };
  const staffSigningKey = deriveCookieSigningKey(options.cookieSecret, STAFF_COOKIE_KEY_LABEL, keyContext);
  const txSigningKey = deriveCookieSigningKey(options.cookieSecret, TX_COOKIE_KEY_LABEL, keyContext);
  const revocations = createRevocationPoller({
    issuerUrl: issuerStr,
    clientId: options.clientId,
    clientSecret: options.clientSecret,
    pollMs
  });
  const flowReporter = createFlowCallbackReporter({
    issuerUrl: issuerStr,
    clientId: options.clientId,
    clientSecret: options.clientSecret
  });
  const measureElapsedMs = (startNs) => {
    const diffNs = process.hrtime.bigint() - startNs;
    return Math.max(1e-3, Number(diffNs / 1000n) / 1e3);
  };
  const timeoutFetch = (url, fetchOpts) => {
    const body = fetchOpts.body instanceof Uint8Array ? new Uint8Array(fetchOpts.body) : fetchOpts.body;
    const init = {
      method: fetchOpts.method,
      headers: fetchOpts.headers,
      body,
      redirect: fetchOpts.redirect,
      signal: fetchOpts.signal ?? AbortSignal.timeout(OIDC_TIMEOUT_MS),
      ...fetchOpts.duplex ? { duplex: fetchOpts.duplex } : {}
    };
    return globalThis.fetch(url, init);
  };
  const discoveryOpts = {
    [customFetch2]: timeoutFetch,
    timeout: OIDC_TIMEOUT_MS / 1e3,
    ...isLoopbackHttp(issuerUrl) ? { execute: [allowInsecureRequests2] } : {}
  };
  let discoveryPromise = null;
  const getOidcConfig = () => {
    if (!discoveryPromise) {
      discoveryPromise = discovery(
        issuerUrl,
        options.clientId,
        void 0,
        ClientSecretBasic2(options.clientSecret),
        discoveryOpts
      ).catch((err) => {
        discoveryPromise = null;
        throw err;
      });
    }
    return discoveryPromise;
  };
  const verifyCookieValue = (raw) => {
    const payload = verifyStaffCookie(raw, staffSigningKey, now());
    if (!payload || revocations.isRevoked(payload.sid, payload.e)) {
      return null;
    }
    return toStaffIdentity(payload);
  };
  const resetExpressQuery = (req, search) => {
    const mutableReq = req;
    delete mutableReq._parsedUrl;
    delete mutableReq._parsedOriginalUrl;
    if (Object.prototype.hasOwnProperty.call(req, "query")) {
      delete mutableReq.query;
      const rawSearch = search.startsWith("?") ? search.slice(1) : search;
      const parserFn = req.app?.get?.("query parser fn");
      if (typeof parserFn === "function") {
        mutableReq.query = parserFn(rawSearch);
      } else {
        const parsed = {};
        for (const [k, v] of new URLSearchParams(rawSearch).entries()) {
          if (Object.hasOwn(parsed, k)) {
            const prev = parsed[k];
            parsed[k] = Array.isArray(prev) ? [...prev, v] : [prev, v];
          } else {
            parsed[k] = v;
          }
        }
        mutableReq.query = parsed;
      }
    }
  };
  const readStaff = (headers2) => {
    const cookies = parseCookies(headers2.cookie);
    const raw = cookies[STAFF_COOKIE_NAME];
    if (!raw) {
      return null;
    }
    return verifyCookieValue(raw);
  };
  const identify = (req, res, next) => {
    if (req.staff) {
      next();
      return;
    }
    const cookies = parseCookies(req.headers.cookie);
    const raw = cookies[STAFF_COOKIE_NAME];
    if (!raw) {
      next();
      return;
    }
    const payload = verifyStaffCookie(raw, staffSigningKey, now());
    if (!payload) {
      res.append("Set-Cookie", buildClearCookieHeader(STAFF_COOKIE_NAME, { secure: secureCookie }));
      next();
      return;
    }
    const finishIdentify = () => {
      if (!revocations.isRevoked(payload.sid, payload.e)) {
        req.staff = toStaffIdentity(payload);
        next();
        return;
      }
      res.append("Set-Cookie", buildClearCookieHeader(STAFF_COOKIE_NAME, { secure: secureCookie }));
      next();
    };
    if (revocations.shouldWaitForInitialSync()) {
      void revocations.waitForInitialSync(3e3).then(finishIdentify, next);
      return;
    }
    finishIdentify();
  };
  const startAuthRedirect = async (oidcConfig, returnTo, res) => {
    const codeVerifier = randomPKCECodeVerifier();
    const codeChallenge = await calculatePKCECodeChallenge2(codeVerifier);
    const state = randomState();
    const authUrl = buildAuthorizationUrl(oidcConfig, {
      redirect_uri: callbackUrl,
      scope: "openid",
      code_challenge: codeChallenge,
      code_challenge_method: "S256",
      state
    });
    const txPayload = {
      v: codeVerifier,
      s: state,
      rt: returnTo,
      exp: now() + TX_COOKIE_TTL_SEC * 1e3
    };
    const txToken = signCookieJson(txPayload, txSigningKey);
    res.append("Set-Cookie", buildTxCookieHeader(txToken, { maxAgeSec: TX_COOKIE_TTL_SEC, secure: secureCookie }));
    res.redirect(302, authUrl.href);
  };
  const requireStaff = (req, res, next) => {
    if (req.staff) {
      next();
      return;
    }
    void (async () => {
      const returnTo = sanitizeReturnTo(req.originalUrl || req.url);
      let oidcConfig;
      try {
        oidcConfig = await getOidcConfig();
      } catch {
        renderCentralUnavailable(req, res);
        return;
      }
      if (isApiRequest(req) || isNonNavigateFetch(req)) {
        res.setHeader("Cache-Control", "no-store");
        res.status(401).json({
          code: "LOGIN_REQUIRED",
          loginUrl: `${prefix}/login?return_to=${encodeURIComponent(returnTo)}`
        });
        return;
      }
      await startAuthRedirect(oidcConfig, returnTo, res);
    })().catch(next);
  };
  const router = express.Router();
  router.get(`${prefix}/login`, (req, res, next) => {
    void (async () => {
      const returnTo = sanitizeReturnTo(req.query.return_to);
      if (isNonNavigateFetch(req)) {
        res.setHeader("Cache-Control", "no-store");
        res.status(401).json({
          code: "LOGIN_REQUIRED",
          loginUrl: `${prefix}/login?return_to=${encodeURIComponent(returnTo)}`
        });
        return;
      }
      let oidcConfig;
      try {
        oidcConfig = await getOidcConfig();
      } catch {
        renderCentralUnavailable(req, res);
        return;
      }
      await startAuthRedirect(oidcConfig, returnTo, res);
    })().catch(next);
  });
  router.get(`${prefix}/callback`, (req, res, next) => {
    const callbackStartNs = process.hrtime.bigint();
    let tokenMs = null;
    const reportStage7 = (ok, reason) => {
      flowReporter.report({
        tokenMs,
        totalMs: measureElapsedMs(callbackStartNs),
        ok,
        reason
      });
    };
    void (async () => {
      const cookies = parseCookies(req.headers.cookie);
      const rawTx = cookies[TX_COOKIE_NAME];
      res.append("Set-Cookie", buildClearCookieHeader(TX_COOKIE_NAME, { secure: secureCookie }));
      if (!rawTx) {
        res.status(400).type("html").send("Invalid or expired login state");
        return;
      }
      const nowMs = now();
      const tx = verifyTxCookie(rawTx, txSigningKey, nowMs);
      if (!tx) {
        reportStage7(false, "invalid_tx_state");
        res.status(400).type("html").send("Invalid or expired login state");
        return;
      }
      let oidcConfig;
      try {
        oidcConfig = await getOidcConfig();
      } catch {
        reportStage7(false, "central_unavailable");
        renderCentralUnavailable(req, res);
        return;
      }
      let claims;
      const tokenStartNs = process.hrtime.bigint();
      try {
        const currentUrl = new URL(req.originalUrl || req.url, baseUrlObj);
        const tokens = await authorizationCodeGrant(oidcConfig, currentUrl, {
          pkceCodeVerifier: tx.v,
          expectedState: tx.s,
          idTokenExpected: true
        });
        tokenMs = measureElapsedMs(tokenStartNs);
        claims = tokens.claims();
      } catch (err) {
        tokenMs = measureElapsedMs(tokenStartNs);
        if (isNetworkOrTimeoutError(err)) {
          reportStage7(false, "central_unavailable");
          renderCentralUnavailable(req, res);
          return;
        }
        if (err instanceof AuthorizationResponseError && err.error === "access_denied") {
          reportStage7(false, "access_denied");
          renderNoAccess(res);
          return;
        }
        reportStage7(false, "token_exchange_failed");
        res.status(400).type("html").send("Authentication callback failed");
        return;
      }
      if (!claims || typeof claims.sub !== "string" || claims.sub.length === 0) {
        reportStage7(false, "missing_sub");
        res.status(400).type("html").send("Missing required subject claim");
        return;
      }
      const employeeCode = claims.sub;
      const name = typeof claims.name === "string" ? claims.name : "";
      const email = typeof claims.email === "string" ? claims.email : "";
      const roles = toStringArray(claims.roles);
      const venues = toStringArray(claims.venues);
      const systemGroups = toStringArray(claims.system_groups);
      const profile = parseProfileClaim(claims.profile);
      if (typeof claims.sid !== "string" || claims.sid.length === 0) {
        reportStage7(false, "missing_sid");
        res.status(400).type("html").send("Missing required sid claim");
        return;
      }
      const sid = claims.sid;
      const sessionExpSec = Number(claims.session_exp);
      if (!Number.isFinite(sessionExpSec) || sessionExpSec <= 0) {
        reportStage7(false, "missing_session_exp");
        res.status(400).type("html").send("Missing required session_exp claim");
        return;
      }
      const expiresAt = Math.min(sessionExpSec * 1e3, nowMs + DEFAULT_SESSION_TTL_MS);
      if (expiresAt <= nowMs) {
        reportStage7(false, "session_expired");
        res.status(400).type("html").send("Session has expired");
        return;
      }
      if (revocations.shouldWaitForInitialSync()) {
        await revocations.waitForInitialSync(3e3);
      }
      if (revocations.isRevoked(sid, employeeCode)) {
        reportStage7(false, "revoked");
        renderNoAccess(res);
        return;
      }
      const cookiePayload = {
        e: employeeCode,
        sid,
        exp: expiresAt,
        r: roles,
        v: venues,
        n: name,
        p: profile
      };
      const staffIdentity = toStaffIdentity(cookiePayload);
      req.staff = staffIdentity;
      if (options.afterLogin) {
        const loginIdentity = {
          ...staffIdentity,
          email,
          systemGroups
        };
        try {
          await options.afterLogin(loginIdentity, req, res);
        } catch (err) {
          delete req.staff;
          reportStage7(false, "after_login_failed");
          throw err;
        }
        if (res.headersSent) {
          reportStage7(true, null);
          return;
        }
      }
      const staffToken = signStaffCookie(cookiePayload, staffSigningKey);
      const maxAgeSec = Math.max(0, Math.floor((expiresAt - nowMs) / 1e3));
      res.append(
        "Set-Cookie",
        buildDaosAuthCookieHeader(staffToken, { maxAgeSec, secure: secureCookie })
      );
      reportStage7(true, null);
      if (!directReturn) {
        res.redirect(303, tx.rt);
        return;
      }
      const targetUrl = new URL(tx.rt, "http://localhost");
      const dispatchPath = `${targetUrl.pathname}${targetUrl.search}`;
      req.url = dispatchPath;
      req.originalUrl = dispatchPath;
      resetExpressQuery(req, targetUrl.search);
      interceptSendForReplaceState(res, tx.rt);
      next("router");
    })().catch(next);
  });
  router.get(`${prefix}/status`, (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const cookies = parseCookies(req.headers.cookie);
    const raw = cookies[STAFF_COOKIE_NAME];
    if (!raw) {
      res.json({ loggedIn: false });
      return;
    }
    const payload = verifyStaffCookie(raw, staffSigningKey, now());
    if (!payload) {
      res.json({ loggedIn: false });
      return;
    }
    const sendStatus = () => {
      if (revocations.isRevoked(payload.sid, payload.e)) {
        res.json({ loggedIn: false });
        return;
      }
      const staff = toStaffIdentity(payload);
      res.json({
        loggedIn: true,
        employeeCode: staff.employeeCode,
        name: staff.name,
        roles: staff.roles,
        venues: staff.venues,
        profile: staff.profile,
        expiresAt: staff.expiresAt
      });
    };
    if (revocations.shouldWaitForInitialSync()) {
      void revocations.waitForInitialSync(3e3).then(sendStatus, () => {
        res.json({ loggedIn: false });
      });
      return;
    }
    sendStatus();
  });
  const rejectCrossOrigin = (req, res) => {
    if (isSameOriginRequest(req, baseUrlObj.origin)) {
      return false;
    }
    if (isApiRequest(req)) {
      res.status(403).json({ code: "INVALID_ORIGIN" });
    } else {
      res.status(403).type("text").send("Forbidden");
    }
    return true;
  };
  router.post(`${prefix}/logout`, (req, res) => {
    if (rejectCrossOrigin(req, res)) {
      return;
    }
    res.append("Set-Cookie", buildClearCookieHeader(STAFF_COOKIE_NAME, { secure: secureCookie }));
    res.redirect(303, `${issuerStr}/session/end?client_id=${encodeURIComponent(options.clientId)}`);
  });
  router.post(`${prefix}/logout-all`, (req, res) => {
    if (rejectCrossOrigin(req, res)) {
      return;
    }
    res.append("Set-Cookie", buildClearCookieHeader(STAFF_COOKIE_NAME, { secure: secureCookie }));
    res.redirect(303, `${issuerStr}/session/end-all`);
  });
  const reportBreakGlass = createBreakGlassReporter({
    issuerUrl: issuerStr,
    clientId: options.clientId,
    clientSecret: options.clientSecret
  });
  return {
    router,
    identify,
    requireStaff,
    readStaff,
    renderNoAccess,
    breakGlassEnabled: isBreakGlassEnabled,
    reportBreakGlass,
    close: () => {
      flowReporter.close();
      revocations.close();
    }
  };
}

// src/index.ts
function createDaosAuth(options) {
  return buildDaosAuth(options);
}
export {
  STAFF_COOKIE_KEY_LABEL,
  STAFF_COOKIE_NAME,
  TX_COOKIE_KEY_LABEL,
  TX_COOKIE_NAME,
  assertCookieSecret,
  buildClearCookieHeader,
  buildDaosAuthCookieHeader,
  buildTxCookieHeader,
  createDaosAuth,
  deriveCookieSigningKey,
  isApiRequest,
  isNonNavigateFetch,
  parseCookies,
  renderCentralUnavailable,
  renderNoAccess,
  sanitizeReturnTo,
  signCookieJson,
  signStaffCookie,
  verifyCookieJson,
  verifyStaffCookie,
  verifyTxCookie
};
