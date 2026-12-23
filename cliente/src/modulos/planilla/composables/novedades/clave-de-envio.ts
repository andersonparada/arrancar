/** La clave de idempotencia de un envío y de qué contenido es. */
export interface ClaveDeEnvio {
  firma: string;
  clave: string;
}

/**
 * La clave para mandar este contenido (novedades, una jornada o un reparto): si es el mismo contenido que el intento anterior (un reintento tras un corte de
 * red), se reusa la clave y el servidor no repite lo guardado; si cambió algo, es un envío nuevo con clave nueva.
 */
export function claveParaElEnvio(
  previa: ClaveDeEnvio | null,
  contenido: unknown,
  generar: () => string = () => crypto.randomUUID(),
): ClaveDeEnvio {
  const firma = JSON.stringify(contenido);
  return previa?.firma === firma ? previa : { firma, clave: generar() };
}

/**
 * Guarda la clave del último envío: un reintento del mismo contenido lleva la misma clave (si el primer envío sí llegó, el
 * servidor no lo repite) y, cuando el envío sale bien, se olvida.
 */
export function usarClaveDeEnvio() {
  let previa: ClaveDeEnvio | null = null;
  return {
    para(contenido: unknown): string {
      previa = claveParaElEnvio(previa, contenido);
      return previa.clave;
    },
    olvidar(): void {
      previa = null;
    },
  };
}
