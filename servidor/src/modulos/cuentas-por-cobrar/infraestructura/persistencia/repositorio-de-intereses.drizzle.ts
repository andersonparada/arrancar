import { inArray, sql } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  CargoCapital,
  CobroConInteres,
  DocumentoParaLigar,
  Liquidacion,
  LiquidacionPorGuardar,
  RepositorioDeIntereses,
} from '../../aplicacion/puertos/puertos-de-intereses.js';
import { cargosEnMora, filas, interesSinPagar, lista } from './cargos-en-mora.consulta.js';
import { documentosParaLigarSql, liquidacionesSql } from './cargos-en-mora.sql.js';
import { documentosDeCartera as documentos } from './documentos-de-cartera.tablas.js';
import { interesesLiquidados } from './intereses.tablas.js';

export class RepositorioDeInteresesDrizzle implements RepositorioDeIntereses {
  cargos(clienteId?: string): Promise<CargoCapital[]> {
    return cargosEnMora(clienteId);
  }

  async liquidaciones(cargoIds: readonly string[]): Promise<Liquidacion[]> {
    if (cargoIds.length === 0) return [];
    type Fila = Omit<Liquidacion, 'importeCentavos' | 'registradaEn'> & { importe: string; registradaEn: string };
    const leidas = await filas<Fila>(liquidacionesSql(lista(cargoIds)));
    return leidas.map(({ importe, registradaEn, ...fila }) => ({
      ...fila,
      importeCentavos: aCentavos(importe),
      registradaEn: new Date(registradaEn),
    }));
  }

  async documentosParaLigar(clienteId: string): Promise<DocumentoParaLigar[]> {
    type Fila = Omit<DocumentoParaLigar, 'totalCentavos'> & { total: string };
    const leidas = await filas<Fila>(documentosParaLigarSql(clienteId));
    return leidas.map(({ total, ...fila }) => ({ ...fila, totalCentavos: aCentavos(total) }));
  }

  async bloquear(cargoIds: readonly string[]): Promise<void> {
    await transaccionEnCurso()
      .select({ id: documentos.id })
      .from(documentos)
      .where(inArray(documentos.id, [...cargoIds]))
      .orderBy(documentos.id)
      .for('update');
  }

  async registrar(liquidaciones: readonly LiquidacionPorGuardar[]): Promise<void> {
    await transaccionEnCurso()
      .insert(interesesLiquidados)
      .values(
        liquidaciones.map(({ importeCentavos, capitalCentavos, tasaAnual, ...fila }) => ({
          ...fila,
          empresaId: deLaTransaccion.empresa(),
          importe: deCentavos(importeCentavos),
          capital: deCentavos(capitalCentavos),
          tasaAnual: tasaAnual.toFixed(2),
        })),
      );
  }

  async cobro(cobroId: string): Promise<CobroConInteres | null> {
    const [fila] = await filas<{
      clienteId: string;
      fecha: string;
      registradoEn: string;
      cargoIds: string[] | null;
    }>(sql`
      select c.cliente_id as "clienteId", c.fecha::text as fecha, c.creado_en as "registradoEn",
        (select array_agg(a.cargo_id::text) from cuentas_por_cobrar.aplicaciones_de_cobros a
          where a.cobro_id = c.id and a.vigente) as "cargoIds"
      from cuentas_por_cobrar.cobros c where c.id = ${cobroId} and c.estado = 'vigente'`);
    if (!fila) return null;
    return { ...fila, registradoEn: new Date(fila.registradoEn), cargoIds: fila.cargoIds ?? [] };
  }

  async saldoDeDocumentos(ids: readonly string[], fecha: string): Promise<number> {
    return ids.length === 0 ? 0 : interesSinPagar(ids, fecha);
  }
}
