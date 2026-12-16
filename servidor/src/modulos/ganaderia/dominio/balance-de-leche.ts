import type { Especie } from './especies.js';
import { aCentilitros, deCentilitros } from './litros.js';

export type PeriodoDeEntregas = 'quincena' | 'mes';

/** Un ordeño tal como lo lee el balance. */
export interface OrdenoParaBalance {
  fecha: string;
  localidadId: string;
  especie: Especie;
  litrosTotales: string;
  litrosEntregados: string;
  litrosATerneros: string;
  litrosConsumoInterno: string;
  litrosDescartados: string;
  litrosMerma: string;
}

/** Una entrega con la fecha, la finca y la especie del ordeño del que salió. */
export interface EntregaParaBalance {
  fecha: string;
  localidadId: string;
  especie: Especie;
  compradorId: string | null;
  comprador: string;
  litros: string;
}

/** Los litros de un control lechero con la finca actual de la hembra y su especie. */
export interface ControlParaBalance {
  fecha: string;
  localidadId: string;
  especie: Especie;
  litros: string;
}

/** Producida = entregada + terneros + consumo + descarte + merma, por mes, finca y especie. */
export interface FilaDelBalance {
  mes: string;
  localidadId: string;
  /** El nombre de la finca, para que ni la pantalla ni el Excel dependan del catálogo. */
  localidadNombre: string;
  especie: Especie;
  producida: string;
  entregada: string;
  aTerneros: string;
  consumoInterno: string;
  descartada: string;
  merma: string;
  /** La merma sobre lo producido, en por ciento con dos decimales. */
  mermaPorcentaje: number;
}

export interface EntregasDeUnComprador {
  periodo: string;
  compradorId: string | null;
  comprador: string;
  litros: string;
}

/** El día con control lechero: lo que midieron las hembras contra lo que dijo el tanque. */
export interface ControlContraTanque {
  fecha: string;
  localidadId: string;
  localidadNombre: string;
  especie: Especie;
  litrosControlados: string;
  litrosDelTanque: string;
  diferencia: string;
}

export interface BalanceDeLeche {
  resumen: FilaDelBalance[];
  entregasPorComprador: EntregasDeUnComprador[];
  controlContraTanque: ControlContraTanque[];
}

type Acumulador = Map<string, number[]>;

/** Suma, por llave, cada columna de centilitros que dé `columnas`. */
function agrupar<T>(
  filas: readonly T[],
  { llave, columnas }: { llave: (f: T) => string; columnas: (f: T) => number[] },
) {
  const acumulado: Acumulador = new Map();
  for (const fila of filas) {
    const suma = acumulado.get(llave(fila)) ?? [];
    columnas(fila).forEach((valor, indice) => (suma[indice] = (suma[indice] ?? 0) + valor));
    acumulado.set(llave(fila), suma);
  }
  return acumulado;
}

const SEPARADOR = '|';

/** Los nombres de las fincas por su id. */
export type NombresDeFincas = ReadonlyMap<string, string>;

const nombreDe = (nombres: NombresDeFincas, localidadId: string): string => nombres.get(localidadId) ?? 'Otra finca';

/** El período al que pertenece una fecha `AAAA-MM-DD`: el mes (`AAAA-MM`) o la quincena (`AAAA-MM-Q1` o `-Q2`). */
export function periodoDe(fecha: string, periodo: PeriodoDeEntregas): string {
  const mes = fecha.slice(0, 7);
  if (periodo === 'mes') return mes;
  return `${mes}-${Number(fecha.slice(8, 10)) <= 15 ? 'Q1' : 'Q2'}`;
}

const LITROS_DEL_ORDENO = [
  'litrosTotales',
  'litrosEntregados',
  'litrosATerneros',
  'litrosConsumoInterno',
  'litrosDescartados',
  'litrosMerma',
] as const;

type SumasDelOrdeno = [number, number, number, number, number, number];

