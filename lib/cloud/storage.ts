export interface StorageProvider {
  /**
   * Upload a file buffer and return a publicly accessible URL.
   * @param key Unique storage key (e.g., path within bucket).
   * @param data Buffer containing the file data.
   * @param mimeType MIME type of the file.
   */
  upload(key: string, data: Buffer, mimeType: string): Promise<string>;

  /**
   * Deletes a stored object identified by the key.
   */
  delete(key: string): Promise<void>;

  /**
   * Retrieves a public URL for an object. May be a signed URL if required.
   */
  getUrl(key: string): Promise<string>;

  /**
   * Lists all version keys for a given base key (e.g., "projectId/docId/").
   */
  listVersions(baseKey: string): Promise<string[]>;
}

let provider: StorageProvider | null = null;

export function getStorageProvider(): StorageProvider {
  if (provider) return provider;
  const type = (process.env.STORAGE_PROVIDER || "local").toLowerCase();
  if (type === "s3") {
    const { S3Provider } = require("./s3Provider");
    provider = new S3Provider();
  } else {
    const { LocalProvider } = require("./localProvider");
    provider = new LocalProvider();
  }
  return provider!;
}
