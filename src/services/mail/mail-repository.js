import { GraphClient } from './graph-client.js'

export class MailRepository {
  constructor(graphClient) { this.graph = graphClient }
  listInbox(top) { return this.graph.get('/me/mailFolders/inbox/messages?$top=' + (top || 20) + '&$select=id,subject,from,receivedDateTime,isRead,bodyPreview') }
  getMessage(id) { return this.graph.get('/me/messages/' + encodeURIComponent(id) + '?$select=id,subject,from,toRecipients,ccRecipients,receivedDateTime,body,bodyPreview,isRead') }
  sendMessage(message) { return this.graph.post('/me/sendMail', { message, saveToSentItems: true }) }
}
