/** La clave de idempotencia de un intento y de qué contenido es. */
interface ClaveDeIntento {
  firma: string;
  clave: string;
}

/**
 * La clave para mandar este contenido: si es igual al del intento anterior (un reintento tras un corte de red o un doble
 * clic), se reusa y el servidor no repite el pago; si cambió algo, es un intento nuevo con clave nueva.
 */
export function claveParaElIntento(
  previa: ClaveDeIntento | null,
  contenido: unknown,
  generar: () => string = () => crypto.randomUUID(),
): ClaveDeIntento {
  const firma = JSON.stringify(contenido);
  return previa?.firma === firma ? previa : { firma, clave: generar() };
}

/** Guarda la clave del último intento; al salir bien se olvida. */
export function usarClaveDeIntento() {
  let previa: ClaveDeIntento | null = null;
  return {
    para(contenido: unknown): string {
      previa = claveParaElIntento(previa, contenido);
      return previa.clave;
    },
    olvidar(): void {
      previa = null;
    },
  };
}
