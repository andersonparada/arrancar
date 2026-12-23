/**
 * La clave que evita registrar dos veces un mismo pago: se repite mientras lo enviado no cambie (doble toque o
 * reintento tras un corte) y es nueva cuando cambia algo o cuando ya se registró.
 */
export function crearClaveDeIdempotencia(nueva: () => string = () => crypto.randomUUID()) {
  let intento: { clave: string; contenido: string } | null = null;
  return {
    para(contenido: unknown): string {
      const texto = JSON.stringify(contenido);
      if (intento?.contenido !== texto) intento = { clave: nueva(), contenido: texto };
      return intento.clave;
    },
    olvidar(): void {
      intento = null;
    },
  };
}
