import { and, asc, desc, eq, getTableColumns, gt, gte, isNull, lte, sql, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { exigirQueExista } from '../../../core/compartido/infraestructura/exigir-que-exista.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  FiltroDeMovimientos,
  MovimientoDto,
  ResumenDeSinClasificar,
  SolicitudDeMovimiento,
} from '../../aplicacion/dto/movimiento.dto.js';
import type { ConsultasMovimientos, SaldoPrincipalDeLaCuenta } from '../../aplicacion/puertos/consultas-movimientos.js';
import type { MesDeConciliacionDto } from '../../aplicacion/dto/saldos-por-cuenta.dto.js';
import { cheques } from './cheques.tablas.js';
import { esPendienteDeClasificar } from './condiciones-de-clasificacion.js';
import { conceptos } from './conceptos.tablas.js';
import {
  conciliadaHastaDe,
  marcadoEnConciliacionAutorizadaDe,
  marcadoEnLaPrimeraConciliacionDe,
} from './marcas-de-conciliacion.drizzle.js';
import { cuentasBancarias } from './cuentas-bancarias.tablas.js';
import { detallesDelMovimiento } from './detalles-del-movimiento.sql.js';
import { cuentaConConciliacionesDe, hayCabeceraDeSaldoInicial, mesConciliadoDe } from './hechos-de-movimiento.js';
import { condicionesDe, enLaPartePrincipal, vigentesDe } from './condiciones-de-movimientos.js';
import { aDtosDeMovimientos, sinMarcaDeLaEmpresa, type SinMarcaDeProveedores } from './movimientos-a-dto.js';
import { LigasDeMovimientosEnMediador } from '../ligas-de-movimientos-en-mediador.js';
import type { LigasDeMovimientos } from '../../aplicacion/puertos/ligas-de-movimientos.js';
import { perfilDeLaCuenta } from './perfil-de-la-cuenta.drizzle.js';
import { mesesDeConciliacionesAutorizadas } from './meses-de-conciliaciones.drizzle.js';
import { movimientos } from './movimientos.tablas.js';
import { saldoVigente } from './saldo-vigente.js';
import { transferencias } from './transferencias.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';

const cuentaBancaria = alias(cuentasBancarias, 'cuenta_bancaria');
const chequeDelMovimiento = alias(cheques, 'cheque_del_movimiento');
const columnas = {
  ...getTableColumns(movimientos),
  cuentaBancariaNombre: cuentaBancaria.nombre,
  chequeId: chequeDelMovimiento.id,
  numeroDeCheque: chequeDelMovimiento.numero,
  conceptoNombre: conceptos.nombre,
  terceroNombre: terceros.nombreMostrar,
  // Las notas de una transferencia (y sus inversos) muestran el número de la transferencia.
  numero: sql<number | null>`coalesce(${movimientos.numero}, ${transferencias.numero})`,
  anioDeNumero: sql<number>`case when ${movimientos.numero} is null and ${transferencias.numero} is not null then ${transferencias.anioDeNumero} else ${movimientos.anioDeNumero} end`,
  claveDelConcepto: conceptos.claveDeSistema,
  ...detallesDelMovimiento,
  mesConciliado: mesConciliadoDe(movimientos.cuentaBancariaId, movimientos.fecha),
  cuentaConConciliaciones: cuentaConConciliacionesDe(movimientos.cuentaBancariaId),
};

export class ConsultasMovimientosDrizzle implements ConsultasMovimientos {
  private readonly fuentes: { ligas: LigasDeMovimientos; sinMarca: SinMarcaDeProveedores };

  constructor(ligas: LigasDeMovimientos = new LigasDeMovimientosEnMediador()) {
    this.fuentes = { ligas, sinMarca: sinMarcaDeLaEmpresa };
  }

  async listar(filtro: FiltroDeMovimientos): Promise<MovimientoDto[]> {
    const filas = await this.consulta()
      .where(condicionesDe(filtro))
      .orderBy(desc(movimientos.fecha), desc(movimientos.creadoEn));
    return aDtosDeMovimientos(filas, this.fuentes);
  }

  async listarAscendente(filtro: FiltroDeMovimientos): Promise<MovimientoDto[]> {
    const filas = await this.consulta()
      .where(condicionesDe(filtro))
      .orderBy(asc(movimientos.fecha), asc(movimientos.creadoEn));
    return aDtosDeMovimientos(filas, this.fuentes);
  }

  async obtener(movimientoId: string): Promise<MovimientoDto> {
    const [fila] = await this.consulta().where(eq(movimientos.id, movimientoId));
    if (!fila) throw new RecursoNoEncontrado('El movimiento');
    return (await aDtosDeMovimientos([fila], this.fuentes))[0]!;
  }

  /** Lo elegido debe existir y ser de la empresa: la seguridad por filas oculta lo ajeno. */
  async exigirReferencias(solicitud: SolicitudDeMovimiento): Promise<void> {
    await exigirQueExista(cuentasBancarias, solicitud.cuentaBancariaId, 'La cuenta bancaria');
  }

