import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirPeriodo } from '../../../dominio/errores-de-reportes.js';
import type { CompraDto } from '../../dto/compra.dto.js';
import { sinPreciosDeCompra, sinPreciosDeVenta } from '../../dto/precios.js';
import type { VentaLeida } from '../../puertos/consultas-de-salidas.js';
import { fincasDelReporte, type DependenciasDeReportes, type ReporteDeGanaderia } from './dependencias-de-reportes.js';

export interface FiltroDeComprasYVentas {
  desde: string;
  hasta: string;
  localidadId?: string | undefined;
  /** El proveedor o el cliente de Terceros. */
  terceroId?: string | undefined;
}

export interface ComprasYVentasDto {
  desde: string;
  hasta: string;
  /** Sin `precioTotal`, `precioIncluyeIva` ni `moneda` si el operador no tiene `ganaderia.compras.ver`. */
  compras: CompraDto[];
  /** Sin `precioPorKg`, `precioTotal` ni `moneda` si el operador no tiene `ganaderia.ventas.ver`. */
  ventas: VentaLeida[];
  comprasSinDocumentoFiscal: number;
  ventasSinDocumentoFiscal: number;
}

/** Las compras y ventas se leen vigentes, hasta este tope por clase. */
const MAXIMO_POR_CLASE = 2000;

/**
 * Reporte «Compras y ventas de ganado» (§13): con y sin documento fiscal ligado. Los precios los quita el servidor a quien no
 * tiene `ganaderia.compras.ver` o `ganaderia.ventas.ver` (§11.1); el reporte no los pide aparte.
 */
export class ComprasYVentasReporte implements ReporteDeGanaderia<FiltroDeComprasYVentas, ComprasYVentasDto> {
  constructor(private readonly dependencias: DependenciasDeReportes) {}

  ejecutar(operador: Operador, filtro: FiltroDeComprasYVentas): Promise<ComprasYVentasDto> {
    const { unidadDeTrabajo, permisos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirPeriodo(filtro.desde, filtro.hasta);
      if (filtro.localidadId) await fincasDelReporte(this.dependencias, filtro.localidadId);
      const compras = await this.compras(filtro);
      const ventas = await this.ventas(filtro);
      const verCompras = await permisos.tiene(operador, 'ganaderia.compras.ver');
      const verVentas = await permisos.tiene(operador, 'ganaderia.ventas.ver');
      return {
        desde: filtro.desde,
        hasta: filtro.hasta,
        compras: verCompras ? compras : compras.map(sinPreciosDeCompra),
        ventas: verVentas ? ventas : ventas.map(sinPreciosDeVenta),
        comprasSinDocumentoFiscal: compras.filter((c) => c.lineasDelLibro === 0).length,
        ventasSinDocumentoFiscal: ventas.filter((v) => v.documentoDeVentaId === null || v.documentoAnulado).length,
      };
    });
  }

  private async compras({ terceroId, ...filtro }: FiltroDeComprasYVentas): Promise<CompraDto[]> {
    const compras = await this.dependencias.compras.listar({ ...filtro, estado: 'vigente', limite: MAXIMO_POR_CLASE });
    return compras.filter((compra) => !terceroId || compra.proveedorId === terceroId);
  }

  private async ventas({ terceroId, ...filtro }: FiltroDeComprasYVentas): Promise<VentaLeida[]> {
    const leidas = await this.dependencias.ventas.listar({ ...filtro, estado: 'vigente', limite: MAXIMO_POR_CLASE });
    return leidas.filter((venta) => !terceroId || venta.clienteId === terceroId);
  }
}
