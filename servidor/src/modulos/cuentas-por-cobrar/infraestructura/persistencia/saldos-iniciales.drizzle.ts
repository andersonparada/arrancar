import { and, desc, eq, sql, type SQL } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type {
  AnulacionDeSaldoInicial,
  FilaDeSaldoInicial,
  RepositorioDeSaldosIniciales,
  SaldoAFavorPorGuardar,
} from '../../aplicacion/puertos/puertos-de-saldos-iniciales.js';
import type { DocumentoInicial, TipoDeSaldoInicial } from '../../dominio/saldos-iniciales/saldo-inicial.js';
import { cobros } from './cobros.tablas.js';
import { documentosDeCartera as documentos } from './documentos-de-cartera.tablas.js';
import { saldoSql } from './saldos.sql.js';
import { aplicadoDelCobro, devueltoDelCobro } from './saldos-de-cobros.drizzle.js';

const documentoVigente = and(eq(documentos.origen, 'saldo_inicial'), eq(documentos.estado, 'vigente'));
const cobroVigente = and(eq(cobros.forma, 'saldo_inicial'), eq(cobros.estado, 'vigente'));

function columnasDelDocumento(documento: DocumentoInicial) {
  const { totalCentavos, saldoAlInicioCentavos, contrasena, ...resto } = documento;
  return {
    ...resto,
    total: deCentavos(totalCentavos),
    saldoAlInicio: deCentavos(saldoAlInicioCentavos),
    contrasenaDelCliente: contrasena?.numero ?? null,
    fechaDeContrasena: contrasena?.fecha ?? null,
    fechaProbableDePago: contrasena?.fechaProbableDePago ?? null,
  };
}

/** Los movimientos vigentes que impiden cambiar un saldo inicial (documento o saldo a favor). */
const movimientosDe = (id: string): SQL => sql`select
  exists (select 1 from cuentas_por_cobrar.aplicaciones_de_cobros a where (a.cargo_id = ${id} or a.cobro_id = ${id}) and a.vigente)
  or exists (select 1 from cuentas_por_cobrar.aplicaciones_de_abonos a where (a.cargo_id = ${id} or a.abono_id = ${id}) and a.vigente)
  or exists (select 1 from cuentas_por_cobrar.retenciones_aplicadas a where a.cargo_id = ${id} and a.vigente)
  or exists (select 1 from cuentas_por_cobrar.devoluciones_de_saldo a where (a.abono_id = ${id} or a.cobro_id = ${id}) and a.vigente)
  or exists (select 1 from cuentas_por_cobrar.ajustes_de_saldo a where a.documento_id = ${id} and a.estado = 'vigente')
  or exists (select 1 from cuentas_por_cobrar.castigos a where a.cargo_id = ${id} and a.estado = 'vigente')
  or exists (select 1 from cuentas_por_cobrar.documentos d where d.documento_afectado_id = ${id} and d.estado = 'vigente')
  as hay`;

interface DocumentoLeido {
  documento: typeof documentos.$inferSelect;
  clienteNombre: string;
  saldo: string;
}

function filaDeDocumento({ documento: d, clienteNombre, saldo }: DocumentoLeido): FilaDeSaldoInicial {
  const { id, clienteId, serie, numero, referencia, fechaEmision, vencimiento } = d;
  const { contrasenaDelCliente, fechaDeContrasena, fechaProbableDePago } = d;
  return {
    ...{ id, clienteId, clienteNombre, serie, numero, referencia, fechaEmision, vencimiento },
    ...{ contrasenaDelCliente, fechaDeContrasena, fechaProbableDePago },
    tipo: d.tipo as TipoDeSaldoInicial,
    totalCentavos: aCentavos(d.total),
    saldoAlInicioCentavos: aCentavos(d.saldoAlInicio ?? d.total),
    saldoActualCentavos: aCentavos(saldo),
    claseDelSaldoAFavor: null,
  };
}

interface SaldoAFavorLeido {
  cobro: typeof cobros.$inferSelect;
  clienteNombre: string;
  libre: string;
}

function filaDeSaldoAFavor({ cobro, clienteNombre, libre }: SaldoAFavorLeido): FilaDeSaldoInicial {
  const montoCentavos = aCentavos(cobro.monto);
  return {
    id: cobro.id,
    tipo: 'saldo_a_favor',
    clienteId: cobro.clienteId,
    clienteNombre,
    serie: null,
    numero: null,
    referencia: cobro.referencia,
    fechaEmision: cobro.fecha,
    vencimiento: null,
    totalCentavos: montoCentavos,
    saldoAlInicioCentavos: montoCentavos,
    saldoActualCentavos: aCentavos(libre),
    contrasenaDelCliente: null,
    fechaDeContrasena: null,
    fechaProbableDePago: null,
    claseDelSaldoAFavor: cobro.claseDeRecibo,
  };
}

/** Los saldos iniciales: documentos de origen `saldo_inicial` y cobros de forma `saldo_inicial` (RLS por empresa). */
export class SaldosInicialesDrizzle implements RepositorioDeSaldosIniciales {
  async agregarDocumento(documento: DocumentoInicial): Promise<string> {
    const { empresaId } = contextoEnCurso();
    const [fila] = await transaccionEnCurso()
      .insert(documentos)
      .values({ ...columnasDelDocumento(documento), empresaId, origen: 'saldo_inicial' })
      .returning({ id: documentos.id });
    return fila!.id;
  }