  async cuentaEstaActiva(cuentaBancariaId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ activo: cuentasBancarias.activo })
      .from(cuentasBancarias)
      .where(eq(cuentasBancarias.id, cuentaBancariaId));
    if (!fila) throw new RecursoNoEncontrado('La cuenta bancaria');
    return fila.activo;
  }

  perfilDe = perfilDeLaCuenta;

  async saldoDe(cuentaBancariaId: string): Promise<string> {
    const [fila] = await transaccionEnCurso()
      .select({ saldo: sql<string>`(${saldoVigente})::text` })
      .from(movimientos)
      .where(vigentesDe(cuentaBancariaId));
    return fila?.saldo ?? '0.00';
  }

  async saldoPrincipalDe(cuentaBancariaId: string, excluir?: string): Promise<SaldoPrincipalDeLaCuenta | null> {
    const [fila] = await transaccionEnCurso()
      .select({ parte: movimientos.parteDeApertura, fecha: movimientos.fecha })
      .from(movimientos)
      .where(vigentesDe(cuentaBancariaId, excluir, enLaPartePrincipal))
      .orderBy(asc(movimientos.fecha))
      .limit(1);
    return fila ? { parte: fila.parte as SaldoPrincipalDeLaCuenta['parte'], fecha: fila.fecha } : null;
  }

  tieneCabeceraDeSaldoInicial(cuentaBancariaId: string): Promise<boolean> {
    return hayCabeceraDeSaldoInicial(cuentaBancariaId);
  }

  fechaMasAntigua(cuentaBancariaId: string, excluir?: string): Promise<string | null> {
    return this.primeraFecha(vigentesDe(cuentaBancariaId, excluir));
  }

  conciliadaHasta(cuentaBancariaId: string): Promise<string | null> {
    return conciliadaHastaDe(cuentaBancariaId);
  }

  marcadoEnConciliacionAutorizada(movimientoId: string): Promise<boolean> {
    return marcadoEnConciliacionAutorizadaDe(movimientoId);
  }

  marcadoEnLaPrimeraConciliacion(movimientoId: string): Promise<boolean> {
    return marcadoEnLaPrimeraConciliacionDe(movimientoId);
  }

  async saldoAlFinDe(cuentaBancariaId: string, fecha: string): Promise<string> {
    const [fila] = await transaccionEnCurso()
      .select({ saldo: sql<string>`(${saldoVigente})::text` })
      .from(movimientos)
      .where(vigentesDe(cuentaBancariaId, undefined, lte(movimientos.fecha, fecha)));
    return fila?.saldo ?? '0.00';
  }

  mesesConciliados(cuentaBancariaId?: string): Promise<Map<string, MesDeConciliacionDto>> {
    return mesesDeConciliacionesAutorizadas(cuentaBancariaId);
  }

  async chequesPosfechados(cuentaBancariaId: string, despuesDe: string): Promise<string> {
    const [fila] = await transaccionEnCurso()
      .select({ total: sql<string>`(coalesce(sum(${movimientos.monto}), 0))::numeric(14, 2)::text` })
      .from(movimientos)
      .where(
        vigentesDe(
          cuentaBancariaId,
          undefined,
          eq(movimientos.tipo, 'cheque'),
          gt(movimientos.fecha, despuesDe),
          isNull(movimientos.revertidoEn),
        ),
      );
    return fila?.total ?? '0.00';
  }

  async vigentesEntre(cuentaBancariaId: string, desde: string, hasta: string): Promise<MovimientoDto[]> {
    const filas = await this.consulta().where(
      vigentesDe(cuentaBancariaId, undefined, gte(movimientos.fecha, desde), lte(movimientos.fecha, hasta)),
    );
    return aDtosDeMovimientos(filas, this.fuentes);
  }

  async resumenDeSinClasificar(filtro: FiltroDeMovimientos): Promise<ResumenDeSinClasificar> {
    const suma = (tipo: string) =>
      sql<string>`(coalesce(sum(${movimientos.montoEnQuetzales}) filter (where ${movimientos.tipo} = ${tipo}), 0))::numeric(14,2)::text`;
    const [fila] = await transaccionEnCurso()
      .select({
        cantidad: sql<number>`count(*)::int`,
        entradas: suma('credito'),
        salidas: sql<string>`(coalesce(sum(${movimientos.montoEnQuetzales}) filter (where ${movimientos.tipo} <> 'credito'), 0))::numeric(14,2)::text`,
      })
      .from(movimientos)
      .innerJoin(conceptos, eq(conceptos.id, movimientos.conceptoId))
      .where(and(esPendienteDeClasificar, condicionesDe({ ...filtro, conceptoId: undefined, clase: undefined })));
    return {
      cantidad: fila?.cantidad ?? 0,
      montoDeEntradas: fila?.entradas ?? '0.00',
      montoDeSalidas: fila?.salidas ?? '0.00',
    };
  }

  private async primeraFecha(condicion: SQL | undefined): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ fecha: movimientos.fecha })
      .from(movimientos)
      .where(condicion)
      .orderBy(asc(movimientos.fecha))
      .limit(1);
    return fila?.fecha ?? null;
  }

  private consulta() {
    return transaccionEnCurso()
      .select(columnas)
      .from(movimientos)
      .leftJoin(cuentaBancaria, eq(movimientos.cuentaBancariaId, cuentaBancaria.id))
      .innerJoin(conceptos, eq(conceptos.id, movimientos.conceptoId))
      .leftJoin(chequeDelMovimiento, eq(chequeDelMovimiento.movimientoId, movimientos.id))
      .leftJoin(transferencias, eq(transferencias.id, movimientos.transferenciaId))
      .leftJoin(terceros, eq(terceros.id, movimientos.terceroId));
  }
}
