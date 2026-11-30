import type { VentaDeConcepto } from '../../../dominio/reportes/filas-de-reportes.js';
import { dineroEnTexto, quetzales, sumarColumnas, type ConDineroEnTexto } from '../../dto/reportes.dto.js';
import type { DefinicionDeReporte } from './definicion-de-reporte.js';
import { parametrosDeRango, rangoDeLaRespuesta, sufijoDeRango, type ParametrosDeRango } from './parametros-de-rango.js';

const DINERO = ['base', 'iva', 'total'] as const;
const SUMAS = ['lineas', ...DINERO] as const;
const TIPOS = { bien: 'Bien', servicio: 'Servicio' } as const;

export interface VentasPorConcepto extends ParametrosDeRango {
  filas: VentaDeConcepto[];
  total: Record<(typeof SUMAS)[number], number>;
}

export interface VentasPorConceptoDto {
  desde: string;
  hasta: string;
  filas: Array<ConDineroEnTexto<VentaDeConcepto, (typeof DINERO)[number]>>;
  total: ConDineroEnTexto<VentasPorConcepto['total'], (typeof DINERO)[number]>;
}

const filaDeExcel = (concepto: string, tipo: string, f: VentasPorConcepto['total']): unknown[] => [
  concepto,
  tipo,
  f.lineas,
  ...DINERO.map((clave) => quetzales(f[clave])),
];

/**
 * Ventas por concepto de ingreso del rango, con las notas de crédito restando; suma las líneas de los documentos
 * vigentes de los reportes de la SAT (sin abonos ni factura especial). La base excluye el IVA y los otros impuestos.
 */
export const ventasPorConcepto: DefinicionDeReporte<ParametrosDeRango, VentasPorConcepto, VentasPorConceptoDto> = {
  clave: 'ventas-por-concepto',
  parametros: parametrosDeRango,
  sufijoDelArchivo: sufijoDeRango,
  async armar({ ventas }, parametros) {
    const filas = await ventas.ventasPorConcepto(parametros.rango);
    return { ...parametros, filas, total: sumarColumnas(filas, SUMAS) };
  },
  dto: (armado) => ({
    ...rangoDeLaRespuesta(armado),
    filas: armado.filas.map((fila) => dineroEnTexto(fila, DINERO)),
    total: dineroEnTexto(armado.total, DINERO),
  }),
  hoja: ({ filas, total }) => ({
    nombre: 'Ventas por concepto',
    encabezados: ['Concepto', 'Tipo', 'Líneas', 'Base', 'IVA', 'Total'],
    filas: [...filas.map((f) => filaDeExcel(f.concepto, TIPOS[f.tipo], f)), filaDeExcel('Total', '', total)],
  }),
};
