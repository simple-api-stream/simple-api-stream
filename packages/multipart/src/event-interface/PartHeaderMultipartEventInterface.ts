/**
 * Event emitted for each header line within a multipart part.
 */
export interface PartHeaderMultipartEventInterface extends AsyncDisposable {
  name: "partHeader"
  key: string
  value: string
}
