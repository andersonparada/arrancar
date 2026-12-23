import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { SoporteDeFaltanteCompletado } from '../../../dominio/eventos.js';
import type { LineaConFactura } from '../../puertos/soporte-y-factura.js';
import type { DependenciasDeSoporteYFactura } from './dependencias.js';

export interface LineaQueCambiaDeCuenta {
  linea: LineaConFactura;
  /** Lo que cambia de cuenta, en centavos. */
  costo: bigint;
}

export interface CambioDeSoporteDeFaltantes {
  ajusteId: string;
  lineas: readonly LineaQueCambiaDeCuenta[];
  hoy: string;
}

/** Un faltante sin costo por reclasificar no tiene nada que contar. */
export async function publicarSoporteCompletado(
  dependencias: DependenciasDeSoporteYFactura,
  operador: Operador,
  cambio: CambioDeSoporteDeFaltantes,
): Promise<void> {
  const conCosto = cambio.lineas.filter(({ costo }) => costo > 0n);
  if (conCosto.length === 0) return;
  const { almacen, ajustes, publicadorEventos } = dependencias;
  const documentoId = (await ajustes.documentoDelAjuste(cambio.ajusteId))!;
  const movimientos = await almacen.movimientosDelDocumento(documentoId);
  const eventos = conCosto.map(({ linea, costo }) => {
    const movimiento = movimientos.find(({ id }) => id === linea.movimientoId)!;
    return new SoporteDeFaltanteCompletado({
      empresaId: operador.empresaId,
      ajusteId: cambio.ajusteId,
      documentoId,
      movimientoId: movimiento.id,
      tipoDeInventario: movimiento.tipoDeInventario!,
      fecha: cambio.hoy,
      fechaDelFaltante: movimiento.fecha,
      costoCentavos: Number(costo),
    });
  });
  await publicadorEventos.publicar(eventos);
}

export const esDeUnAnioAnterior = (fecha: string, hoy: string): boolean => fecha.slice(0, 4) < hoy.slice(0, 4);
