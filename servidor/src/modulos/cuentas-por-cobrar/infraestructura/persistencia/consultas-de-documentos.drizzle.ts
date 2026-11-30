import { and, count, desc, eq, getTableColumns, sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type {
  ConsultasDeDocumentos,
  FilaDeDocumento,
  FiltroDeDocumentos,
  PaginacionDeDocumentos,
} from '../../aplicacion/puertos/puertos-de-consultas.js';
import { mapeadorDeDocumentoPorCobrar } from './documento-por-cobrar.mapeador.js';
import { documentosDeCartera as documentos } from './documentos-de-cartera.tablas.js';

const aplicado = sql`case ${documentos.clase}
  when 'cargo' then
    coalesce((select sum(a.monto) from cuentas_por_cobrar.aplicaciones_de_cobros a
      where a.cargo_id = ${documentos.id} and a.vigente), 0)
    + coalesce((select sum(a.monto) from cuentas_por_cobrar.aplicaciones_de_abonos a
      where a.cargo_id = ${documentos.id} and a.vigente), 0)
  else coalesce((select sum(a.monto) from cuentas_por_cobrar.aplicaciones_de_abonos a
      where a.abono_id = ${documentos.id} and a.vigente), 0) end`;

const saldo = sql`coalesce(${documentos.saldoAlInicio}, ${documentos.total}) - (${aplicado})`;

/** Las condiciones de la lista; lo que no viene en el filtro no limita. */
function condicionesDe(filtro: FiltroDeDocumentos, hoy: string): (SQL | undefined)[] {
  return [
    filtro.estado === 'todos' ? undefined : eq(documentos.estado, filtro.estado),
    filtro.clienteId ? eq(documentos.clienteId, filtro.clienteId) : undefined,
    filtro.clase ? eq(documentos.clase, filtro.clase) : undefined,
    filtro.conSaldo || filtro.soloVencidos ? sql`${saldo} > 0` : undefined,
    filtro.soloVencidos ? sql`${documentos.clase} = 'cargo' and ${documentos.vencimiento} < ${hoy}` : undefined,
    filtro.sinContrasena
      ? sql`${documentos.clase} = 'cargo' and ${documentos.contrasenaDelCliente} is null`
      : undefined,
  ];
}

/** Lista y ficha de los documentos, con el cliente y los saldos calculados al leer. La seguridad por empresa (RLS) limita las filas. */
export class ConsultasDeDocumentosDrizzle implements ConsultasDeDocumentos {
  async listar(filtro: FiltroDeDocumentos, { pagina, limite }: PaginacionDeDocumentos, hoy: string) {
    const donde = and(...condicionesDe(filtro, hoy));
    const [filas, [total]] = await Promise.all([
      this.seleccionar(donde)
        .orderBy(desc(documentos.fechaEmision), desc(documentos.creadoEn))
        .limit(limite)
        .offset((pagina - 1) * limite),
      transaccionEnCurso().select({ total: count() }).from(documentos).where(donde),
    ]);
    return { filas: filas.map(aFila), total: total?.total ?? 0 };
  }

  async buscar(id: string): Promise<FilaDeDocumento | null> {
    const [fila] = await this.seleccionar(eq(documentos.id, id));
    return fila ? aFila(fila) : null;
  }

  private seleccionar(donde: SQL | undefined) {
    return transaccionEnCurso()
      .select({
        ...getTableColumns(documentos),
        clienteNombre: terceros.nombreMostrar,
        aplicadoTexto: sql<string>`(${aplicado})::text`,
        saldoTexto: sql<string>`(${saldo})::text`,
      })
      .from(documentos)
      .innerJoin(clientes, eq(clientes.id, documentos.clienteId))
      .innerJoin(terceros, eq(terceros.id, clientes.terceroId))
      .where(donde);
  }
}

/** Una fila de `documentos` con lo que se calcula al leerla. */
type FilaLeida = typeof documentos.$inferSelect & {
  clienteNombre: string;
  aplicadoTexto: string;
  saldoTexto: string;
};

function aFila({ clienteNombre, aplicadoTexto, saldoTexto, ...fila }: FilaLeida): FilaDeDocumento {
  return {
    documento: mapeadorDeDocumentoPorCobrar.aDominio(fila),
    clienteNombre,
    aplicadoCentavos: aCentavos(aplicadoTexto),
    saldoCentavos: aCentavos(saldoTexto),
  };
}
