import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';
import type { FiltroDeClase } from '../dominio/reportes-de-cartera/cartera-al-corte.js';

/** Constructores de las columnas de los reportes: nada se importa, así que ninguna es obligatoria. */
const columna =
  (tipo: 'texto' | 'decimal' | 'fecha' | 'entero') =>
  (clave: string, titulo: string): Columna => ({ clave, titulo, requerido: false, tipo });

export const texto = columna('texto');
export const dinero = columna('decimal');
export const fecha = columna('fecha');
export const entero = columna('entero');

export const columnasDelCliente: Columna[] = [texto('clienteNombre', 'Cliente'), texto('nit', 'NIT')];

const NOMBRE_DE_CLASE = { formal: 'Formal', control: 'Control', todas: 'Todas' } as const;

/** «Formal», «Control»: la columna «Clase» de todo reporte de cartera. */
export const conClase = (fila: { clase: FiltroDeClase }): object => ({
  ...fila,
  clase: NOMBRE_DE_CLASE[fila.clase],
});

/** Las notas del Excel: el corte o período, los filtros, lo que dejan fuera (S-12) y las notas del reporte. */
export function notasDelReporte(
  lapso: string,
  { filtros, notas }: { filtros: string; notas: string[] },
  fuera: string | null,
): string[] {
  return [lapso, `${filtros}.`, ...(fuera === null ? [] : [`Fuera de los filtros: ${fuera}.`]), ...notas];
}

export function avisoDeCobradoDeMas({ documentos, monto }: { documentos: number; monto: string }): string[] {
  if (documentos === 0) return [];
  return [
    `A esta fecha hay ${documentos} documentos cobrados de más por Q ${monto}. Pasa cuando un movimiento se registró con fecha anterior al día en que se reabrió el saldo: al anular un cobro o un castigo, o por una recuperación. Revise sus movimientos; no es dinero por devolver.`,
  ];
}

const DOCUMENTOS: Record<string, string> = { factura: 'la factura', comprobante_interno: 'el comprobante' };

/** «Al {corte}, la factura A-1 aparece cobrada de más…», con los recibos anulados que lo explican. */
export function detalleDeCobradoDeMas(
  corte: string,
  detalle: {
    tipo: string;
    documento: string;
    monto: string;
    cobrosAnulados: { numero: string; fechaDeBaja: string }[];
  }[],
): string[] {
  return detalle.map(({ tipo, documento, monto, cobrosAnulados }) => {
    const causa = cobrosAnulados
      .map(({ numero, fechaDeBaja }) => `el recibo ${numero}, anulado el ${fechaDeBaja}`)
      .join(' y ');
    const porque = causa ? `: cuenta ${causa}, y el que lo reemplazó` : '';
    return `Al ${corte}, ${DOCUMENTOS[tipo] ?? 'el documento'} ${documento} aparece con un cobro de más de Q ${monto}${porque}.`;
  });
}
