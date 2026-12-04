// Replace with the Client ID of your Microsoft Entra public-client app.
// No client secret belongs in a device-side Miniapp.
export const MICROSOFT_CLIENT_ID = '66565091-1eed-4676-91d5-35b90c2d5af5'
export const MICROSOFT_TENANT = 'common'
export const GRAPH_BASE_URL = 'https://graph.microsoft.com/v1.0'
export const OAUTH_BASE_URL = 'https://login.microsoftonline.com/' + MICROSOFT_TENANT + '/oauth2/v2.0'
export const GRAPH_SCOPES = ['openid', 'profile', 'offline_access', 'https://graph.microsoft.com/Mail.Read', 'https://graph.microsoft.com/Mail.Send']
