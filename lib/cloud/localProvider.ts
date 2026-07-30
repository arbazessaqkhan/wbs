import { promises as fs } from 'fs';
import path from 'path';
import { StorageProvider } from './storage';

/**
 * Simple filesystem based storage provider for local development.
 * Files are stored under the project's `public/uploads` directory.
 */
export class LocalProvider implements StorageProvider {
  private baseDir: string;

  constructor() {
    // Resolve to absolute path of the uploads folder.
    this.baseDir = path.join(process.cwd(), 'public', 'uploads');
  }

  private async ensureDir(key: string) {
    const dir = path.dirname(path.join(this.baseDir, key));
    await fs.mkdir(dir, { recursive: true });
  }

  async upload(key: string, data: Buffer, mimeType: string): Promise<string> {
    await this.ensureDir(key);
    const filePath = path.join(this.baseDir, key);
    await fs.writeFile(filePath, data);
    // Return a public URL path relative to the server root.
    return `/uploads/${key.replace(/\\\\/g, '/')}`;
  }

  async delete(key: string): Promise<void> {
    const filePath = path.join(this.baseDir, key);
    await fs.unlink(filePath).catch(() => {}); // ignore if missing
  }

  async getUrl(key: string): Promise<string> {
    // For local provider the URL is the same as upload returns.
    return `/uploads/${key.replace(/\\\\/g, '/')}`;
  }

  async listVersions(baseKey: string): Promise<string[]> {
    const dirPath = path.join(this.baseDir, baseKey);
    try {
      const files = await fs.readdir(dirPath);
      return files.map((f) => `${baseKey}/${f}`);
    } catch {
      return [];
    }
  }
}
