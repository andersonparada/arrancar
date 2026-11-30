import { DatoInvalido } from '../../../core/compartido/dominio/errores.js';

/** Lo más que abarca un reporte por períodos: dos años. */
export const MAXIMO_DE_MESES_DEL_REPORTE = 24;

/** Lo que se pidió a un reporte no es válido (rango al revés, demasiado largo o fecha mal escrita). */
export class ParametroDeReporteInvalido extends DatoInvalido {
  readonly codigo = 'parametro_de_reporte_invalido';
}

/** Los períodos de un reporte: el primer día del primer mes y el del último (ambos incluidos), `AAAA-MM-01`. */
export interface RangoDePeriodos {
  desde: string;
  hasta: string;
}

const MES = /^(\d{4})-(0[1-9]|1[0-2])$/;

function mesesDesdeElAnio0(periodo: string | undefined, campo: string): number {
  const partes = MES.exec((periodo ?? '').slice(0, 7));
  if (!partes) throw new ParametroDeReporteInvalido(`Escriba "${campo}" como AAAA-MM.`);
  return Number(partes[1]) * 12 + Number(partes[2]) - 1;
}

/**
 * Arma el rango desde `AAAA-MM` y revisa que no esté al revés ni pase de 24 meses.
 * @throws ParametroDeReporteInvalido
 */
export function rangoDePeriodos(desde: string | undefined, hasta: string | undefined): RangoDePeriodos {
  const primero = mesesDesdeElAnio0(desde, 'desde');
  const ultimo = mesesDesdeElAnio0(hasta, 'hasta');
  if (ultimo < primero) throw new ParametroDeReporteInvalido('El período "hasta" no puede ser anterior a "desde".');
  if (ultimo - primero + 1 > MAXIMO_DE_MESES_DEL_REPORTE) {
    throw new ParametroDeReporteInvalido(`El reporte abarca hasta ${MAXIMO_DE_MESES_DEL_REPORTE} meses.`);
  }
  return { desde: `${desde!.slice(0, 7)}-01`, hasta: `${hasta!.slice(0, 7)}-01` };
}

/** Todos los meses del rango, en orden, como `AAAA-MM-01`. */
export function mesesDelRango({ desde, hasta }: RangoDePeriodos): string[] {
  const meses: string[] = [];
  let anio = Number(desde.slice(0, 4));
  let mes = Number(desde.slice(5, 7));
  for (;;) {
    const periodo = `${String(anio).padStart(4, '0')}-${String(mes).padStart(2, '0')}-01`;
    meses.push(periodo);
    if (periodo >= hasta) return meses;
    anio += mes === 12 ? 1 : 0;
    mes = mes === 12 ? 1 : mes + 1;
  }
}

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** La fecha de corte pedida, o la de hoy si no se pidió. @throws ParametroDeReporteInvalido */
export function fechaDeCorte(corte: string | undefined, hoy: string): string {
  if (corte === undefined) return hoy;
  if (!FECHA.test(corte) || Number.isNaN(Date.parse(corte))) {
    throw new ParametroDeReporteInvalido('Escriba la fecha de corte como AAAA-MM-DD.');
  }
  return corte;
}

/** El año pedido (`AAAA`), o el de hoy si no se pidió. @throws ParametroDeReporteInvalido */
export function anioDelReporte(anio: string | undefined, hoy: string): number {
  if (anio === undefined) return Number(hoy.slice(0, 4));
  if (!/^\d{4}$/.test(anio)) throw new ParametroDeReporteInvalido('Escriba el año como AAAA.');
  return Number(anio);
}
