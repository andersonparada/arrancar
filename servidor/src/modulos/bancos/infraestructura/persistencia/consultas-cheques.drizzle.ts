import { and, asc, desc, eq, getTableColumns, sql } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ChequeDto, ChequeListadoDto, FiltroDeChequesDeLaEmpresa } from '../../aplicacion/dto/cheque.dto.js';
import type { ConsultasCheques } from '../../aplicacion/puertos/consultas-cheques.js';
import { avisoDeAnulacion } from '../../dominio/cheque.js';
import { accionesDeCheque } from '../../aplicacion/acciones-de-cheque.js';
import { hechosDelMovimientoDelCheque, mapeadorDeCheque } from './cheque.mapeador.js';
import { cheques } from './cheques.tablas.js';
import { chequeras } from './chequeras.tablas.js';
import { cuentasBancarias } from './cuentas-bancarias.tablas.js';
import { columnasDeHechos } from './hechos-de-movimiento.js';
import { LigasDeMovimientosEnMediador } from '../ligas-de-movimientos-en-mediador.js';
import type { LigasDeMovimientos, LigasDeUnMovimiento } from '../../aplicacion/puertos/ligas-de-movimientos.js';
import { movimientos } from './movimientos.tablas.js';

/** La condición «para abono en cuenta» sale del movimiento; sin movimiento, `false`. */
const paraAbonoEnCuenta = sql<boolean>`coalesce(${movimientos.paraAbonoEnCuenta}, false)`;

const columnas = {
  ...getTableColumns(cheques),
  paraAbonoEnCuenta,
  hechosDelMovimiento: columnasDeHechos(movimientos),
};

/** El cheque con lo necesario de su movimiento (si lo tiene) para saber qué se puede hacer con él. */
const consultaBase = () =>
  transaccionEnCurso().select(columnas).from(cheques).leftJoin(movimientos, eq(movimientos.id, cheques.movimientoId));

/** La fecha con que se filtra y se ordena: la del movimiento, o si nunca se emitió, la de su anulación. */
const fechaEfectiva = sql<string>`coalesce(${movimientos.fecha}, (${cheques.anuladoEn} at time zone 'America/Guatemala')::date)`;

const condicionesDeLaEmpresa = ({ cuentaBancariaId, estado, desde, hasta }: FiltroDeChequesDeLaEmpresa) =>
  and(
    sql`${cheques.estado} in ('emitido', 'anulado')`,
    cuentaBancariaId ? eq(chequeras.cuentaBancariaId, cuentaBancariaId) : undefined,
    estado ? eq(cheques.estado, estado) : undefined,
    desde ? sql`${fechaEfectiva} >= ${desde}` : undefined,
    hasta ? sql`${fechaEfectiva} <= ${hasta}` : undefined,
  );

const columnasDeLaEmpresa = {
  id: cheques.id,
  chequeraId: cheques.chequeraId,
  numero: cheques.numero,
  serie: chequeras.serie,
  cuentaBancariaId: chequeras.cuentaBancariaId,
  cuentaBancariaNombre: cuentasBancarias.nombre,
  estado: cheques.estado,
  noNegociable: cheques.noNegociable,
  paraAbonoEnCuenta,
  fecha: fechaEfectiva,
  monto: movimientos.monto,
  beneficiario: movimientos.beneficiario,
  referencia: movimientos.referencia,
  anuladoEn: cheques.anuladoEn,
  motivoDeAnulacion: cheques.motivoDeAnulacion,
  causaDeAnulacion: cheques.causaDeAnulacion,
  impresoEn: cheques.impresoEn,
  movimientoId: cheques.movimientoId,
  hechosDelMovimiento: columnasDeHechos(movimientos),
};

const consultaDelListado = () =>
  transaccionEnCurso()
    .select(columnasDeLaEmpresa)
    .from(cheques)
    .innerJoin(chequeras, eq(chequeras.id, cheques.chequeraId))
    .innerJoin(cuentasBancarias, eq(cuentasBancarias.id, chequeras.cuentaBancariaId))
    .leftJoin(movimientos, eq(movimientos.id, cheques.movimientoId));

interface FilaConMovimiento {
  movimientoId: string | null;
  hechosDelMovimiento: { moduloDeOrigen: string | null };
}

type FilaDelListado = Awaited<ReturnType<typeof consultaDelListado>>[number];

