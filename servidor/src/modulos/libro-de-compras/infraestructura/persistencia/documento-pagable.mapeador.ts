import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { DocumentoPagable } from '../../dominio/calculo-de-pago.js';

export interface FilaPagable {
  id: string;
  proveedor_id: string;
  nombre_emisor: string;
  serie: string | null;
  numero: string;
  fecha_emision: string | Date;
  moneda: string;
  estado: string;
  periodo: string;
  total: string;
  notas: string;
  saldo: string;
  retencion_iva: string;
  retencion_isr: string;
}

const dia = (valor: string | Date): string => (typeof valor === 'string' ? valor : valor.toISOString()).slice(0, 10);

export function filaPagable(fila: FilaPagable): DocumentoPagable {
  return {
    id: fila.id,
    proveedorId: fila.proveedor_id,
    nombreEmisor: fila.nombre_emisor,
    serie: fila.serie,
    numero: fila.numero,
    fechaEmision: dia(fila.fecha_emision),
    moneda: fila.moneda,
    anulado: fila.estado === 'anulado',
    periodo: fila.periodo,
    total: aCentavos(fila.total),
    totalConNotas: aCentavos(fila.total) - aCentavos(fila.notas),
    saldo: aCentavos(fila.saldo),
    retenciones: { iva: aCentavos(fila.retencion_iva), isr: aCentavos(fila.retencion_isr) },
  };
}
