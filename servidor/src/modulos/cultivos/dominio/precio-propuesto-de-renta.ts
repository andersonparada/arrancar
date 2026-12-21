/** De dónde sale el precio que la pantalla del cierre propone para valuar lo que falta de renta. */
export type OrigenDelPrecioPropuesto = 'cosecha_reciente' | 'referencia' | 'ultimo_devengo';

export interface PrecioPropuesto {
  /** Quetzales por unidad, hasta seis decimales. */
  valor: string;
  origen: OrigenDelPrecioPropuesto;
}

/** Una cosecha del ciclo con lo que hace falta para sacar su precio por unidad. */
export interface CosechaParaPrecio {
  articuloId: string;
  fecha: string;
  cantidadEnDiezmilesimas: number;
  valorDeReferenciaCentavos: number | null;
}

const textoDelPrecio = (millonesimas: bigint): string =>
  `${millonesimas / 1_000_000n}.${String(millonesimas % 1_000_000n).padStart(6, '0')}`;

/** El precio por unidad que se copió en la cosecha: valor ÷ cantidad, en millonésimas de quetzal, con la mitad hacia arriba. */
function precioDeLaCosecha(cosecha: CosechaParaPrecio): bigint | null {
  const { cantidadEnDiezmilesimas, valorDeReferenciaCentavos } = cosecha;
  if (valorDeReferenciaCentavos === null || cantidadEnDiezmilesimas <= 0) return null;
  const cantidad = BigInt(cantidadEnDiezmilesimas);
  const bruto = BigInt(valorDeReferenciaCentavos) * 100_000_000n;
  const precio = (bruto * 2n + cantidad) / (cantidad * 2n);
  return precio > 0n ? precio : null;
}

/** La cosecha más reciente del artículo con precio copiado; si hay fecha de último devengo, solo cuenta una posterior. */
function cosechaReciente(
  cosechas: readonly CosechaParaPrecio[],
  entrada: { articuloId: string; fechaDelUltimoDevengo: string | null },
): bigint | null {
  const { articuloId, fechaDelUltimoDevengo } = entrada;
  const candidatas = cosechas
    .filter((c) => c.articuloId === articuloId && precioDeLaCosecha(c) !== null)
    .filter((c) => fechaDelUltimoDevengo === null || c.fecha > fechaDelUltimoDevengo)
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
  return candidatas[0] ? precioDeLaCosecha(candidatas[0]) : null;
}

/**
 * El precio que se propone para lo que falta de renta (decisión 9 de la tercera revisión de CU-8): el de la cosecha más
 * reciente del mismo artículo en el ciclo; si no hay o es más vieja que el último devengo, el de referencia a la fecha del
 * cierre; y, sin ninguno de los dos, el valor del último devengo. Nulo si no hay con qué proponer.
 */
export function precioPropuestoDeRenta(
  cosechas: readonly CosechaParaPrecio[],
  entrada: {
    articuloId: string;
    fechaDelUltimoDevengo: string | null;
    valorDeCatalogo: string | null;
    ultimoValorUnitario: string | null;
  },
): PrecioPropuesto | null {
  const deCosecha = cosechaReciente(cosechas, entrada);
  if (deCosecha !== null) return { valor: textoDelPrecio(deCosecha), origen: 'cosecha_reciente' };
  if (entrada.valorDeCatalogo !== null) return { valor: entrada.valorDeCatalogo, origen: 'referencia' };
  if (entrada.ultimoValorUnitario !== null) return { valor: entrada.ultimoValorUnitario, origen: 'ultimo_devengo' };
  return null;
}
