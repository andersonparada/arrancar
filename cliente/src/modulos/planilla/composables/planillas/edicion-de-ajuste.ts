import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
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
  /** La línea es un ajuste del neto: se le recuerda para qué sirve. */
  esAjusteDeNeto: boolean;
  /** El servidor respondió que sube sobre la cuota del plan: se pide el papel que lo permite. */
  pidePeticion: boolean;
  peticionDePagoAnticipado: string;
}

/** El código con el que el servidor rechaza cobrar más que la cuota del plan de un anticipo o de una deuda por daños. */
export const AJUSTE_SOBRE_EL_PLAN = 'ajuste_sobre_el_plan';

export const AYUDA_DE_AJUSTE_DE_NETO =
  'El ajuste del neto es solo para el redondeo y para correcciones de este mismo período. Un pago de más de otro período no se descuenta aquí: si esa planilla aún se puede anular, anúlela y hágala bien; si el recibo estaba correcto y la salida de más no está registrada, use «Registrar y pagar anticipo» con la fecha y la cuenta reales; si ya se cargó a otra cuenta, el contador la reclasifica; si el recibo traía un ingreso de más, registre una deuda con el patrono de subtipo préstamo, por el neto recibido y con su documento, con cuota de hasta un quinto, y pida al contador la partida con Debe en préstamos y deudas de empleados.';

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
  esAjusteDeNeto: false,
  pidePeticion: false,
  peticionDePagoAnticipado: '',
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
    ...ajusteCerrado(),
    abierta: true,
    reciboId: recibo.id,
    lineaId: linea.id,
    nombreDelTrabajador: recibo.nombreDelTrabajador,
    nombreDelConcepto,
    montoActual: linea.monto ?? '',
    monto: linea.monto ?? '',
    saldoDesconocido: linea.sinSaldoConocido === true,
    esAjusteDeNeto: linea.naturaleza === 'ajuste_de_neto',
  };
}

const FORMA_DEL_MONTO = /^\d{1,12}(\.\d{1,2})?$/;

/** Lo que falta en el papel del pago anticipado, solo cuando el servidor lo pidió. */
function problemaDeLaPeticion({ pidePeticion, peticionDePagoAnticipado }: EdicionDeAjuste): Record<string, string> {
  if (!pidePeticion || peticionDePagoAnticipado.trim()) return {};
  return { peticionDePagoAnticipado: 'Escriba el número o la fecha del papel en que la persona pidió pagar antes.' };
}

export function problemasDeAjuste(edicion: EdicionDeAjuste): Record<string, string> {
  const problemas: Record<string, string> = {};
  const monto = sinMiles(edicion.monto.trim());
  if (!FORMA_DEL_MONTO.test(monto))
    problemas.monto = 'Escriba el monto en quetzales, con hasta dos decimales. Ejemplo: 125.50';
  else if (monto === edicion.montoActual) problemas.monto = 'El monto es el mismo: escriba el nuevo valor.';
  if (!edicion.motivo.trim()) problemas.motivo = 'Escriba por qué se cambia el monto.';
  else if (edicion.motivo.trim().length > 300) problemas.motivo = 'El motivo lleva hasta 300 letras.';
  return { ...problemas, ...problemaDeLaPeticion(edicion) };
}

export function datosDeAjuste(edicion: EdicionDeAjuste): DatosDeAjusteDeLinea {
  const peticion = edicion.peticionDePagoAnticipado.trim();
  return {
    monto: sinMiles(edicion.monto.trim()),
    motivo: edicion.motivo.trim(),
    ...(peticion ? { peticionDePagoAnticipado: peticion } : {}),
  };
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
