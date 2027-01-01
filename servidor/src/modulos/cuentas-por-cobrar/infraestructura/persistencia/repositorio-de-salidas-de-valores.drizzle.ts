import { and, eq, gt, inArray, sql } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { DocumentoPagadoConLoGuardado } from '../../../core/contratos/planilla-dinero-guardado.contratos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  AnulacionDeSalidaDeValores,
  HuellaDeSalida,
  RepositorioDeSalidasDeValores,
} from '../../aplicacion/puertos/puertos-de-salidas.js';
import type { SalidaDeValores } from '../../dominio/salidas/salida-de-valores.js';
import { aSalidaDeValores } from './salida-de-valores.mapeador.js';
import { salidasDeValores as tabla } from './salidas-de-valores.tablas.js';

const vigenteDe = ({ pagoDePlanillaId, anticipoDePlanillaId }: DocumentoPagadoConLoGuardado) =>
  and(
    pagoDePlanillaId
      ? eq(tabla.pagoDePlanillaId, pagoDePlanillaId)
      : eq(tabla.anticipoDePlanillaId, anticipoDePlanillaId!),
    eq(tabla.estado, 'vigente'),
  );

const igualSinSignos = (columna: AnyPgColumn, valor: string) =>
  sql`${columna} = upper(regexp_replace(${valor}, '[^A-Za-z0-9]', '', 'g'))`;

export class RepositorioDeSalidasDeValoresDrizzle implements RepositorioDeSalidasDeValores {
  async agregar({ efectivoCentavos, ...salida }: SalidaDeValores & HuellaDeSalida): Promise<void> {
    const empresaId = sql<string>`nullif(current_setting('app.empresa_id', true), '')::uuid`;
    await transaccionEnCurso()
      .insert(tabla)
      .values({ ...salida, empresaId, efectivo: deCentavos(efectivoCentavos) });
  }

  async bloquear(id: string): Promise<SalidaDeValores | null> {
    const [fila] = await transaccionEnCurso().select().from(tabla).where(eq(tabla.id, id)).for('update');
    return fila ? aSalidaDeValores(fila) : null;
  }

  async marcarAnulada(id: string, { fecha, motivo, anuladoPor }: AnulacionDeSalidaDeValores): Promise<void> {
    await transaccionEnCurso()
      .update(tabla)
      .set({
        estado: 'anulado',
        fechaDeAnulacion: fecha,
        anuladoEn: sql`now()`,
        anuladoPor,
        motivoDeAnulacion: motivo,
      })
      .where(eq(tabla.id, id));
  }

  async hayVigenteDePlanilla(documento: DocumentoPagadoConLoGuardado) {
    const filas = await transaccionEnCurso().select({ id: tabla.id }).from(tabla).where(vigenteDe(documento));
    return filas.length > 0;
  }

  async bloquearVigenteDePlanilla(documento: DocumentoPagadoConLoGuardado) {
    const [fila] = await transaccionEnCurso().select().from(tabla).where(vigenteDe(documento)).for('update');
    return fila ? aSalidaDeValores(fila) : null;
  }

  async bloquearVigenteDeProveedor(pagoDeProveedorId: string) {
    const suya = and(eq(tabla.pagoDeProveedorId, pagoDeProveedorId), eq(tabla.estado, 'vigente'));
    const [fila] = await transaccionEnCurso().select().from(tabla).where(suya).for('update');
    return fila ? aSalidaDeValores(fila) : null;
  }

  async bloquearVigenteDeCompra(pagoDeCompraId: string) {
    const suya = and(eq(tabla.pagoDeCompraId, pagoDeCompraId), eq(tabla.estado, 'vigente'));
    const [fila] = await transaccionEnCurso().select().from(tabla).where(suya).for('update');
    return fila ? aSalidaDeValores(fila) : null;
  }

  async anuladaDespuesDe(pagosDePlanillaIds: readonly string[], fecha: string): Promise<string | null> {
    if (pagosDePlanillaIds.length === 0) return null;
    const [fila] = await transaccionEnCurso()
      .select({ fecha: sql<string | null>`max(${tabla.fechaDeAnulacion})::text` })
      .from(tabla)
      .where(and(inArray(tabla.pagoDePlanillaId, [...pagosDePlanillaIds]), gt(tabla.fechaDeAnulacion, fecha)));
    return fila?.fecha ?? null;
  }

  async ligarAlAnticipo(id: string, anticipo: { anticipoDePlanillaId: string; entregadoA: string }): Promise<void> {
    await transaccionEnCurso().update(tabla).set(anticipo).where(eq(tabla.id, id));
  }

  async porClave(clave: string) {
    const [fila] = await transaccionEnCurso()
      .select({ id: tabla.id, hashDelContenido: tabla.hashDelContenido })
      .from(tabla)
      .where(eq(tabla.claveDeIdempotencia, clave));
    return fila ?? null;
  }

  async conLaBoleta(cuenta: string, boleta: string) {
    const [fila] = await transaccionEnCurso()
      .select({ anioDeNumero: tabla.anioDeNumero, numero: tabla.numero })
      .from(tabla)
      .where(
        and(
          eq(tabla.destino, 'banco'),
          eq(tabla.estado, 'vigente'),
          igualSinSignos(tabla.cuentaNormalizada, cuenta),
          igualSinSignos(tabla.boletaNormalizada, boleta),
        ),
      );
    return fila ?? null;
  }
}
