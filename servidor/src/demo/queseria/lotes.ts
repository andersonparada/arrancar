/** Como el mostrador: de cada artículo con lotes sale primero el que vence primero. Cantidades en diezmilésimas. */
export interface LoteConExistencia {
  id: string;
  fechaDeVencimiento: string | null;
  disponible: string;
}

const enDiezmilesimas = (cantidad: string | number): number => Math.round(Number(cantidad) * 10_000);

export function lotesPorVencer(
  lotes: readonly LoteConExistencia[],
  cantidad: number,
): { loteId: string; cantidad: string }[] {
  const porVencer = [...lotes].sort((a, b) => (a.fechaDeVencimiento ?? '').localeCompare(b.fechaDeVencimiento ?? ''));
  let resto = enDiezmilesimas(cantidad);
  return porVencer.flatMap(({ id, disponible }) => {
    const parte = Math.min(resto, enDiezmilesimas(disponible));
    resto -= parte;
    return parte > 0 ? [{ loteId: id, cantidad: String(parte / 10_000) }] : [];
  });
}
