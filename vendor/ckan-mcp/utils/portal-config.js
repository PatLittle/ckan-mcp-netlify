import portalsConfig from '../portals.json' with { type: "json" };
function normalizeUrl(url) {
    return url.replace(/\/$/, '');
}
function extractHostname(url) {
    try {
        return new URL(url).hostname;
    }
    catch {
        return null;
    }
}
export function getPortalConfig(serverUrl) {
    const cleanServerUrl = normalizeUrl(stripApiPath(serverUrl));
    const portal = portalsConfig.portals.find((p) => {
        const mainUrl = normalizeUrl(p.api_url);
        const aliases = (p.api_url_aliases || []).map(normalizeUrl);
        return mainUrl === cleanServerUrl || aliases.includes(cleanServerUrl);
    });
    return portal || null;
}
/**
 * Looked up by hostname, not by exact URL: a host that left CKAN has left it for
 * every path, port and spelling, and the request router already resolves configured
 * portals by hostname — `https://CATALOG.DATA.GOV:443/` must get the same answer.
 */
export function getPortalMigration(serverUrl) {
    const hostname = extractHostname(serverUrl);
    if (!hostname)
        return null;
    const portal = portalsConfig.portals.find((p) => [p.api_url, ...(p.api_url_aliases || [])].some((url) => extractHostname(url) === hostname));
    return portal?.migrated ?? null;
}
export function getPortalSearchConfig(serverUrl) {
    const portal = getPortalConfig(serverUrl);
    const defaults = portalsConfig.defaults?.search || {};
    return {
        force_text_field: portal?.search?.force_text_field ?? defaults.force_text_field ?? false
    };
}
/** Returns true if the portal has an explicit force_text_field setting in portals.json */
export function isPortalSearchExplicitlyConfigured(serverUrl) {
    const portal = getPortalConfig(serverUrl);
    return portal?.search?.force_text_field !== undefined;
}
/**
 * Drop an API path copied into `server_url` (`.../api/3/action`, `.../api/3`, `.../api`):
 * the server appends `/api/3/action` itself, so leaving it in doubles the path and the
 * portal answers 404.
 */
export function stripApiPath(serverUrl) {
    return serverUrl.replace(/\/api(?:\/3(?:\/action)?)?\/?$/i, '');
}
export function normalizePortalUrl(serverUrl) {
    return normalizeUrl(stripApiPath(serverUrl));
}
export function getPortalApiUrlForHostname(hostname) {
    const portal = portalsConfig.portals.find((p) => {
        const urls = [p.api_url, ...(p.api_url_aliases || [])];
        return urls.some((url) => extractHostname(url) === hostname);
    });
    return portal ? normalizeUrl(portal.api_url) : null;
}
export function getPortalHvdConfig(serverUrl) {
    const portal = getPortalConfig(serverUrl);
    return portal?.hvd ?? null;
}
/** Lookup by SPARQL endpoint URL (used by sparql.ts to determine method) */
export function getSparqlConfig(endpointUrl) {
    const cleanUrl = normalizeUrl(endpointUrl);
    const portal = portalsConfig.portals.find((p) => p.sparql && normalizeUrl(p.sparql.endpoint_url) === cleanUrl);
    return portal?.sparql ?? null;
}
/** Lookup by CKAN server URL (used by status.ts to show SPARQL endpoint) */
export function getPortalSparqlConfig(serverUrl) {
    const portal = getPortalConfig(serverUrl);
    return portal?.sparql ?? null;
}
export function getPortalApiPath(serverUrl) {
    const portal = getPortalConfig(serverUrl);
    return portal?.api_path || '/api/3/action';
}
/**
 * The action endpoint base a request to `serverUrl` really goes to: configured
 * portals are routed by hostname, as `makeCkanRequest` does, so a link built from
 * the caller's spelling can miss the API (data.gov.au answers only under /data).
 */
export function getPortalActionBase(serverUrl) {
    serverUrl = stripApiPath(serverUrl);
    let base = serverUrl;
    try {
        base = getPortalApiUrlForHostname(new URL(serverUrl).hostname) ?? serverUrl;
    }
    catch {
        // Keep the provided URL if parsing fails
    }
    base = base.replace(/\/$/, '');
    return `${base}${getPortalApiPath(base)}`;
}
export function requiresMultilingualNormalization(serverUrl) {
    const portal = getPortalConfig(serverUrl);
    return portal?.normalize === 'multilingual';
}
