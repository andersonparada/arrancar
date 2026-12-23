import { and, eq, inArray, sql } from 'drizzle-orm';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../core/compartido/aplicacion/reloj.js';
import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { transaccionEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ConceptoDeNovedadDeDescuento,
  NovedadesDeDescuentos,
  PedidoDeNovedades,
} from '../aplicacion/puertos/puertos-de-condonaciones.js';
import { Novedad } from '../dominio/novedad.js';
import { conceptos } from './persistencia/conceptos.tablas.js';
import { novedades } from './persistencia/novedades.tablas.js';
import { RepositorioDeNovedadesDrizzle } from './persistencia/repositorio-de-novedades.drizzle.js';

/**
 * Las novedades que Planilla pone al condonar o reintegrar. Nacen con la fecha de hoy y, ya guardado su documento,
 * `planilla.ubicar_novedades_de_descuentos` les pone la que les toca: es la única regla de esa fecha (§37.18).
 */
export class NovedadesDeDescuentosDrizzle implements NovedadesDeDescuentos {
  private readonly repositorio = new RepositorioDeNovedadesDrizzle();

  constructor(
    private readonly reloj: Reloj,
    private readonly sembrarConceptos: (operador: Operador) => Promise<void>,
    private readonly finiquitoHabilitado: (operador: Operador) => Promise<boolean>,
  ) {}

  async agregar(operador: Operador, pedido: PedidoDeNovedades): Promise<string[]> {
    await this.sembrarConceptos(operador);
    const fecha = await this.reloj.hoy(operador);
    const ids = await this.idsDeConceptos(pedido.conceptos);
    const lista = ids.map((conceptoId) =>
      Novedad.deUnDescuento(Identificador.desde(operador.empresaId), {
        ...pedido.descuento,
        conceptoId,
        fecha,
        monto: deCentavos(pedido.montoCentavos),
        documentoId: pedido.documentoId,
      }),
    );
    await this.repositorio.agregarVarias(lista);
    return lista.map((novedad) => novedad.id.valor);
  }

  async ubicar(operador: Operador, trabajadorId: string): Promise<void> {
    const liquidaFuera = !(await this.finiquitoHabilitado(operador));
    await transaccionEnCurso().execute(
      sql`select planilla.ubicar_novedades_de_descuentos(${trabajadorId}::uuid, ${liquidaFuera}::boolean)`,
    );
  }

  async laPagoUnaPlanilla(novedadId: string): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute<{ pagada: boolean }>(
      sql`select planilla.novedad_pagada(${novedadId}::uuid) as pagada`,
    );
    return rows[0]?.pagada === true;
  }

  async retirarDelDocumento(documentoId: string): Promise<number> {
    const anuladas = await transaccionEnCurso()
      .update(novedades)
      .set({ estado: 'anulada' })
      .where(
        and(
          eq(novedades.documentoDeOrigenId, documentoId),
          eq(novedades.origen, 'descuentos'),
          eq(novedades.estado, 'vigente'),
        ),
      )
      .returning({ id: novedades.id });
    return anuladas.length;
  }

  async retirar(novedadId: string): Promise<void> {
    await transaccionEnCurso().update(novedades).set({ estado: 'anulada' }).where(eq(novedades.id, novedadId));
  }

  private async idsDeConceptos(claves: readonly ConceptoDeNovedadDeDescuento[]): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .select({ id: conceptos.id, clave: conceptos.claveDeSistema })
      .from(conceptos)
      .where(and(inArray(conceptos.claveDeSistema, [...claves])));
    return claves.map((clave) => filas.find((fila) => fila.clave === clave)!.id);
  }
}
