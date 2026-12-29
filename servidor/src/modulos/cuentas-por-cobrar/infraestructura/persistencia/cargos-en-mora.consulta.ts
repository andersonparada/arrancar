import { inArray, sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CargoCapital } from '../../aplicacion/puertos/puertos-de-intereses.js';
import {
  repartirReducciones,
  type CargoRepartido,
  type ReduccionDelCargo,
} from '../../dominio/intereses/partes-del-cargo.js';
import { cargosDeCapitalSql, partesDeFacturasSql, reduccionesSql } from './cargos-en-mora.sql.js';
import { documentosDeCartera as documentos } from './documentos-de-cartera.tablas.js';
import { saldoSql } from './saldos.sql.js';

type FilaDeParte = {
  id: string;
  total: string;
  origenId: string | null;
  capital: string;
  emision: string;
  vencimiento: string;
};
type FilaDeCargo = FilaDeParte & Omit<CargoCapital, 'partes'>;
type FilaDeReduccion = { cargoId: string; origenId: string | null; fecha: string | null; monto: string };

export async function filas<Fila extends Record<string, unknown>>(consulta: SQL): Promise<Fila[]> {
  const { rows } = await transaccionEnCurso().execute<Fila>(consulta);
  return rows as Fila[];
}

export const lista = (ids: readonly string[]): SQL =>
  sql.join(
    ids.map((id) => sql`${id}::uuid`),
    sql`, `,
  );

const agrupar = <Fila extends { id: string }>(leidas: Fila[]): Map<string, Fila[]> =>
  leidas.reduce(
    (grupos, fila) => grupos.set(fila.id, [...(grupos.get(fila.id) ?? []), fila]),
    new Map<string, Fila[]>(),
  );

async function reduccionesDe(ids: readonly string[]): Promise<Map<string, ReduccionDelCargo[]>> {
  const leidas = await filas<FilaDeReduccion>(reduccionesSql(lista(ids)));
  const porCargo = new Map<string, ReduccionDelCargo[]>();
  for (const { cargoId, origenId, fecha, monto } of leidas) {
    porCargo.set(cargoId, [...(porCargo.get(cargoId) ?? []), { origenId, fecha, centavos: aCentavos(monto) }]);
  }
  return porCargo;
}

function repartir(partes: FilaDeParte[], reducciones: ReduccionDelCargo[]): CargoRepartido {
  return repartirReducciones({
    cargoId: partes[0]!.id,
    totalCentavos: aCentavos(partes[0]!.total),
    partes: partes.map(({ origenId, capital, emision, vencimiento }) => ({
      ...{ origenId, emision, vencimiento },
      capitalCentavos: aCentavos(capital),
    })),
    reducciones,
  });
}

/** Los cargos de capital con sus partes y lo que ha bajado cada una. */
export async function cargosEnMora(clienteId: string | undefined): Promise<CargoCapital[]> {
  const cargos = agrupar(await filas<FilaDeCargo>(cargosDeCapitalSql(clienteId)));
  if (cargos.size === 0) return [];
  const reducciones = await reduccionesDe([...cargos.keys()]);
  return [...cargos.values()].map((partes) => {
    const { id, clienteId, clienteNombre, documento, tipo, deControl } = partes[0]!;
    return {
      ...{ id, clienteId, clienteNombre, documento, tipo, deControl },
      partes: repartir(partes, reducciones.get(id) ?? []).partes,
    };
  });
}

/**
 * Lo que en esa fecha faltaba pagar de esos documentos de interés, en centavos. De una factura que juntó capital e
 * interés al regularizar, solo la parte de interés.
 */
export async function interesSinPagar(ids: readonly string[], fecha: string): Promise<number> {
  const facturas = agrupar(await filas<FilaDeParte>(partesDeFacturasSql(lista(ids))));
  const solos = ids.filter((id) => !facturas.has(id));
  const reducciones = facturas.size > 0 ? await reduccionesDe([...facturas.keys()]) : new Map();
  const deFacturas = [...facturas].reduce((suma, [id, partes]) => {
    const alDia = (reducciones.get(id) ?? []).filter((r: ReduccionDelCargo) => r.fecha === null || r.fecha <= fecha);
    return suma + repartir(partes, alDia).interesSinPagarCentavos;
  }, 0);
  if (solos.length === 0) return deFacturas;
  const [fila] = await transaccionEnCurso()
    .select({ saldo: sql<string>`coalesce(sum(${saldoSql(fecha)}), 0)::text` })
    .from(documentos)
    .where(inArray(documentos.id, solos));
  return deFacturas + aCentavos(fila!.saldo);
}
