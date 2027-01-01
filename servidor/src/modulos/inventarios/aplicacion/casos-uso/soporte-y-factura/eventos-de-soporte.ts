import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { MovimientoDelKardex } from '../../../dominio/costeo/movimientos-del-kardex.js';
import { CAUSA_DE_MERMA } from '../../../dominio/ajuste.js';
import { SoporteDeFaltanteCompletado, SoporteDeFaltanteRetirado } from '../../../dominio/eventos.js';
import type { LineaConFactura } from '../../puertos/soporte-y-factura.js';
import type { DependenciasDeAjustes } from '../ajustes/dependencias-de-ajustes.js';

export interface LineaQueCambiaDeCuenta {
  linea: LineaConFactura;
  /** Lo que cambia de cuenta, en centavos. */
  costo: bigint;
}

export interface CambioDeSoporteDeFaltantes {
  ajusteId: string;
  lineas: readonly LineaQueCambiaDeCuenta[];
  hoy: string;
  /** Si la línea queda con soporte (o sin él): decide cuál de los dos hechos es. */
  conSoporte: boolean;
  /** El error de registro que se anuló, si el cambio viene de anularlo. */
  ajusteDeCorreccionId?: string;
}

function eventoDe(
  cambio: CambioDeSoporteDeFaltantes,
  datos: { empresaId: string; documentoId: string; movimiento: MovimientoDelKardex; costo: bigint },
) {
  const { movimiento, costo } = datos;
  const Evento = cambio.conSoporte ? SoporteDeFaltanteCompletado : SoporteDeFaltanteRetirado;
  return new Evento({
    empresaId: datos.empresaId,
    ajusteId: cambio.ajusteId,
    documentoId: datos.documentoId,
    movimientoId: movimiento.id,
    tipoDeInventario: movimiento.tipoDeInventario!,
    fecha: cambio.hoy,
    fechaDelFaltante: movimiento.fecha,
    costoCentavos: Number(costo),
    ...(cambio.ajusteDeCorreccionId && { ajusteDeCorreccionId: cambio.ajusteDeCorreccionId }),
  });
}

/** Los hechos de los faltantes que cambian de cuenta; uno sin costo por reclasificar no tiene nada que contar. */
export async function eventosDeSoporte(
  dependencias: DependenciasDeAjustes,
  operador: Operador,
  cambio: CambioDeSoporteDeFaltantes,
) {
  // La merma normal va a su propia cuenta con o sin acta: nada se reclasifica.
  const conCosto = cambio.lineas.filter(({ linea, costo }) => costo > 0n && linea.causa !== CAUSA_DE_MERMA);
  if (conCosto.length === 0) return [];
  const { almacen, ajustes } = dependencias;
  const documentoId = (await ajustes.documentoDelAjuste(cambio.ajusteId))!;
  const movimientos = await almacen.movimientosDelDocumento(documentoId);
  return conCosto.map(({ linea, costo }) => {
    const movimiento = movimientos.find(({ id }) => id === linea.movimientoId)!;
    return eventoDe(cambio, { empresaId: operador.empresaId, documentoId, movimiento, costo });
  });
}

export const esDeUnAnioAnterior = (fecha: string, hoy: string): boolean => fecha.slice(0, 4) < hoy.slice(0, 4);
