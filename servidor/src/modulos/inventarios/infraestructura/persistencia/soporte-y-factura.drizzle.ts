import { and, asc, eq, inArray, lt } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  CambioDeSoporte,
  CostoDeFaltante,
  FaltanteDeUnMovimiento,
  LineaConFactura,
  RepositorioDeSoporteYFactura,
  RespuestaDeFactura,
} from '../../aplicacion/puertos/soporte-y-factura.js';
import { costosDeFaltantes } from './costos-del-faltante.consulta.js';
import { documentos } from './documentos.tablas.js';
import { aLineaConFactura } from './linea-con-factura.mapeador.js';
import { lineasDeAjuste } from './lineas-de-ajuste.tablas.js';

/** Cambia solo las líneas que son del ajuste: cualquier otra responde que no existe. */
async function cambiar(ajusteId: string, lineaIds: readonly string[], cambio: CambioDeSoporte | RespuestaDeFactura) {
  const cambiadas = await transaccionEnCurso()
    .update(lineasDeAjuste)
    .set(cambio)
    .where(and(eq(lineasDeAjuste.ajusteId, ajusteId), inArray(lineasDeAjuste.id, [...lineaIds])))
    .returning({ id: lineasDeAjuste.id });
  if (cambiadas.length !== lineaIds.length) throw new RecursoNoEncontrado('La línea del ajuste');
}

export class RepositorioDeSoporteYFacturaDrizzle implements RepositorioDeSoporteYFactura {
  async lineas(ajusteId: string): Promise<LineaConFactura[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(lineasDeAjuste)
      .where(eq(lineasDeAjuste.ajusteId, ajusteId))
      .orderBy(asc(lineasDeAjuste.orden));
    return filas.map(aLineaConFactura);
  }

  async faltantesDeMovimientos(movimientoIds: readonly string[]): Promise<FaltanteDeUnMovimiento[]> {
    if (movimientoIds.length === 0) return [];
    const filas = await transaccionEnCurso()
      .select()
      .from(lineasDeAjuste)
      .where(and(inArray(lineasDeAjuste.movimientoId, [...movimientoIds]), lt(lineasDeAjuste.cantidad, '0')));
    return filas.map((fila) => ({ ajusteId: fila.ajusteId, linea: aLineaConFactura(fila) }));
  }

  costosDeFaltantes(lineaIds: readonly string[]): Promise<Map<string, CostoDeFaltante>> {
    return costosDeFaltantes(lineaIds);
  }

  cambiarSoporte(destino: { ajusteId: string; lineaId: string }, cambio: CambioDeSoporte): Promise<void> {
    return cambiar(destino.ajusteId, [destino.lineaId], cambio);
  }

  responderFactura(
    destino: { ajusteId: string; lineaIds: readonly string[] },
    respuesta: RespuestaDeFactura,
  ): Promise<void> {
    return cambiar(destino.ajusteId, destino.lineaIds, respuesta);
  }

  async marcarDocumento(documentoId: string): Promise<void> {
    await transaccionEnCurso().update(documentos).set({ requiereFactura: true }).where(eq(documentos.id, documentoId));
  }
}
