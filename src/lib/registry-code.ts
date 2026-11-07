export const PROPERTY_PHOTO_MAX_BYTES = 15 * 1024 * 1024;
export const PROPERTY_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
export function validatePropertyPhoto(file: { size: number; type: string }) {
  if (
    file.size > PROPERTY_PHOTO_MAX_BYTES ||
    !(PROPERTY_PHOTO_TYPES as readonly string[]).includes(file.type)
  )
    throw new Error("Use uma imagem JPG, PNG, WebP ou GIF com até 15 MB.");
}

export type PostalAddress = Partial<Record<"street" | "neighborhood" | "city" | "state", string>>;
export function createPostalCodeAutofill(options: {
  read: (name: string) => string;
  write: (name: string, value: string) => void;
  fetchAddress: (cep: string, signal: AbortSignal) => Promise<PostalAddress>;
  onStatus?: (message: string) => void;
}) {
  let controller: AbortController | undefined,
    generation = 0;
  const revisions: Record<string, number> = {};
  const names = ["street", "neighborhood", "city", "state"] as const;
  const cancel = () => {
    generation++;
    controller?.abort();
  };
  return {
    cancel,
    markEdited: (field: string) => {
      revisions[field] = (revisions[field] || 0) + 1;
    },
    lookup: async (value: string) => {
      cancel();
      const cep = value.replace(/\D/g, "");
      if (!/^\d{8}$/.test(cep)) {
        options.onStatus?.("");
        return;
      }
      controller = new AbortController();
      const activeController = controller,
        current = generation;
      const original = Object.fromEntries(
        names.map((name) => [name, { value: options.read(name), revision: revisions[name] || 0 }]),
      );
      const timeout = setTimeout(() => activeController.abort(), 10000);
      options.onStatus?.("Consultando CEP…");
      try {
        const address = await options.fetchAddress(cep, activeController.signal);
        if (current !== generation || activeController.signal.aborted) return;
        for (const name of names) {
          const next = address[name];
          if (
            typeof next === "string" &&
            next &&
            (revisions[name] || 0) === original[name].revision &&
            options.read(name) === original[name].value
          )
            options.write(name, next);
        }
        options.onStatus?.("Endereço consultado. Confira número e complemento.");
      } catch (error) {
        if (current !== generation) return;
        options.onStatus?.(
          activeController.signal.aborted
            ? "Consulta de CEP demorou demais. Preencha o endereço manualmente."
            : error instanceof Error
              ? error.message
              : "Não foi possível consultar o CEP. Preencha manualmente.",
        );
      } finally {
        clearTimeout(timeout);
      }
    },
  };
}

export async function fetchPostalAddress(cep: string, signal: AbortSignal): Promise<PostalAddress> {
  const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`, { signal });
  if (!response.ok)
    throw new Error("Consulta de CEP indisponível. Preencha o endereço manualmente.");
  const data = await response.json();
  if (data.erro) throw new Error("CEP não encontrado. Preencha o endereço manualmente.");
  return {
    street: data.logradouro,
    neighborhood: data.bairro,
    city: data.localidade,
    state: data.uf,
  };
}