function filaDelBalance(clave: string, sumas: number[], nombres: NombresDeFincas): FilaDelBalance {
  const [mes, localidadId, especie] = clave.split(SEPARADOR) as [string, string, Especie];
  const [producida, entregada, aTerneros, consumoInterno, descartada, merma] = sumas as SumasDelOrdeno;
  return {
    mes,
    localidadId,
    localidadNombre: nombreDe(nombres, localidadId),
    especie,
    producida: deCentilitros(producida),
    entregada: deCentilitros(entregada),
    aTerneros: deCentilitros(aTerneros),
    consumoInterno: deCentilitros(consumoInterno),
    descartada: deCentilitros(descartada),
    merma: deCentilitros(merma),
    mermaPorcentaje: porcentajeDeMerma(merma, producida),
  };
}

/** La merma sobre lo producido, en por ciento con dos decimales. */
const porcentajeDeMerma = (merma: number, producida: number): number =>
  producida > 0 ? Math.round((merma * 10000) / producida) / 100 : 0;

function resumir(ordenos: readonly OrdenoParaBalance[], nombres: NombresDeFincas): FilaDelBalance[] {
  const columnas = (o: OrdenoParaBalance) => LITROS_DEL_ORDENO.map((campo) => aCentilitros(o[campo]));
  const llave = (o: OrdenoParaBalance) => [o.fecha.slice(0, 7), o.localidadId, o.especie].join(SEPARADOR);
  return [...agrupar(ordenos, { llave, columnas })]
    .sort()
    .map(([clave, sumas]) => filaDelBalance(clave, sumas, nombres));
}

function entregasPorComprador(entregas: readonly EntregaParaBalance[], periodo: PeriodoDeEntregas) {
  const nombres = new Map<string, EntregaParaBalance>();
  const llave = (e: EntregaParaBalance) => {
    const comprador = e.compradorId ?? `nombre:${e.comprador.toLowerCase()}`;
    const clave = [periodoDe(e.fecha, periodo), comprador].join(SEPARADOR);
    if (!nombres.has(clave)) nombres.set(clave, e);
    return clave;
  };
  const sumas = agrupar(entregas, { llave, columnas: (e) => [aCentilitros(e.litros)] });
  return [...sumas].sort().map(([clave, [litros = 0]]): EntregasDeUnComprador => {
    const primera = nombres.get(clave)!;
    const periodoDeLaFila = clave.split(SEPARADOR)[0] ?? '';
    const { compradorId, comprador } = primera;
    return { periodo: periodoDeLaFila, compradorId, comprador, litros: deCentilitros(litros) };
  });
}

function contrastar(datos: Pick<DatosDelBalance, 'ordenos' | 'controles' | 'fincas'>) {
  const { ordenos, controles, fincas } = datos;
  const llave = (f: { fecha: string; localidadId: string; especie: Especie }) =>
    [f.fecha, f.localidadId, f.especie].join(SEPARADOR);
  const delTanque = agrupar(ordenos, { llave, columnas: (o) => [aCentilitros(o.litrosTotales)] });
  const medidos = agrupar(controles, { llave, columnas: (c) => [aCentilitros(c.litros)] });
  return [...medidos].sort().map(([clave, [medido = 0]]): ControlContraTanque => {
    const [fecha, localidadId, especie] = clave.split(SEPARADOR) as [string, string, Especie];
    const tanque = delTanque.get(clave)?.[0] ?? 0;
    return {
      fecha,
      localidadId,
      localidadNombre: nombreDe(fincas, localidadId),
      especie,
      litrosControlados: deCentilitros(medido),
      litrosDelTanque: deCentilitros(tanque),
      diferencia: deCentilitros(tanque - medido),
    };
  });
}

interface DatosDelBalance {
  ordenos: readonly OrdenoParaBalance[];
  entregas: readonly EntregaParaBalance[];
  controles: readonly ControlParaBalance[];
  periodo: PeriodoDeEntregas;
  fincas: NombresDeFincas;
}

/**
 * El balance de leche de un rango (`diseno-ganaderia.md` §3.8 y §13): lo producido contra sus destinos por mes, finca y
 * especie; los litros entregados por comprador y período (quincena o mes) para cuadrarlos a mano contra lo facturado, y
 * el control por hembra contra el tanque en los días que lo tienen.
 */
export function armarBalanceDeLeche(datos: DatosDelBalance): BalanceDeLeche {
  return {
    resumen: resumir(datos.ordenos, datos.fincas),
    entregasPorComprador: entregasPorComprador(datos.entregas, datos.periodo),
    controlContraTanque: contrastar(datos),
  };
}
