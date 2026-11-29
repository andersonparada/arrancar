import type { VentaDeActivoFijo } from '../../../dominio/reportes/filas-de-reportes.js';
import { dineroEnTexto, quetzales, sumarColumnas, type ConDineroEnTexto } from '../../dto/reportes.dto.js';
import type { DefinicionDeReporte } from './definicion-de-reporte.js';
import { parametrosDeRango, rangoDeLaRespuesta, sufijoDeRango, type ParametrosDeRango } from './parametros-de-rango.js';

const DINERO = ['base', 'iva', 'total'] as const;

export interface VentasDeActivosFijos extends ParametrosDeRango {
  filas: VentaDeActivoFijo[];
  total: Record<(typeof DINERO)[number], number>;
}

export interface VentasDeActivosFijosDto {
  desde: string;
  hasta: string;
  filas: Array<ConDineroEnTexto<VentaDeActivoFijo, (typeof DINERO)[number]>>;
  total: ConDineroEnTexto<VentasDeActivosFijos['total'], (typeof DINERO)[number]>;
}

const numeroDelDocumento = (f: VentaDeActivoFijo): string => (f.serie ? `${f.serie}-${f.numero}` : f.numero);

const filaDeExcel = (f: VentaDeActivoFijo): unknown[] => [
  f.fecha,
  f.nit,
  f.cliente,
  f.tipoDte ?? '',
  numeroDelDocumento(f),
  f.descripcion ?? '',
  quetzales(f.base),
  quetzales(f.iva),
  quetzales(f.total),
  f.procesadoEnDestino ? 'Sí' : 'No',
];

/**
 * Ventas de activos fijos: las líneas con el concepto de sistema «Venta de activo fijo», para cruzarlas con Activos
 * fijos (que transcribe la baja y el resultado). Con signo: la nota de crédito resta. Dice si la venta ya llegó a su
 * destino (Cuentas por cobrar o Bancos).
 */
export const ventasDeActivosFijos: DefinicionDeReporte<
  ParametrosDeRango,
  VentasDeActivosFijos,
  VentasDeActivosFijosDto
> = {
  clave: 'ventas-de-activos-fijos',
  parametros: parametrosDeRango,
  sufijoDelArchivo: sufijoDeRango,
  async armar({ ventas }, parametros) {
    const filas = await ventas.ventasDeActivosFijos(parametros.rango);
    return { ...parametros, filas, total: sumarColumnas(filas, DINERO) };
  },
  dto: (armado) => ({
    ...rangoDeLaRespuesta(armado),
    filas: armado.filas.map((fila) => dineroEnTexto(fila, DINERO)),
    total: dineroEnTexto(armado.total, DINERO),
  }),
  hoja: ({ filas, total }) => ({
    nombre: 'Ventas de activos fijos',
    encabezados: ['Fecha', 'NIT', 'Cliente', 'Tipo', 'Documento', 'Descripción', 'Base', 'IVA', 'Total', 'En destino'],
    filas: [
      ...filas.map(filaDeExcel),
      ['Total', '', '', '', '', '', quetzales(total.base), quetzales(total.iva), quetzales(total.total), ''],
    ],
  }),
};
