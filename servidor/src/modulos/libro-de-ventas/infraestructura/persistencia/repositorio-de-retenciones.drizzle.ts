import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  CambioDeMonto,
  DatosDeBajaGuardada,
  RepositorioDeRetenciones,
} from '../../aplicacion/puertos/puertos-de-retenciones.js';
import type { ReglaDeRetencion } from '../../dominio/retenciones/reglas-de-retencion.js';
import type { RetencionRecibida } from '../../dominio/retenciones/retencion-recibida.js';
import { COLUMNAS_DE_RETENCION, filaDeRetencion, retencionDeFila } from './retencion-recibida.mapeador.js';
import { retencionesRecibidas as tabla } from './retenciones-recibidas.tablas.js';
import { laPuedeDescontarLaCartera } from './retenciones-sin-cartera.sql.js';

const cambioDeAutoria = () => ({ actualizadoEn: new Date(), actualizadoPor: deLaTransaccion.usuario() });

/** Las retenciones recibidas en PostgreSQL; la seguridad por empresa (RLS) limita todo a la empresa de la transacción. */
export class RepositorioDeRetencionesDrizzle implements RepositorioDeRetenciones {
  async agregar(retenciones: readonly RetencionRecibida[]): Promise<void> {
    if (retenciones.length === 0) return;
    await transaccionEnCurso().insert(tabla).values(retenciones.map(filaDeRetencion));
  }

  async buscar(retencionId: string, bloquear: boolean): Promise<RetencionRecibida | null> {
    const consulta = transaccionEnCurso().select(COLUMNAS_DE_RETENCION).from(tabla).where(eq(tabla.id, retencionId));
    const [fila] = bloquear ? await consulta.for('update') : await consulta;
    return fila ? retencionDeFila(fila) : null;
  }

  async buscarVarias(ids: readonly string[], bloquear: boolean): Promise<RetencionRecibida[]> {
    if (ids.length === 0) return [];
    const consulta = transaccionEnCurso()
      .select(COLUMNAS_DE_RETENCION)
      .from(tabla)
      .where(inArray(tabla.id, [...ids]))
      .orderBy(asc(tabla.id));
    return (bloquear ? await consulta.for('update') : await consulta).map(retencionDeFila);
  }

  async delDocumento(documentoId: string, bloquear: boolean): Promise<RetencionRecibida[]> {
    // Se bloquea por id, el mismo orden de `buscarVarias`, para que dos transacciones no se esperen en cruz.
    if (bloquear) {
      await transaccionEnCurso()
        .select({ id: tabla.id })
        .from(tabla)
        .where(eq(tabla.documentoId, documentoId))
        .orderBy(asc(tabla.id))
        .for('update');
    }
    const consulta = transaccionEnCurso()
      .select(COLUMNAS_DE_RETENCION)
      .from(tabla)
      .where(eq(tabla.documentoId, documentoId))
      .orderBy(asc(tabla.creadoEn), desc(tabla.impuesto), asc(tabla.regla), asc(tabla.id));
    return (await consulta).map(retencionDeFila);
  }

  async deLaConstancia(constanciaId: string): Promise<RetencionRecibida[]> {
    const filas = await transaccionEnCurso()
      .select(COLUMNAS_DE_RETENCION)
      .from(tabla)
      .where(eq(tabla.constanciaId, constanciaId))
      .orderBy(asc(tabla.creadoEn), desc(tabla.impuesto), asc(tabla.regla), asc(tabla.id));
    return filas.map(retencionDeFila);
  }

  async existeVigenteConLaRegla(documentoId: string, regla: ReglaDeRetencion): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: tabla.id })
      .from(tabla)
      .where(and(eq(tabla.documentoId, documentoId), eq(tabla.regla, regla), eq(tabla.estado, 'vigente')))
      .limit(1);
    return fila !== undefined;
  }

  async vigentesDelCliente(clienteId: string, documentoIds: readonly string[]): Promise<RetencionRecibida[]> {
    const deEsosDocumentos = documentoIds.length > 0 ? inArray(tabla.documentoId, [...documentoIds]) : undefined;
    const filas = await transaccionEnCurso()
      .select(COLUMNAS_DE_RETENCION)
      .from(tabla)
      .where(
        and(
          eq(tabla.clienteId, clienteId),
          eq(tabla.estado, 'vigente'),
          isNull(tabla.descontadaEn),
          deEsosDocumentos,
          sql.raw(laPuedeDescontarLaCartera('libro_de_ventas.retenciones_recibidas')),
        ),
      )
      .orderBy(asc(tabla.periodoDeAplicacion), asc(tabla.creadoEn), asc(tabla.id));
    return filas.map(retencionDeFila);
  }

  async seDescontoAlIngresar(retencionId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: tabla.id })
      .from(tabla)
      .where(
        and(
          eq(tabla.id, retencionId),
          sql.raw(`not ${laPuedeDescontarLaCartera('libro_de_ventas.retenciones_recibidas')}`),
        ),
      );
    return fila !== undefined;
  }

  async cambiarMonto(retencionId: string, cambio: CambioDeMonto): Promise<void> {
    await transaccionEnCurso()
      .update(tabla)
      .set({
        monto: deCentavos(cambio.monto),
        montoPropuesto: deCentavos(cambio.montoPropuesto),
        montoAntesDeNotas: deCentavos(cambio.montoAntesDeNotas),
        motivoDelAjuste: cambio.motivoDelAjuste,
        ...cambioDeAutoria(),
      })
      .where(eq(tabla.id, retencionId));
  }

  async anular(retencionId: string, baja: DatosDeBajaGuardada): Promise<void> {
    await transaccionEnCurso()
      .update(tabla)
      .set({
        estado: 'anulada',
        anuladoEn: new Date(),
        anuladoPor: baja.anuladoPor,
        motivoDeAnulacion: baja.motivo,
        ...cambioDeAutoria(),
      })
      .where(eq(tabla.id, retencionId));
  }

  async cambiarPeriodo(retencionId: string, periodo: string): Promise<void> {
    await transaccionEnCurso()
      .update(tabla)
      .set({ periodoDeAplicacion: periodo, ...cambioDeAutoria() })
      .where(eq(tabla.id, retencionId));
  }

  async ponerConstancia(retencionId: string, datos: { constanciaId: string; periodo: string }): Promise<void> {
    await transaccionEnCurso()
      .update(tabla)
      .set({ constanciaId: datos.constanciaId, periodoDeAplicacion: datos.periodo, ...cambioDeAutoria() })
      .where(eq(tabla.id, retencionId));
  }

  async soltarDeLaConstancia(constanciaId: string): Promise<void> {
    await transaccionEnCurso()
      .update(tabla)
      .set({ constanciaId: null, ...cambioDeAutoria() })
      .where(eq(tabla.constanciaId, constanciaId));
  }

  async marcarDescontada(retencionId: string, descuento: { cobroId: string; fecha: string } | null): Promise<void> {
    await transaccionEnCurso()
      .update(tabla)
      .set({ descontadaEn: descuento?.fecha ?? null, cobroId: descuento?.cobroId ?? null, ...cambioDeAutoria() })
      .where(eq(tabla.id, retencionId));
  }

  async eliminarDelDocumento(documentoId: string): Promise<void> {
    await transaccionEnCurso().delete(tabla).where(eq(tabla.documentoId, documentoId));
  }
}
