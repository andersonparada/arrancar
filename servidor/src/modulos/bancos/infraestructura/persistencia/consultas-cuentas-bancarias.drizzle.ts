import { and, asc, eq, or, getTableColumns, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { exigirQueExista } from '../../../core/compartido/infraestructura/exigir-que-exista.js';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CuentaBancariaDto, SolicitudDeCuentaBancaria } from '../../aplicacion/dto/cuenta-bancaria.dto.js';
import type { ConsultasCuentasBancarias, UsoDeLaCuenta } from '../../aplicacion/puertos/consultas-cuentas-bancarias.js';
import { chequeras } from './chequeras.tablas.js';
import { mapeadorDeCuentaBancaria } from './cuenta-bancaria.mapeador.js';
import { cuentasBancarias } from './cuentas-bancarias.tablas.js';
import { bancos } from './bancos.tablas.js';
import { movimientos } from './movimientos.tablas.js';
import { solicitudes } from './solicitudes.tablas.js';
import { saldoVigente } from './saldo-vigente.js';

const banco = alias(bancos, 'banco');

/** El saldo de cada cuenta con sus movimientos vigentes, calculado en la base de datos. */
const saldo = sql<string>`(
  select (${saldoVigente})::text from ${movimientos}
  where ${movimientos.cuentaBancariaId} = ${cuentasBancarias.id} and ${movimientos.anuladoEn} is null
)`;

const columnas = { ...getTableColumns(cuentasBancarias), bancoNombre: banco.nombre, saldo };

export class ConsultasCuentasBancariasDrizzle implements ConsultasCuentasBancarias {
  async listar(): Promise<CuentaBancariaDto[]> {
    const filas = await this.consulta().orderBy(asc(cuentasBancarias.nombre));
    return filas.map(mapeadorDeCuentaBancaria.aDto);
  }

  async obtener(cuentaBancariaId: string): Promise<CuentaBancariaDto> {
    const [fila] = await this.consulta().where(eq(cuentasBancarias.id, cuentaBancariaId));
    if (!fila) throw new RecursoNoEncontrado('La cuenta bancaria');
    return mapeadorDeCuentaBancaria.aDto(fila);
  }

  /** Lo elegido debe existir y ser de la empresa: la seguridad por filas oculta lo ajeno. */
  async exigirReferencias(solicitud: SolicitudDeCuentaBancaria): Promise<void> {
    await exigirQueExista(bancos, solicitud.bancoId, 'El banco');
  }

  async nombreDe(cuentaBancariaId: string): Promise<string> {
    const [fila] = await transaccionEnCurso()
      .select({ nombre: cuentasBancarias.nombre })
      .from(cuentasBancarias)
      .where(eq(cuentasBancarias.id, cuentaBancariaId));
    if (!fila) throw new RecursoNoEncontrado('La cuenta bancaria');
    return fila.nombre;
  }

  async usoDe(cuentaBancariaId: string): Promise<UsoDeLaCuenta> {
    const bd = transaccionEnCurso();
    const conMovimientos = await bd
      .select({ id: movimientos.id })
      .from(movimientos)
      .where(eq(movimientos.cuentaBancariaId, cuentaBancariaId))
      .limit(1);
    const conChequeras = await bd
      .select({ id: chequeras.id })
      .from(chequeras)
      .where(eq(chequeras.cuentaBancariaId, cuentaBancariaId))
      .limit(1);
    const conSecundarias = await bd
      .select({ id: cuentasBancarias.id })
      .from(cuentasBancarias)
      .where(eq(cuentasBancarias.tarjetaPrincipalId, cuentaBancariaId))
      .limit(1);
    const conSolicitudes = await this.solicitudesPendientes(cuentaBancariaId);
    return {
      movimientos: conMovimientos.length > 0,
      chequeras: conChequeras.length > 0,
      secundarias: conSecundarias.length > 0,
      solicitudesPendientes: conSolicitudes.length > 0,
    };
  }

  private solicitudesPendientes(cuentaBancariaId: string) {
    const deLaCuenta = or(
      eq(solicitudes.cuentaBancariaId, cuentaBancariaId),
      eq(solicitudes.cuentaDestinoId, cuentaBancariaId),
    );
    return transaccionEnCurso()
      .select({ id: solicitudes.id })
      .from(solicitudes)
      .where(and(eq(solicitudes.estado, 'solicitada'), deLaCuenta))
      .limit(1);
  }

  private consulta() {
    return transaccionEnCurso()
      .select(columnas)
      .from(cuentasBancarias)
      .leftJoin(banco, eq(cuentasBancarias.bancoId, banco.id));
  }
}
