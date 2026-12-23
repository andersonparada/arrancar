import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { ConstanciaRecibida, FiltroDeConstancias } from '../../servicios/constancias.api';
import type { EstadoBuscadoDeRetencion, ImpuestoRetenido, RetencionRecibida } from '../../servicios/retenciones.api';
import { etiquetaDePeriodo } from '../documentos/filtros-de-documentos';
import { IMPUESTOS, VENTANA_DE_ANULACION_DE_CONSTANCIA, VENTANA_DE_CONSTANCIAS } from '../../textos-de-retenciones';

/** Lo que el usuario escoge en la lista de constancias; el texto vacío significa «todos». */
export interface FiltrosDeConstancias {
  clienteId: string;
  impuesto: '' | ImpuestoRetenido;
  estado: EstadoBuscadoDeRetencion;
}

export const filtrosDeConstanciasIniciales = (): FiltrosDeConstancias => ({
  clienteId: '',
  impuesto: '',
  estado: 'vigente',
});

export function consultaDeConstancias(filtros: FiltrosDeConstancias): FiltroDeConstancias {
  return {
    clienteId: filtros.clienteId || undefined,
    impuesto: filtros.impuesto || undefined,
    estado: filtros.estado,
  };
}

export function cantidadDeFiltrosDeConstancias(filtros: FiltrosDeConstancias): number {
  return [filtros.clienteId, filtros.impuesto].filter(Boolean).length + (filtros.estado === 'vigente' ? 0 : 1);
}

export const tituloDeConstancia = (constancia: Pick<ConstanciaRecibida, 'impuesto' | 'numero'>): string =>
  `Constancia de ${IMPUESTOS[constancia.impuesto]} n.º ${constancia.numero}`;

/** Lo que muestra cada tarjeta, además del título y el cliente. */
export function detallesDeConstancia(constancia: ConstanciaRecibida): DetalleDeRegistro[] {
  return [
    { etiqueta: 'Fecha', valor: formatearFecha(constancia.fecha) },
    { etiqueta: 'Total', valor: formatearMonto(constancia.total) },
    { etiqueta: 'Archivo', valor: textoDelArchivo(constancia) },
  ];
}

export function textoDelArchivo(constancia: Pick<ConstanciaRecibida, 'tieneArchivo' | 'esElDocumento'>): string {
  if (constancia.esElDocumento) return 'Es la factura especial';
  return constancia.tieneArchivo ? VENTANA_DE_CONSTANCIAS.conArchivo : VENTANA_DE_CONSTANCIAS.sinArchivo;
}

/** Una constancia vigente que es de papel y no tiene archivo: conviene escanearla. */
export const faltaElArchivo = (constancia: ConstanciaRecibida): boolean =>
  constancia.estado === 'vigente' && !constancia.esElDocumento && !constancia.tieneArchivo;

/** Qué va a pasar al anular, antes de confirmar; el IVA deja de contar sin constancia y el ISR no. */
export function resumenDeAnulacionDeConstancia(
  cantidadDeRetenciones: number,
  total: string,
  impuesto: ImpuestoRetenido = 'iva',
): string {
  const retenciones = cantidadDeRetenciones === 1 ? '1 retención' : `${cantidadDeRetenciones} retenciones`;
  const base = `${retenciones} por ${formatearMonto(total)} quedarán otra vez sin constancia`;
  if (impuesto === 'isr') return `${base}, pero seguirán contando en el ISR; solo falta el respaldo.`;
  return `${base} y no contarán en la declaración hasta que registre otra.`;
}

/** El texto de ayuda de la ventana de anulación según el impuesto de la constancia. */
export const ayudaDeAnulacionDeConstancia = (impuesto: ImpuestoRetenido): string =>
  impuesto === 'isr' ? VENTANA_DE_ANULACION_DE_CONSTANCIA.ayudaIsr : VENTANA_DE_ANULACION_DE_CONSTANCIA.ayuda;

/** El archivo que se sube sirve para reemplazar el actual solo si hay uno; el texto del botón lo dice. */
export const textoDeSubir = (constancia: Pick<ConstanciaRecibida, 'tieneArchivo'>): string =>
  constancia.tieneArchivo ? VENTANA_DE_CONSTANCIAS.reemplazarArchivo : VENTANA_DE_CONSTANCIAS.subirArchivo;

/** «Factura: 28/11/2026. Constancia: 18/12/2026. Se resta en: noviembre de 2026.» */
export function lineaDelMes(
  retencion: Pick<RetencionRecibida, 'fechaDelDocumento' | 'periodoDeAplicacion'>,
  fechaDeLaConstancia: string,
): string {
  const factura = retencion.fechaDelDocumento ? `Factura: ${formatearFecha(retencion.fechaDelDocumento)}. ` : '';
  const mes = etiquetaDePeriodo(retencion.periodoDeAplicacion);
  return `${factura}Constancia: ${formatearFecha(fechaDeLaConstancia)}. Se resta en: ${mes}.`;
}
