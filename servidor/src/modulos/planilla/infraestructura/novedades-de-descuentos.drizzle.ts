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
  UbicacionDelDescuento,
} from '../aplicacion/puertos/puertos-de-condonaciones.js';
import { Novedad } from '../dominio/novedad.js';
import { conceptos } from './persistencia/conceptos.tablas.js';
import { novedades } from './persistencia/novedades.tablas.js';
import { RepositorioDeNovedadesDrizzle } from './persistencia/repositorio-de-novedades.drizzle.js';

/**
 * Las novedades que Planilla pone al condonar o reintegrar. Toman la fecha mayor entre hoy y el día siguiente a la última
 * planilla ordinaria aprobada del grupo, para no caer en un período cerrado; con la relación terminada no pasan de su fin,
 * y así las toma el finiquito o una complementaria (§37.5 f).
 */
export class NovedadesDeDescuentosDrizzle implements NovedadesDeDescuentos {
  private readonly repositorio = new RepositorioDeNovedadesDrizzle();

  constructor(
    private readonly reloj: Reloj,
    private readonly sembrarConceptos: (operador: Operador) => Promise<void>,
  ) {}

  async agregar(operador: Operador, pedido: PedidoDeNovedades): Promise<string[]> {
    await this.sembrarConceptos(operador);
    const fecha = await this.fechaPara(operador, pedido.descuento);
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
    // Con un cambio de grupo ya registrado, la toma el grupo en el que está la persona en la fecha de la novedad.
    await transaccionEnCurso().execute(
      sql`select planilla.ubicar_novedades_de_descuentos(${pedido.descuento.trabajadorId}::uuid)`,
    );
    return lista.map((novedad) => novedad.id.valor);
  }

  async laPagoUnaPlanilla(novedadId: string): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute<{ pagada: boolean }>(
      sql`select planilla.novedad_pagada(${novedadId}::uuid) as pagada`,
    );
    return rows[0]?.pagada === true;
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

  private async fechaPara(operador: Operador, descuento: UbicacionDelDescuento): Promise<string> {
    const hoy = await this.reloj.hoy(operador);
    const { rows } = await transaccionEnCurso().execute<{ fecha: string }>(sql`
      select least(
        greatest(${hoy}::date, (
          select max(p.hasta) + 1 from planilla.planillas p
           where p.grupo_de_pago_id = ${descuento.grupoDePagoId}::uuid and p.tipo = 'ordinaria'
             and p.estado in ('aprobada', 'pagada'))),
        (select max(r.fecha_de_fin) from planilla.relaciones_laborales r
          where r.trabajador_id = ${descuento.trabajadorId}::uuid
            and not exists (
              select 1 from planilla.relaciones_laborales a
               where a.trabajador_id = r.trabajador_id and a.fecha_de_fin is null))
      )::text as fecha`);
    return rows[0]!.fecha;
  }
}
