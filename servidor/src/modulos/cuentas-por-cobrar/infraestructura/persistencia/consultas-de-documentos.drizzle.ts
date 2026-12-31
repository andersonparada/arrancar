import { and, asc, count, desc, eq, sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type {
  ConsultasDeDocumentos,
  FilaDeDocumento,
  FiltroDeDocumentos,
  OrigenDeLoDevuelto,
  PaginacionDeDocumentos,
} from '../../aplicacion/puertos/puertos-de-consultas.js';
import { columnasDeDocumento } from './columnas-de-documento.js';
import { origenDeLoDevueltoSql } from './origen-de-lo-devuelto.sql.js';
import { mapeadorDeDocumentoPorCobrar } from './documento-por-cobrar.mapeador.js';
import { documentosDeCartera as documentos } from './documentos-de-cartera.tablas.js';
import { aplicadoSql, saldoSql } from './saldos.sql.js';

const aplicado = aplicadoSql();
const saldo = saldoSql();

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
    const filas = await this.seleccionar(donde)
      .orderBy(desc(documentos.fechaEmision), desc(documentos.creadoEn))
      .limit(limite)
      .offset((pagina - 1) * limite);
    const [total] = await transaccionEnCurso().select({ total: count() }).from(documentos).where(donde);
    return { filas: filas.map(aFila), total: total?.total ?? 0 };
  }

  async buscar(id: string): Promise<FilaDeDocumento | null> {
    const [fila] = await this.seleccionar(eq(documentos.id, id));
    return fila ? aFila(fila) : null;
  }

  async saldosInicialesConSaldo(clienteId: string): Promise<FilaDeDocumento[]> {
    const suyos = and(eq(documentos.clienteId, clienteId), eq(documentos.origen, 'saldo_inicial'));
    const conSaldo = and(eq(documentos.clase, 'cargo'), eq(documentos.estado, 'vigente'), sql`${saldo} > 0`);
    const filas = await this.seleccionar(and(suyos, conSaldo)).orderBy(
      asc(documentos.fechaEmision),
      asc(documentos.creadoEn),
      asc(documentos.id),
    );
    return filas.map(aFila);
  }

  async cargosVigentesDelDocumento(documentoId: string): Promise<FilaDeDocumento[]> {
    const filas = await this.seleccionar(
      and(eq(documentos.documentoId, documentoId), eq(documentos.clase, 'cargo'), eq(documentos.estado, 'vigente')),
    ).orderBy(asc(documentos.creadoEn), asc(documentos.id));
    return filas.map(aFila);
  }

  /** Cuenta el día en que entró el dinero (el del cobro), no el de la aplicación al cargo. */
  async cobradoDespuesDelMes(documentoId: string, fecha: string): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute(sql`
      select 1 from cuentas_por_cobrar.aplicaciones_de_cobros a
        join cuentas_por_cobrar.cobros c on c.id = a.cobro_id
        join cuentas_por_cobrar.documentos d on d.id = a.cargo_id
       where d.documento_id = ${documentoId} and d.estado = 'vigente' and a.vigente
         and c.fecha >= (date_trunc('month', ${fecha}::date) + interval '1 month')::date
       limit 1`);
    return rows.length > 0;
  }

  async origenDeLoDevuelto(documentoId: string): Promise<OrigenDeLoDevuelto | null> {
    const { rows } = await transaccionEnCurso().execute<OrigenDeLoDevuelto & Record<string, unknown>>(
      origenDeLoDevueltoSql(documentoId),
    );
    return rows[0] ?? null;
  }

  private seleccionar(donde: SQL | undefined) {
    return transaccionEnCurso()
      .select({
        ...columnasDeDocumento,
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
  reciboDeOrigen: string | null;
  clienteNombre: string;
  aplicadoTexto: string;
  saldoTexto: string;
};

function aFila({ clienteNombre, aplicadoTexto, saldoTexto, ...fila }: FilaLeida): FilaDeDocumento {
  return {
    documento: mapeadorDeDocumentoPorCobrar.aDominio(fila),
    clienteNombre,
    aplicadoCentavos: aCentavos(aplicadoTexto),
    rebajadoAntesCentavos: fila.saldoAlInicio === null ? null : aCentavos(fila.total) - aCentavos(fila.saldoAlInicio),
    saldoCentavos: aCentavos(saldoTexto),
  };
}
