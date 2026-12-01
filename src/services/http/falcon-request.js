/**
 * HTTP transport seam. Implement this adapter against the actual Falcon request API
 * after validating its async callback/promise contract on the X5 runtime.
 * Keep UI and Graph code independent from Falcon-specific details.
 */
export class FalconRequest {
  request(options) {
    return Promise.reject(new Error('Falcon request adapter is not connected yet'))
  }
}
