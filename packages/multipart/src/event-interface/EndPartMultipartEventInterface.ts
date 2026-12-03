/**
 * Event emitted after a multipart part's body finishes.
 */
export interface EndPartMultipartEventInterface extends AsyncDisposable {
  name: "endPart"
}
