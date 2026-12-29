import { textoONulo } from '@/modulos/core/utilidades/edicion';
import { aCentavos, deCentavos } from './montos';
import { renglonesDe, type Fila } from './filas';
import type { DatosRenglon, Renglon } from '../../servicios/presupuestos.api';

export type Frecuencia = 'cada_mes' | 'una_vez';

/** Lo que se escribe una vez y se convierte en uno o varios renglones. */
export interface Captura {
  rubroId: string | null;
  frecuencia: Frecuencia;
  desde: string;
  hasta: string;
  /** Escribir cantidad y precio en vez del monto. */
  porUnidad: boolean;
  monto: string;
  cantidad: string;
  costoUnitario: string;
  descripcion: string;
  mesesParaPagar: number;
  /** Renglones que este guardado reemplaza, al cambiar una línea. */
  reemplaza: string[];
}

export function capturaNueva(meses: readonly string[], frecuencia: Frecuencia = 'cada_mes'): Captura {
  return {
    ...{ rubroId: null, frecuencia, desde: meses[0] ?? '', hasta: meses.at(-1) ?? '' },
    ...{ porUnidad: false, monto: '', cantidad: '', costoUnitario: '', descripcion: '' },
    ...{ mesesParaPagar: 0, reemplaza: [] },
  };
}

export const mesesDeCaptura = (captura: Captura, meses: readonly string[]): string[] =>
  captura.frecuencia === 'una_vez'
    ? [captura.desde]
    : meses.filter((mes) => mes >= captura.desde && mes <= captura.hasta);

/** Lo que vale cada mes, para mostrarlo antes de guardar; vacío si todavía falta escribir algo. */
export function montoDeCadaMes({ porUnidad, monto, cantidad, costoUnitario }: Captura): string | null {
  const texto = porUnidad ? String(Number(cantidad) * Number(costoUnitario)) : monto;
  if (porUnidad ? !cantidad || !costoUnitario : monto.trim() === '') return null;
  return Number.isFinite(Number(texto)) ? deCentavos(aCentavos(texto)) : null;
}

/** Hay algo escrito en «Agregar» (o una línea abierta para cambiarla) que todavía no se ha guardado. */
export const hayCapturaAMedias = (captura: Captura): boolean =>
  captura.reemplaza.length > 0 ||
  [captura.rubroId, captura.monto, captura.cantidad, captura.costoUnitario, captura.descripcion].some(Boolean);

/** Qué falta para guardar, por campo. */
export function faltantesDe(captura: Captura, meses: readonly string[]): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!captura.rubroId) errores.rubroId = 'Elija a qué rubro pertenece.';
  if (montoDeCadaMes(captura) === null)
    errores[captura.porUnidad ? 'cantidad' : 'monto'] = captura.porUnidad
      ? 'Escriba la cantidad y el precio.'
      : 'Escriba cuánto es.';
  if (mesesDeCaptura(captura, meses).length === 0) errores.hasta = 'El último mes no puede ser antes del primero.';
  return errores;
}

export function renglonesDeCaptura(captura: Captura, meses: readonly string[]): DatosRenglon[] {
  const { porUnidad, cantidad, costoUnitario, monto, descripcion, mesesParaPagar } = captura;
  return mesesDeCaptura(captura, meses).map((mes) => ({
    rubroId: captura.rubroId ?? '',
    mes,
    descripcion: textoONulo(descripcion),
    cantidad: porUnidad ? cantidad.trim() : null,
    costoUnitario: porUnidad ? costoUnitario.trim() : null,
    monto: porUnidad ? null : monto.trim(),
    mesesParaPagar,
  }));
}

/** Todos sus meses seguidos y con lo mismo: solo así se puede cambiar de una vez. */
function esPareja(fila: Fila, meses: readonly string[]): boolean {
  const renglones = renglonesDe(fila);
  const primero = renglones[0];
  if (!primero) return false;
  const desde = meses.indexOf(primero.mes);
  return renglones.every(
    (r, i) =>
      r.mes === meses[desde + i] &&
      r.monto === primero.monto &&
      r.cantidad === primero.cantidad &&
      r.costoUnitario === primero.costoUnitario,
  );
}

/** Cómo estaba escrita la línea: con monto, o con cantidad y precio. */
function cuantoDe({ cantidad, costoUnitario, monto }: Renglon) {
  const porUnidad = cantidad !== null && costoUnitario !== null;
  return {
    porUnidad,
    monto: porUnidad ? '' : monto,
    cantidad: cantidad ?? '',
    costoUnitario: costoUnitario ?? '',
  };
}

/** La captura con lo que ya tiene una línea, para cambiarla; `null` si sus meses no son parejos. */
export function capturaDeFila(fila: Fila, meses: readonly string[]): Captura | null {
  const renglones = renglonesDe(fila);
  const [primero] = renglones;
  if (!primero || !esPareja(fila, meses)) return null;
  return {
    ...capturaNueva(meses, renglones.length === 1 ? 'una_vez' : 'cada_mes'),
    ...{ rubroId: fila.rubroId, desde: primero.mes, hasta: renglones.at(-1)!.mes },
    ...cuantoDe(primero),
    descripcion: fila.descripcion ?? '',
    mesesParaPagar: fila.mesesParaPagar,
    reemplaza: renglones.map((r) => r.id),
  };
}

/**
 * Una clave por envío distinto: repetir lo que quizá sí entró (se perdió la respuesta) no lo agrega otra vez. Se olvida
 * al saber que entró, para que anotar lo mismo otra vez a propósito sí cuente.
 */
export function claveDeEnvio() {
  let enviado = '';
  let clave = '';
  return {
    para(envio: unknown): string {
      const nuevo = JSON.stringify(envio);
      if (nuevo !== enviado) [enviado, clave] = [nuevo, crypto.randomUUID()];
      return clave;
    },
    olvidar: () => void (enviado = ''),
  };
}
