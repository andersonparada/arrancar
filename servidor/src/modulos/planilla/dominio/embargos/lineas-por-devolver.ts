/** Cómo se arma una solicitud de devolución con las líneas devolvibles: de un solo beneficiario y sin pasar de ellas. */

export interface LineaPorRepartir {
  lineaDeReciboId: string;
  /** Lo que de la línea se puede pedir hoy, en centavos. */
  devolvible: number;
  retenido: number;
  correcto: number;
  rehecho: Record<string, number>;
}

/** Cada solicitud devuelve dinero de un beneficiario: el de la línea más antigua. */
export function deUnSoloBeneficiario<L extends LineaPorRepartir>(
  lineas: readonly L[],
  beneficiarioDe: (lineaId: string) => string | null,
): L[] {
  const primera = lineas[0];
  if (!primera) return [];
  const suyo = beneficiarioDe(primera.lineaDeReciboId);
  return lineas.filter(({ lineaDeReciboId }) => beneficiarioDe(lineaDeReciboId) === suyo);
}

export const totalDevolvible = (lineas: readonly LineaPorRepartir[]): number =>
  lineas.reduce((suma, { devolvible }) => suma + devolvible, 0);

/** Reparte `monto` en las líneas, en el orden en que llegan. */
export function repartirLaDevolucion(lineas: readonly LineaPorRepartir[], monto: number) {
  let falta = monto;
  return lineas.flatMap(({ devolvible, ...linea }) => {
    const toma = Math.min(falta, devolvible);
    falta -= toma;
    return toma > 0 ? [{ ...linea, monto: toma }] : [];
  });
}
