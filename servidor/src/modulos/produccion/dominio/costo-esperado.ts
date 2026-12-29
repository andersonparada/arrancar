import { aCantidad, aCentavos, aCostoUnitario, deCentavos, dividir } from './decimales.js';

/** Cuánto cuesta una tanda: los ingredientes a su costo de hoy y, si la empresa los suma, sueldos y gas. */
export function costoEsperado(tanda: {
  ingredientes: ReadonlyArray<{ cantidadBase: string; costoUnitario: string }>;
  manoDeObra: string;
  gastosIndirectos: string;
  rendimiento: string;
}): { total: string; porUnidad: string } {
  const { ingredientes, manoDeObra, gastosIndirectos, rendimiento } = tanda;
  // Diezmilésimas por millonésimas: cada renglón se redondea a centavos.
  const deIngredientes = ingredientes.reduce(
    (suma, i) => suma + dividir(aCantidad(i.cantidadBase) * aCostoUnitario(i.costoUnitario), 100_000_000n),
    0n,
  );
  const total = deIngredientes + aCentavos(manoDeObra) + aCentavos(gastosIndirectos);
  return { total: deCentavos(total), porUnidad: deCentavos(dividir(total * 10_000n, aCantidad(rendimiento))) };
}