  async agregarSaldoAFavor(saldo: SaldoAFavorPorGuardar): Promise<void> {
    const { id, clienteId, claseDeRecibo, referencia, numero } = saldo;
    const { empresaId } = contextoEnCurso();
    await transaccionEnCurso()
      .insert(cobros)
      .values({
        id,
        empresaId,
        clienteId,
        claseDeRecibo,
        referencia,
        numero: numero.numero,
        anioDeNumero: numero.anio,
        forma: 'saldo_inicial',
        fecha: saldo.fechaEmision,
        monto: deCentavos(saldo.montoCentavos),
      });
  }

  async existeDocumento({ clienteId, tipo, serie, numero }: DocumentoInicial): Promise<boolean> {
    const mismaSerie = sql`coalesce(${documentos.serie}, '') = ${serie ?? ''}`;
    const [fila] = await transaccionEnCurso()
      .select({ id: documentos.id })
      .from(documentos)
      .where(
        and(
          documentoVigente,
          eq(documentos.clienteId, clienteId),
          eq(documentos.tipo, tipo),
          mismaSerie,
          eq(documentos.numero, numero),
        ),
      )
      .limit(1);
    return fila !== undefined;
  }

  async listar({ clienteId }: { clienteId?: string | undefined }): Promise<FilaDeSaldoInicial[]> {
    const delDocumento = clienteId ? eq(documentos.clienteId, clienteId) : undefined;
    const delCobro = clienteId ? eq(cobros.clienteId, clienteId) : undefined;
    const filas = [
      ...(await this.documentos(and(documentoVigente, delDocumento))),
      ...(await this.saldosAFavor(and(cobroVigente, delCobro))),
    ];
    return filas.sort((a, b) => b.fechaEmision.localeCompare(a.fechaEmision));
  }

  async buscar(id: string): Promise<FilaDeSaldoInicial | null> {
    const [documento] = await this.documentos(and(documentoVigente, eq(documentos.id, id)));
    if (documento) return documento;
    const [saldo] = await this.saldosAFavor(and(cobroVigente, eq(cobros.id, id)));
    return saldo ?? null;
  }

  async bloquear(id: string): Promise<FilaDeSaldoInicial | null> {
    const tx = transaccionEnCurso();
    await tx.select({ id: documentos.id }).from(documentos).where(eq(documentos.id, id)).for('update');
    await tx.select({ id: cobros.id }).from(cobros).where(eq(cobros.id, id)).for('update');
    return this.buscar(id);
  }

  async tieneMovimientos(id: string): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute<{ hay: boolean }>(movimientosDe(id));
    return rows[0]?.hay ?? false;
  }

  async anular(
    { id, tipo }: Pick<FilaDeSaldoInicial, 'id' | 'tipo'>,
    { anuladoPor, motivo }: AnulacionDeSaldoInicial,
  ): Promise<void> {
    const baja = { estado: 'anulado' as const, anuladoPor, motivoDeAnulacion: motivo };
    // La baja se fecha el mismo día del saldo: lo mal cargado no cuenta a ningún corte. Cuándo se hizo queda en la
    // auditoría.
    if (tipo === 'saldo_a_favor') {
      await transaccionEnCurso()
        .update(cobros)
        .set({ ...baja, anuladoEn: new Date(), fechaDeAnulacion: sql`${cobros.fecha}` })
        .where(eq(cobros.id, id));
      return;
    }
    const anuladoEn = sql`(${documentos.fechaEmision}::timestamp at time zone 'America/Guatemala')`;
    await transaccionEnCurso()
      .update(documentos)
      .set({ ...baja, anuladoEn })
      .where(eq(documentos.id, id));
  }

  private async documentos(donde: SQL | undefined): Promise<FilaDeSaldoInicial[]> {
    const filas = await transaccionEnCurso()
      .select({
        documento: documentos,
        clienteNombre: terceros.nombreMostrar,
        saldo: sql<string>`(${saldoSql()})::text`,
      })
      .from(documentos)
      .innerJoin(clientes, eq(clientes.id, documentos.clienteId))
      .innerJoin(terceros, eq(terceros.id, clientes.terceroId))
      .where(donde)
      .orderBy(desc(documentos.fechaEmision), desc(documentos.creadoEn));
    return filas.map(filaDeDocumento);
  }

  private async saldosAFavor(donde: SQL | undefined): Promise<FilaDeSaldoInicial[]> {
    const libre = sql<string>`(${cobros.monto} - ${aplicadoDelCobro} - ${devueltoDelCobro})::text`;
    const filas = await transaccionEnCurso()
      .select({ cobro: cobros, clienteNombre: terceros.nombreMostrar, libre })
      .from(cobros)
      .innerJoin(clientes, eq(clientes.id, cobros.clienteId))
      .innerJoin(terceros, eq(terceros.id, clientes.terceroId))
      .where(donde)
      .orderBy(desc(cobros.fecha), desc(cobros.numero));
    return filas.map(filaDeSaldoAFavor);
  }
}
