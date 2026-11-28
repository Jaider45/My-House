import type { ConfigS3 } from "./s3";

/**
 * Configuración S3 de la integración «r2» (consola o variables R2_*). El endpoint propio y la región sirven para
 * probar contra otro S3 (el de Supabase local en las pruebas); en R2 basta el ID de la cuenta.
 */
export function configR2(v: Record<string, string | undefined>): ConfigS3 | null {
  const endpoint = v.endpoint?.trim() || (v.cuenta_id?.trim() ? `https://${v.cuenta_id.trim()}.r2.cloudflarestorage.com` : "");
  if (!endpoint || !v.bucket?.trim() || !v.access_key_id?.trim() || !v.secret_access_key?.trim()) return null;
  return {
    endpoint,
    region: v.region?.trim() || "auto",
    bucket: v.bucket.trim(),
    accessKeyId: v.access_key_id.trim(),
    secretAccessKey: v.secret_access_key.trim(),
  };
}
