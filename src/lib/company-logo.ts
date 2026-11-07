export const LOGO_MAX_BYTES = 5 * 1024 * 1024;
export const LOGO_ACCEPT = ".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp";
const extensions: Record<string, string[]> = {
  "image/png": ["png"],
  "image/jpeg": ["jpg", "jpeg"],
  "image/webp": ["webp"],
};
export async function validateCompanyLogo(file: File) {
  const extension = file.name.split(".").pop()?.toLowerCase() || "";
  if (!extensions[file.type]?.includes(extension))
    throw Error("Formato inválido. Envie PNG, JPEG/JPG ou WebP.");
  if (!file.size) throw Error("O arquivo está vazio.");
  if (file.size > LOGO_MAX_BYTES) throw Error("A logo deve ter até 5 MB.");
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const starts = (signature: number[], offset = 0) =>
    signature.every((byte, index) => bytes[index + offset] === byte);
  const valid =
    file.type === "image/png"
      ? starts([137, 80, 78, 71, 13, 10, 26, 10])
      : file.type === "image/jpeg"
        ? starts([255, 216, 255])
        : starts([82, 73, 70, 70]) && starts([87, 69, 66, 80], 8);
  if (!valid) throw Error("O conteúdo do arquivo não corresponde ao formato de imagem informado.");
}
export function companyLogoPath(companyId: string, mime: string, token: string) {
  if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(companyId))
    throw Error("Imobiliária inválida.");
  if (!extensions[mime] || !/^[\w-]+$/.test(token)) throw Error("Formato de arquivo inválido.");
  return `${companyId}/logo-${token}.${extensions[mime][0]}`;
}
