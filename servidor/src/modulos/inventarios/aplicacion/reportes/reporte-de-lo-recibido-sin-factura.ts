import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { diasEntre, fechaLegible } from '../../dominio/fechas.js';
import type { VistaDelKardex } from '../dto/documento.dto.js';
import type { CasoDeReporte } from './dependencias-de-reportes.js';
import { textoDeDinero } from './formatos-de-reporte.js';
import type { DependenciasDeLoSinFactura, LoSinFactura } from './puertos-de-lo-sin-factura.js';
import {
  avisosSegunLaVista,
  columnaDe,
  columnaSensible,
  filaDe,
  filaDeTotales,
  type FilaDeReporte,
  type ReporteDto,
} from './reporte.js';

export interface FiltrosDeCorte {
  corte: string;
}

const COLUMNAS = [
  columnaDe('entrada', 'Entrada', 'texto'),
  columnaDe('fecha', 'Fecha', 'fecha'),
  columnaDe('dias', 'Días sin factura', 'entero'),
  columnaDe('proveedor', 'Proveedor', 'texto'),
  columnaDe('vale', 'Vale', 'texto'),
  columnaDe('bodega', 'Bodega', 'texto'),
  columnaDe('articulos', 'Artículos', 'texto'),
  columnaSensible('monto', 'Por facturar', 'dinero'),
  columnaDe('nota', 'Observación', 'texto'),
];

const suma = (lineas: readonly LoSinFactura[]): bigint => lineas.reduce((total, l) => total + l.monto, 0n);

export function agrupados<T>(lineas: readonly T[], clave: (linea: T) => string): T[][] {
  const grupos = new Map<string, T[]>();
  for (const linea of lineas) grupos.set(clave(linea), [...(grupos.get(clave(linea)) ?? []), linea]);
  return [...grupos.values()];
}

function filaDeLaEntrada(lineas: readonly LoSinFactura[], corte: string): FilaDeReporte {
  const [entrada] = lineas as [LoSinFactura];
  const { numero, fecha, proveedorNombre, numeroDeVale, bodegaNombre, movimientoId } = entrada;
  return filaDe(
    {
      ...{ entrada: `Entrada n.º ${numero}`, fecha, dias: diasEntre(fecha, corte), proveedor: proveedorNombre },
      ...{ vale: numeroDeVale, bodega: bodegaNombre },
      articulos: lineas.flatMap((l) => (l.articuloNombre ? [l.articuloNombre] : [])).join(', ') || null,
      monto: movimientoId ? textoDeDinero(suma(lineas)) : null,
      nota: movimientoId ? null : 'Falta el precio: no ha entrado a la bodega',
    },
    proveedorNombre,
  );
}

function filasDe(lineas: readonly LoSinFactura[], corte: string): FilaDeReporte[] {
  const porProveedor = agrupados(lineas, (l) => l.proveedorId).flatMap((delProveedor) => {
    const { proveedorNombre } = delProveedor[0]!;
    const entradas = agrupados(delProveedor, (l) => l.entradaId).map((e) => filaDeLaEntrada(e, corte));
    const total = { proveedor: `Total de ${proveedorNombre}`, monto: textoDeDinero(suma(delProveedor)) };
    return [...entradas, filaDeTotales(total, proveedorNombre)];
  });
  if (porProveedor.length === 0) return [];
  return [...porProveedor, filaDeTotales({ proveedor: 'Total', monto: textoDeDinero(suma(lineas)) })];
}

/**
 * Recibido sin factura a una fecha (ME-LLEGO §12): cada entrada con lo que todavía se le debe al proveedor y sus días,
 * con el mismo cálculo que cuadra Contabilidad. Lo que falta de precio sale sin monto.
 */
export class ReporteDeLoRecibidoSinFactura implements CasoDeReporte<FiltrosDeCorte> {
  constructor(private readonly dependencias: Pick<DependenciasDeLoSinFactura, 'unidadDeTrabajo' | 'sinFactura'>) {}

  ejecutar(operador: Operador, { corte }: FiltrosDeCorte, vista: VistaDelKardex): Promise<ReporteDto> {
    const { unidadDeTrabajo, sinFactura } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => ({
      clave: 'recibido-sin-factura',
      titulo: 'Recibido sin factura',
      encabezado: [{ etiqueta: 'Al', valor: fechaLegible(corte) }],
      avisos: avisosSegunLaVista(vista),
      columnas: COLUMNAS,
      filas: filasDe(await sinFactura.alCorte(corte), corte),
      firmas: [],
    }));
  }
}
