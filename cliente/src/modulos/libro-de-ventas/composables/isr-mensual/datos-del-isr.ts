import type {
  ClasificacionDelIsr,
  EstadoDeLaRetencionDeIsr,
  FilaDelIsr,
  IsrMensual,
  MarcaDePagado,
} from '../../servicios/isr-mensual.api';
import { problemaDelMotivo } from '../libro/datos-de-emisiones';

export const MAXIMO_DEL_FORMULARIO = 40;

export const TEXTO_DE_CLASIFICACION: Record<ClasificacionDelIsr, string> = {
  sujeta_a_retencion: 'Sujeta a retención',
  pago_directo: 'Pago directo',
};

export const AYUDA_DE_CLASIFICACION: Record<ClasificacionDelIsr, string> = {
  sujeta_a_retencion: 'El cliente retiene este ISR: no lo paga usted.',
  pago_directo: 'Este ISR lo paga usted en el formulario del mes.',
};

export const TEXTO_DE_RETENCION: Record<EstadoDeLaRetencionDeIsr, string> = {
  esperada: 'Retención esperada',
  informada: 'Retención informada',
  con_constancia: 'Con constancia',
};

export type VistaDeFilas = 'todas' | ClasificacionDelIsr;

/** Las filas que muestra cada pestaña. */
export const filasDeLaVista = (filas: readonly FilaDelIsr[], vista: VistaDeFilas): FilaDelIsr[] =>
  vista === 'todas' ? [...filas] : filas.filter((fila) => fila.clasificacion === vista);

/** Cuántas facturas tiene cada pestaña, para rotularla. */
export function conteoPorVista(filas: readonly FilaDelIsr[]): Record<VistaDeFilas, number> {
  return {
    todas: filas.length,
    sujeta_a_retencion: filasDeLaVista(filas, 'sujeta_a_retencion').length,
    pago_directo: filasDeLaVista(filas, 'pago_directo').length,
  };
}

const esCero = (monto: string): boolean => Number(monto) === 0;

/** Hay ISR que pagar directo este mes. */
export const hayIsrPorPagar = (isr: Pick<IsrMensual, 'impuestoDelPagoDirecto'>): boolean =>
  !esCero(isr.impuestoDelPagoDirecto);

/** Cuántos días faltan para una fecha `AAAA-MM-DD` (negativo si ya pasó), contando días de calendario. */
export function diasHasta(fecha: string, hoy: string): number {
  const enMilisegundos = (texto: string): number => {
    const [anio, mes, dia] = texto.split('-').map(Number) as [number, number, number];
    return Date.UTC(anio, mes - 1, dia);
  };
  return Math.round((enMilisegundos(fecha) - enMilisegundos(hoy)) / 86_400_000);
}

export interface EstadoDelVencimiento {
  tono: 'campo' | 'trigo' | 'tierra' | 'rojo';
  texto: string;
}

/** Un mes sin impuesto igual se declara (las rentas con retención van en el formulario): conserva el plazo, sin alarma roja. */
function vencimientoSinPago(dias: number): EstadoDelVencimiento {
  if (dias < 0) return { tono: 'tierra', texto: 'Plazo de la declaración sin pago vencido: confirme que la presentó' };
  if (dias === 0) return { tono: 'trigo', texto: 'Declaración sin pago: vence hoy' };
  return {
    tono: 'trigo',
    texto: dias === 1 ? 'Declaración sin pago: vence mañana' : `Declaración sin pago: vence en ${dias} días`,
  };
}

/** Cómo se ve el vencimiento: lo pagado no vence; sin impuesto la declaración sigue su plazo; lo demás dice los días que faltan o que ya venció. */
export function estadoDelVencimiento(
  isr: Pick<IsrMensual, 'vencimiento' | 'pagado' | 'impuestoDelPagoDirecto'>,
  hoy: string,
): EstadoDelVencimiento {
  if (isr.pagado) return { tono: 'campo', texto: 'Pagado' };
  const dias = diasHasta(isr.vencimiento, hoy);
  if (!hayIsrPorPagar(isr)) return vencimientoSinPago(dias);
  if (dias < 0) return { tono: 'rojo', texto: dias === -1 ? 'Venció ayer' : `Venció hace ${-dias} días` };
  if (dias === 0) return { tono: 'rojo', texto: 'Vence hoy' };
  return { tono: dias <= 3 ? 'trigo' : 'campo', texto: dias === 1 ? 'Vence mañana' : `Vence en ${dias} días` };
}

export interface EdicionDeMarca {
  pagadoEn: string;
  numeroDeFormulario: string;
}

/** Revisa la fecha de pago y el número de formulario; devuelve lo que se envía o los errores por campo. */
export function revisarMarca(
  edicion: EdicionDeMarca,
  hoy: string,
): { marca: MarcaDePagado } | { errores: Record<string, string> } {
  const errores: Record<string, string> = {};
  const fecha = edicion.pagadoEn.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) errores.pagadoEn = 'Escoja la fecha en que pagó.';
  else if (fecha > hoy) errores.pagadoEn = 'La fecha de pago no puede ser futura: use la de hoy o una anterior.';
  const formulario = edicion.numeroDeFormulario.trim();
  if (formulario.length > MAXIMO_DEL_FORMULARIO)
    errores.numeroDeFormulario = `El número de formulario admite hasta ${MAXIMO_DEL_FORMULARIO} caracteres.`;
  if (Object.keys(errores).length > 0) return { errores };
  return { marca: { pagadoEn: fecha, ...(formulario ? { numeroDeFormulario: formulario } : {}) } };
}

/** Revisa el motivo para quitar la marca de pagado. */
export function revisarAnulacionDelPago(motivo: string): { motivo: string } | { errores: Record<string, string> } {
  const problema = problemaDelMotivo(motivo, true);
  return problema ? { errores: { motivo: problema } } : { motivo: motivo.trim() };
}