const aListado = ({
  movimientoId,
  hechosDelMovimiento,
  ligadas,
  ...fila
}: FilaDelListado & { ligadas?: LigasDeUnMovimiento }): ChequeListadoDto => {
  const estado = fila.estado as ChequeListadoDto['estado'];
  const hechos = hechosDelMovimientoDelCheque(movimientoId, hechosDelMovimiento, ligadas);
  return {
    ...fila,
    estado,
    anuladoEn: fila.anuladoEn ? fila.anuladoEn.toISOString() : null,
    impresoEn: fila.impresoEn ? fila.impresoEn.toISOString() : null,
    aviso: avisoDeAnulacion(fila.causaDeAnulacion, fila.numero),
    parteDeApertura: hechos?.parteDeApertura ?? null,
    moduloDeOrigen: hechos ? hechosDelMovimiento.moduloDeOrigen : null,
    ligas: ligadas?.ligas ?? [],
    ...accionesDeCheque(estado, hechos, fila.impresoEn !== null),
  };
};

export class ConsultasChequesDrizzle implements ConsultasCheques {
  constructor(private readonly ligas: LigasDeMovimientos = new LigasDeMovimientosEnMediador()) {}

  async listarDeLaChequera(chequeraId: string, estado?: 'disponible' | 'emitido' | 'anulado'): Promise<ChequeDto[]> {
    const filas = await consultaBase()
      .where(and(eq(cheques.chequeraId, chequeraId), estado ? eq(cheques.estado, estado) : undefined))
      .orderBy(asc(cheques.numero));
    return this.aDtos(filas);
  }

  /** Los cheques emitidos o anulados de la empresa, más recientes primero; los disponibles no se listan aquí. */
  async listarDeLaEmpresa(filtro: FiltroDeChequesDeLaEmpresa): Promise<ChequeListadoDto[]> {
    const filas = await consultaDelListado()
      .where(condicionesDeLaEmpresa(filtro))
      .orderBy(desc(fechaEfectiva), desc(cheques.creadoEn));
    return (await this.conLigas(filas)).map(aListado);
  }

  async obtener(chequeId: string): Promise<ChequeDto> {
    const [fila] = await consultaBase().where(eq(cheques.id, chequeId));
    if (!fila) throw new RecursoNoEncontrado('El cheque');
    return (await this.aDtos([fila]))[0]!;
  }

  /** Bloquea el cheque que devuelve; otra transacción que pida el siguiente al mismo tiempo recibe el que sigue. */
  async siguienteDeLaChequera(chequeraId: string): Promise<ChequeDto | null> {
    const [fila] = await transaccionEnCurso()
      .select({ id: cheques.id })
      .from(cheques)
      .where(and(eq(cheques.chequeraId, chequeraId), eq(cheques.estado, 'disponible')))
      .orderBy(asc(cheques.numero))
      .limit(1)
      .for('update', { skipLocked: true });
    return fila ? this.obtener(fila.id) : null;
  }

  /** El menor disponible por serie y número entre las chequeras activas de la cuenta. */
  async siguienteDisponible(cuentaBancariaId: string): Promise<ChequeDto | null> {
    const [fila] = await consultaBase()
      .innerJoin(chequeras, eq(chequeras.id, cheques.chequeraId))
      .where(
        and(
          eq(chequeras.cuentaBancariaId, cuentaBancariaId),
          eq(chequeras.activa, true),
          eq(cheques.estado, 'disponible'),
        ),
      )
      .orderBy(asc(chequeras.serie), asc(cheques.numero))
      .limit(1);
    return fila ? (await this.aDtos([fila]))[0]! : null;
  }

  private async aDtos(filas: Awaited<ReturnType<typeof consultaBase>>): Promise<ChequeDto[]> {
    return (await this.conLigas(filas)).map(mapeadorDeCheque.aDto);
  }

  /** A cada fila, lo que otros módulos dicen de su movimiento; se les pregunta una vez por lista. */
  private async conLigas<T extends FilaConMovimiento>(filas: T[]) {
    const reunidas = await this.ligas.de(
      filas.flatMap(({ movimientoId, hechosDelMovimiento }) =>
        movimientoId
          ? [{ id: movimientoId, moduloDeOrigen: hechosDelMovimiento.moduloDeOrigen, marcadaParaModulo: null }]
          : [],
      ),
    );
    return filas.map((fila) => ({ ...fila, ligadas: reunidas.get(fila.movimientoId ?? '') }));
  }
}
