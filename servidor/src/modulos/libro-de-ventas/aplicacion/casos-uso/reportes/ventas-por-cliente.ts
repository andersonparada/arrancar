import type { VentaDeCliente } from '../../../dominio/reportes/filas-de-reportes.js';
import { dineroEnTexto, quetzales, sumarColumnas, type ConDineroEnTexto } from '../../dto/reportes.dto.js';
import type { DefinicionDeReporte } from './definicion-de-reporte.js';
import { parametrosDeRango, rangoDeLaRespuesta, sufijoDeRango, type ParametrosDeRango } from './parametros-de-rango.js';

const DINERO = ['ventas', 'notasDeCredito', 'ventasNetas', 'ivaNeto', 'totalNeto'] as const;
const SUMAS = ['documentos', ...DINERO] as const;

export interface VentasPorCliente extends ParametrosDeRango {
  filas: VentaDeCliente[];
  total: Record<(typeof SUMAS)[number], number>;
}

export interface VentasPorClienteDto {
  desde: string;
  hasta: string;
  filas: Array<ConDineroEnTexto<VentaDeCliente, (typeof DINERO)[number]>>;
  total: ConDineroEnTexto<VentasPorCliente['total'], (typeof DINERO)[number]>;
}

const filaDeExcel = (nombre: string, nit: string, f: VentasPorCliente['total']): unknown[] => [
  nombre,
  nit,
  f.documentos,
  ...DINERO.map((clave) => quetzales(f[clave])),
];

/**
 * Ventas por cliente del rango, con las notas de crédito restando: ventas sin IVA, notas, ventas netas, IVA y total.
 * Cuenta lo mismo que el libro: documentos vigentes de los reportes de la SAT, sin abonos ni factura especial. Los
 * clientes sin ficha (consumidor final) se agrupan por NIT.
 */
export const ventasPorCliente: DefinicionDeReporte<ParametrosDeRango, VentasPorCliente, VentasPorClienteDto> = {
  clave: 'ventas-por-cliente',
  parametros: parametrosDeRango,
  sufijoDelArchivo: sufijoDeRango,
  async armar({ ventas }, parametros) {
    const filas = await ventas.ventasPorCliente(parametros.rango);
    return { ...parametros, filas, total: sumarColumnas(filas, SUMAS) };
  },
  dto: (armado) => ({
    ...rangoDeLaRespuesta(armado),
    filas: armado.filas.map((fila) => dineroEnTexto(fila, DINERO)),
    total: dineroEnTexto(armado.total, DINERO),
  }),
  hoja: ({ filas, total }) => ({
    nombre: 'Ventas por cliente',
    encabezados: ['Cliente', 'NIT', 'Documentos', 'Ventas', 'Notas de crédito', 'Ventas netas', 'IVA', 'Total'],
    filas: [...filas.map((f) => filaDeExcel(f.cliente, f.nit, f)), filaDeExcel('Total', '', total)],
  }),
};
