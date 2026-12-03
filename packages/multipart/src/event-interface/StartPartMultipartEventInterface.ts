/**
 * Event emitted when a new multipart part begins (after its opening boundary).
 */
export interface StartPartMultipartEventInterface extends AsyncDisposable {
  name: "startPart"
}
