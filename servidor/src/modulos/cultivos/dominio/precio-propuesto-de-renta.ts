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

const MS_POR_DIA = 86_400_000;

/** El último día del mes que empieza en `mes` (`AAAA-MM-01`). */
export function ultimoDiaDelMes(mes: string): string {
  const [anio = 0, numero = 1] = mes.split('-').map(Number);
  return new Date(Date.UTC(anio, numero, 0)).toISOString().slice(0, 10);
}

/**
 * ¿Pasaron más de `dias` desde el último día del mes del último devengo hasta la fecha del cierre? El devengo es por mes,
 * así que la antigüedad se cuenta desde el último día de ese mes; con 0 el aviso está apagado.
 */
export function devengoEsAntiguo(entrada: { mes: string | null; fechaDelCierre: string; dias: number }): boolean {
  if (entrada.mes === null || entrada.dias <= 0) return false;
  const desde = Date.parse(`${ultimoDiaDelMes(entrada.mes)}T00:00:00Z`);
  return Math.round((Date.parse(`${entrada.fechaDelCierre}T00:00:00Z`) - desde) / MS_POR_DIA) > entrada.dias;
}

/** La cosecha más reciente del artículo con precio copiado; si hay mes de último devengo, solo cuenta una de un mes posterior. */
function cosechaReciente(
  cosechas: readonly CosechaParaPrecio[],
  entrada: { articuloId: string; mesDelUltimoDevengo: string | null },
): bigint | null {
  const { articuloId, mesDelUltimoDevengo } = entrada;
  const ultimoDia = mesDelUltimoDevengo === null ? null : ultimoDiaDelMes(mesDelUltimoDevengo);
  const candidatas = cosechas
    .filter((c) => c.articuloId === articuloId && precioDeLaCosecha(c) !== null)
    .filter((c) => ultimoDia === null || c.fecha > ultimoDia)
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
  return candidatas[0] ? precioDeLaCosecha(candidatas[0]) : null;
}

/**
 * El precio que se propone para lo que falta de renta (respuesta del 2026-12-21 a los hallazgos de CU-8c; lo que anota
 * quien cierra va antes, en la pantalla): el del último devengo; si ese devengo es antiguo (más de `dias` desde el fin de
 * su mes), el precio en finca de la cosecha más reciente de un mes posterior; y, al final, el de referencia del catálogo
 * (el vigente hoy: el catálogo no guarda historial). Sin devengos, la cosecha más reciente. Nulo si no hay con qué.
 */
export function precioPropuestoDeRenta(
  cosechas: readonly CosechaParaPrecio[],
  entrada: {
    articuloId: string;
    mesDelUltimoDevengo: string | null;
    valorDeCatalogo: string | null;
    ultimoValorUnitario: string | null;
    /** Cuándo se cierra y cuántos días hacen antiguo un devengo. */
    cierre: { fecha: string; dias: number };
  },
): PrecioPropuesto | null {
  const { mesDelUltimoDevengo, ultimoValorUnitario, cierre } = entrada;
  const antiguo = devengoEsAntiguo({ mes: mesDelUltimoDevengo, fechaDelCierre: cierre.fecha, dias: cierre.dias });
  if (ultimoValorUnitario !== null && !antiguo) return { valor: ultimoValorUnitario, origen: 'ultimo_devengo' };
  const deCosecha = cosechaReciente(cosechas, entrada);
  if (deCosecha !== null) return { valor: textoDelPrecio(deCosecha), origen: 'cosecha_reciente' };
  if (ultimoValorUnitario !== null) return { valor: ultimoValorUnitario, origen: 'ultimo_devengo' };
  if (entrada.valorDeCatalogo !== null) return { valor: entrada.valorDeCatalogo, origen: 'referencia' };
  return null;
}
