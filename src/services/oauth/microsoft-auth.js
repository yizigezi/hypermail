import { request } from '../http/falcon-request.js'
import { GRAPH_SCOPES, MICROSOFT_CLIENT_ID, OAUTH_BASE_URL } from '../../config/mail.js'
import { DeviceCodeAuth } from './device-code.js'
import { PersistentTokenStore } from './token-store.js'
import { TokenManager } from './token-manager.js'

const config = {
  clientId: MICROSOFT_CLIENT_ID,
  oauthBaseUrl: OAUTH_BASE_URL,
  scopes: GRAPH_SCOPES
}

export const deviceCodeAuth = new DeviceCodeAuth(request, config)
export const tokenManager = new TokenManager(deviceCodeAuth, new PersistentTokenStore())
