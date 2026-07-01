export interface Screenshot {
  viewport: "desktop" | "mobile";
  path: string;
}

export interface VisionProvider {
  /** Returns the raw (unvalidated) critique object the model produced. */
  critique(screenshots: Screenshot[], context: { slug: string }): Promise<unknown>;
}
