import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, normalize } from "node:path";
import { GetObjectCommand, PutObjectCommand, S3Client, CreateBucketCommand, HeadBucketCommand } from "@aws-sdk/client-s3";

/**
 * Armazenamento de arquivos:
 *  - Vercel Blob (privado) quando BLOB_READ_WRITE_TOKEN existe (publicação na Vercel);
 *  - S3/MinIO quando S3_ENDPOINT está definido (Docker Compose);
 *  - disco (./armazenamento) nos demais casos, útil em desenvolvimento.
 * Os arquivos nunca ficam públicos: são entregues por /api/arquivos/[id], que confere o acesso.
 */
export interface Armazenamento {
  gravar(chave: string, dados: Buffer, mime: string): Promise<void>;
  ler(chave: string): Promise<Buffer | null>;
}

class Disco implements Armazenamento {
  constructor(private raiz: string) {}
  private caminho(chave: string) {
    const p = normalize(join(this.raiz, chave));
    if (!p.startsWith(normalize(this.raiz))) throw new Error("chave inválida");
    return p;
  }
  async gravar(chave: string, dados: Buffer) {
    const p = this.caminho(chave);
    await mkdir(dirname(p), { recursive: true });
    await writeFile(p, dados);
  }
  async ler(chave: string) {
    try {
      return await readFile(this.caminho(chave));
    } catch {
      return null;
    }
  }
}

class S3 implements Armazenamento {
  private cliente: S3Client;
  private bucketPronto: Promise<void> | null = null;
  constructor(private bucket: string) {
    this.cliente = new S3Client({
      endpoint: process.env.S3_ENDPOINT,
      region: process.env.S3_REGION ?? "us-east-1",
      forcePathStyle: true,
      credentials: { accessKeyId: process.env.S3_ACCESS_KEY ?? "", secretAccessKey: process.env.S3_SECRET_KEY ?? "" },
    });
  }
  private garantirBucket() {
    this.bucketPronto ??= this.cliente
      .send(new HeadBucketCommand({ Bucket: this.bucket }))
      .then(() => undefined)
      .catch(async () => {
        await this.cliente.send(new CreateBucketCommand({ Bucket: this.bucket }));
      });
    return this.bucketPronto;
  }
  async gravar(chave: string, dados: Buffer, mime: string) {
    await this.garantirBucket();
    await this.cliente.send(new PutObjectCommand({ Bucket: this.bucket, Key: chave, Body: dados, ContentType: mime }));
  }
  async ler(chave: string) {
    try {
      const r = await this.cliente.send(new GetObjectCommand({ Bucket: this.bucket, Key: chave }));
      return r.Body ? Buffer.from(await r.Body.transformToByteArray()) : null;
    } catch {
      return null;
    }
  }
}

class VercelBlob implements Armazenamento {
  async gravar(chave: string, dados: Buffer, mime: string) {
    const { put } = await import("@vercel/blob");
    await put(chave, dados, { access: "private", contentType: mime, addRandomSuffix: false, allowOverwrite: true });
  }
  async ler(chave: string) {
    try {
      const { get } = await import("@vercel/blob");
      const r = await get(chave, { access: "private" });
      if (!r || r.statusCode !== 200) return null;
      return Buffer.from(await new Response(r.stream).arrayBuffer());
    } catch {
      return null;
    }
  }
}

let instancia: Armazenamento | undefined;
export function armazenamento(): Armazenamento {
  instancia ??= process.env.BLOB_READ_WRITE_TOKEN
    ? new VercelBlob()
    : process.env.S3_ENDPOINT
      ? new S3(process.env.S3_BUCKET ?? "ifg-gead")
      : new Disco(process.env.ARMAZENAMENTO_DIR ?? join(process.cwd(), "armazenamento"));
  return instancia;
}
