import { asc, count, desc, eq, and, isNull, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { cuentasBancarias } from '../../../bancos/infraestructura/persistencia/cuentas-bancarias.tablas.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type {
  ConsultasDeDepositosDeEfectivo,
  FilaDeDeposito,
  ReciboDeUnDeposito,
  ReciboPendiente,
} from '../../aplicacion/puertos/puertos-de-depositos.js';
import { cobros } from './cobros.tablas.js';
import { depositosDeEfectivo } from './depositos-de-efectivo.tablas.js';
import { depositosDeEfectivoRecibos } from './depositos-de-efectivo-recibos.tablas.js';
import { porDepositar, quedaPorDepositar } from './efectivo-por-depositar.sql.js';
import { depositoDeFila } from './repositorio-de-depositos-de-efectivo.drizzle.js';
import { unoPorUno } from '../../../core/compartido/aplicacion/concurrencia.js';

const quien = (usuario: typeof depositosDeEfectivo.creadoPor | typeof cobros.creadoPor) =>
  sql<
    string | null
  >`(select nullif(trim(u.nombres || ' ' || u.apellidos), '') from ${usuarios} u where u.id = ${usuario})`;

/** Lista y ficha de los depósitos de efectivo y el efectivo pendiente de depositar (RLS por empresa). */
export class ConsultasDeDepositosDeEfectivoDrizzle implements ConsultasDeDepositosDeEfectivo {
  async listar({ pagina, limite }: { pagina: number; limite: number }) {
    const filas = await this.seleccionar()
      .orderBy(desc(depositosDeEfectivo.fecha), desc(depositosDeEfectivo.creadoEn))
      .limit(limite)
      .offset((pagina - 1) * limite);
    const [total] = await transaccionEnCurso().select({ total: count() }).from(depositosDeEfectivo);
    return { filas: await unoPorUno(filas, (fila) => this.aFila(fila)), total: total?.total ?? 0 };
  }

  async buscar(id: string): Promise<FilaDeDeposito | null> {
    const [fila] = await this.seleccionar().where(eq(depositosDeEfectivo.id, id));
    return fila ? this.aFila(fila) : null;
  }

  async recibosDe(depositoId: string): Promise<ReciboDeUnDeposito[]> {
    const filas = await transaccionEnCurso()
      .select({
        cobroId: cobros.id,
        numeroImpreso: cobros.numeroImpreso,
        fecha: cobros.fecha,
        clienteNombre: terceros.nombreMostrar,
        monto: depositosDeEfectivoRecibos.monto,
      })
      .from(depositosDeEfectivoRecibos)
      .innerJoin(cobros, eq(cobros.id, depositosDeEfectivoRecibos.cobroId))
      .innerJoin(clientes, eq(clientes.id, cobros.clienteId))
      .innerJoin(terceros, eq(terceros.id, clientes.terceroId))
      .where(eq(depositosDeEfectivoRecibos.depositoId, depositoId))
      .orderBy(asc(cobros.fecha), asc(cobros.numero));
    return filas.map(({ monto, ...resto }) => ({ ...resto, montoCentavos: aCentavos(monto) }));
  }

  async pendientes(): Promise<ReciboPendiente[]> {
    const filas = await transaccionEnCurso()
      .select({
        cobroId: cobros.id,
        numeroImpreso: cobros.numeroImpreso,
        fecha: cobros.fecha,
        clienteNombre: terceros.nombreMostrar,
        monto: porDepositar,
        registradoPor: quien(cobros.creadoPor),
      })
      .from(cobros)
      .innerJoin(clientes, eq(clientes.id, cobros.clienteId))
      .innerJoin(terceros, eq(terceros.id, clientes.terceroId))
      .where(
        and(
          eq(cobros.forma, 'directo'),
          eq(cobros.medio, 'efectivo'),
          eq(cobros.estado, 'vigente'),
          isNull(cobros.depositoDeEfectivoId),
          quedaPorDepositar,
        ),
      )
      .orderBy(asc(cobros.fecha), asc(cobros.numero));
    return filas.map(({ monto, ...resto }) => ({ ...resto, montoCentavos: aCentavos(monto) }));
  }

  private seleccionar() {
    return transaccionEnCurso()
      .select({
        deposito: depositosDeEfectivo,
        cuentaBancariaNombre: cuentasBancarias.nombre,
        registradoPor: quien(depositosDeEfectivo.creadoPor),
      })
      .from(depositosDeEfectivo)
      .innerJoin(cuentasBancarias, eq(cuentasBancarias.id, depositosDeEfectivo.cuentaBancariaId));
  }

  private async aFila({
    deposito,
    cuentaBancariaNombre,
    registradoPor,
  }: {
    deposito: typeof depositosDeEfectivo.$inferSelect;
    cuentaBancariaNombre: string;
    registradoPor: string | null;
  }): Promise<FilaDeDeposito> {
    const ligados = await transaccionEnCurso()
      .select({ cobroId: depositosDeEfectivoRecibos.cobroId })
      .from(depositosDeEfectivoRecibos)
      .where(eq(depositosDeEfectivoRecibos.depositoId, deposito.id))
      .orderBy(asc(depositosDeEfectivoRecibos.cobroId));
    const cobroIds = ligados.map(({ cobroId }) => cobroId);
    return {
      deposito: depositoDeFila(deposito, cobroIds),
      cuentaBancariaNombre,
      registradoPor,
      anulacion: anulacionDe(deposito),
    };
  }
}

function anulacionDe({ fechaDeAnulacion, motivoDeAnulacion }: typeof depositosDeEfectivo.$inferSelect) {
  return fechaDeAnulacion === null ? null : { fecha: fechaDeAnulacion, motivo: motivoDeAnulacion ?? '' };
}
