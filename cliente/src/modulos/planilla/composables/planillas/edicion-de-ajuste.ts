import type { DatosDeAjusteDeLinea, LineaDeRecibo, Recibo } from '../../servicios/planillas.api';

/** El ajuste de una línea de un recibo: qué línea, cuánto vale hoy y qué se escribe. */
export interface EdicionDeAjuste {
  abierta: boolean;
  reciboId: string;
  lineaId: string;
  nombreDelTrabajador: string;
  nombreDelConcepto: string;
  montoActual: string;
  monto: string;
  motivo: string;
  /** El descuento no tiene monto total (voluntario por cuota): su saldo no se conoce y no hay tope que lo limite. */
  saldoDesconocido: boolean;
}

export const ajusteCerrado = (): EdicionDeAjuste => ({
  abierta: false,
  reciboId: '',
  lineaId: '',
  nombreDelTrabajador: '',
  nombreDelConcepto: '',
  montoActual: '',
  monto: '',
  motivo: '',
  saldoDesconocido: false,
});

/** Salen de una condonación, un reintegro o la cuota del IGSS: el servidor no deja cambiarlas a mano. */
const NATURALEZAS_FIJAS = [
  'condonacion_de_deuda',
  'condonacion_aplicada',
  'reintegro_de_descuento',
  'igss_laboral_asumida',
];

export const sePuedeAjustar = (linea: Pick<LineaDeRecibo, 'monto' | 'naturaleza'>): boolean =>
  linea.monto !== null && !NATURALEZAS_FIJAS.includes(linea.naturaleza);

/** Abre el ajuste de una línea con su monto actual ya escrito. */
export function ajusteDe(recibo: Recibo, linea: LineaDeRecibo, nombreDelConcepto: string): EdicionDeAjuste {
  return {
    abierta: true,
    reciboId: recibo.id,
    lineaId: linea.id,
    nombreDelTrabajador: recibo.nombreDelTrabajador,
    nombreDelConcepto,
    montoActual: linea.monto ?? '',
    monto: linea.monto ?? '',
    motivo: '',
    saldoDesconocido: linea.sinSaldoConocido === true,
  };
}

const FORMA_DEL_MONTO = /^\d{1,12}([.,]\d{1,2})?$/;

export function problemasDeAjuste(edicion: EdicionDeAjuste): Record<string, string> {
  const problemas: Record<string, string> = {};
  const monto = edicion.monto.trim();
  if (!FORMA_DEL_MONTO.test(monto))
    problemas.monto = 'Escriba el monto en quetzales, con hasta dos decimales. Ejemplo: 125.50';
  else if (monto.replace(',', '.') === edicion.montoActual)
    problemas.monto = 'El monto es el mismo: escriba el nuevo valor.';
  if (!edicion.motivo.trim()) problemas.motivo = 'Escriba por qué se cambia el monto.';
  else if (edicion.motivo.trim().length > 300) problemas.motivo = 'El motivo lleva hasta 300 letras.';
  return problemas;
}

export function datosDeAjuste(edicion: EdicionDeAjuste): DatosDeAjusteDeLinea {
  return { monto: edicion.monto.trim().replace(',', '.'), motivo: edicion.motivo.trim() };
}

/** Las líneas de un recibo agrupadas por tipo, en el orden en que se leen: ingresos, descuentos, aportes, provisiones. */
export function lineasPorTipo(
  recibo: Recibo,
): { tipo: LineaDeRecibo['tipo']; titulo: string; lineas: LineaDeRecibo[] }[] {
  const tipos = [
    ['ingreso', 'Ingresos'],
    ['descuento', 'Descuentos'],
    ['aporte_patronal', 'Aportes de la empresa'],
    ['provision', 'Provisiones'],
  ] as const;
  return tipos
    .map(([tipo, titulo]) => ({ tipo, titulo, lineas: recibo.lineas.filter((l) => l.tipo === tipo) }))
    .filter((grupo) => grupo.lineas.length > 0);
}
