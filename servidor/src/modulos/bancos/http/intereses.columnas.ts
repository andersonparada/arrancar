import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';
import { MONEDA_BASE } from '../../core/monedas/dominio/moneda.js';
import type {
  InteresDelReporteDto,
  InteresesDeUnaMonedaDto,
  ReporteDeInteresesDto,
} from '../aplicacion/dto/intereses.dto.js';

/**
 * Una fila del Excel de intereses: una nota, el total de una moneda o el total general. Las tres primeras cifras van en
 * la moneda de la cuenta y las tres últimas en quetzales (el total general solo lleva las de quetzales).
 */
export interface FilaExportadaDeInteres {
  fecha: string | null;
  cuentaBancariaNombre: string;
  numero: number | null;
  referencia: string | null;
  moneda: string | null;
  interesBruto: string | null;
  isrRetenido: string | null;
  neto: string | null;
  tipoDeCambio: string | null;
  interesBrutoEnQuetzales: string | null;
  isrRetenidoEnQuetzales: string | null;
  netoEnQuetzales: string | null;
  /** Constancia menos cálculo al tipo de la nota, en quetzales (U-8); vacío sin constancia. */
  diferenciaDelIsrEnQuetzales: string | null;
}

const SIN_QUETZALES = {
  tipoDeCambio: null,
  interesBrutoEnQuetzales: null,
  isrRetenidoEnQuetzales: null,
  netoEnQuetzales: null,
  diferenciaDelIsrEnQuetzales: null,
};

const deNota = (nota: InteresDelReporteDto): FilaExportadaDeInteres => ({
  fecha: nota.fecha,
  cuentaBancariaNombre: nota.cuentaBancariaNombre,
  numero: nota.numero,
  referencia: nota.referencia,
  moneda: nota.moneda,
  interesBruto: nota.interesBruto,
  isrRetenido: nota.isrRetenido,
  neto: nota.neto,
  tipoDeCambio: nota.moneda === MONEDA_BASE ? null : nota.tipoDeCambio,
  interesBrutoEnQuetzales: nota.interesBrutoEnQuetzales,
  isrRetenidoEnQuetzales: nota.isrRetenidoEnQuetzales,
  netoEnQuetzales: nota.netoEnQuetzales,
  diferenciaDelIsrEnQuetzales: nota.diferenciaDelIsrEnQuetzales,
});

const deMoneda = (total: InteresesDeUnaMonedaDto): FilaExportadaDeInteres => ({
  fecha: null,
  cuentaBancariaNombre: `Total ${total.moneda}`,
  numero: null,
  referencia: null,
  moneda: total.moneda,
  interesBruto: total.interesBruto,
  isrRetenido: total.isrRetenido,
  neto: total.neto,
  ...SIN_QUETZALES,
});

/** Una fila por nota, el total de cada moneda (si hay más de una) y al final el total general en quetzales. */
export const aFilasExportadasDeIntereses = (reporte: ReporteDeInteresesDto): FilaExportadaDeInteres[] => [
  ...reporte.intereses.map(deNota),
  ...(reporte.porMoneda.length > 1 ? reporte.porMoneda.map(deMoneda) : []),
  {
    fecha: null,
    cuentaBancariaNombre: 'Total en quetzales',
    numero: null,
    referencia: null,
    moneda: null,
    interesBruto: null,
    isrRetenido: null,
    neto: null,
    tipoDeCambio: null,
    interesBrutoEnQuetzales: reporte.interesBruto,
    isrRetenidoEnQuetzales: reporte.isrRetenido,
    netoEnQuetzales: reporte.neto,
    diferenciaDelIsrEnQuetzales: null,
  },
];

const decimal = (clave: keyof FilaExportadaDeInteres, titulo: string, requerido = false): Columna => ({
  clave,
  titulo,
  requerido,
  tipo: 'decimal',
});

/** Las columnas del Excel de Intereses y retenciones: solo se exporta, nunca se importa. */
export const columnasDeIntereses: Columna[] = [
  { clave: 'fecha', titulo: 'Fecha', requerido: false, tipo: 'fecha' },
  { clave: 'cuentaBancariaNombre', titulo: 'Cuenta', requerido: true, tipo: 'texto' },
  { clave: 'numero', titulo: 'Nota de crédito', requerido: false, tipo: 'entero' },
  { clave: 'referencia', titulo: 'Referencia', requerido: false, tipo: 'texto' },
  { clave: 'moneda', titulo: 'Moneda', requerido: false, tipo: 'texto' },
  decimal('interesBruto', 'Interés bruto'),
  decimal('isrRetenido', 'ISR retenido'),
  decimal('neto', 'Neto acreditado'),
  decimal('tipoDeCambio', 'Tipo de cambio'),
  decimal('interesBrutoEnQuetzales', 'Interés bruto en quetzales', true),
  decimal('isrRetenidoEnQuetzales', 'ISR retenido en quetzales', true),
  decimal('netoEnQuetzales', 'Neto acreditado en quetzales', true),
  decimal('diferenciaDelIsrEnQuetzales', 'Diferencia del ISR con la constancia (Q)'),
];
