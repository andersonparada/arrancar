import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Partida, PartidaId } from '../../../dominio/partida.js';
import { periodoDeFecha } from '../../../dominio/periodo.js';
import { exigirCuentasDeMovimientos } from '../../../dominio/reglas-de-lineas.js';
import { RECURSO_DE_PARTIDAS, type DependenciasDePartidas } from './dependencias-de-partidas.js';

/** Carga la partida bloqueándola contra cambios al mismo tiempo. @throws RecursoNoEncontrado */
export async function cargarPartidaParaCambiar(
  { partidas }: Pick<DependenciasDePartidas, 'partidas'>,
  partidaId: string,
): Promise<Partida> {
  const partida = await partidas.buscarParaCambiar(Identificador.desde(partidaId) as PartidaId);
  if (!partida) throw new RecursoNoEncontrado('La partida');
  return partida;
}

/**
 * Hace efectiva una partida: revisa que sus cuentas sigan recibiendo movimientos, deja su período abierto y
 * bloqueado, le da el siguiente número del año de su fecha y la guarda contabilizada. Lo comparten contabilizar,
 * aprobar y reversar. La base lo vuelve a revisar con el disparador `partida_al_contabilizar`.
 */
export class ContabilizadorDePartida {
  constructor(private readonly dependencias: DependenciasDePartidas) {}

  /** Revisa todo lo que se puede revisar antes de gastar un número. @throws PartidaDescuadrada, PeriodoContableCerrado, PeriodoDefinitivo y errores de cuenta. */
  async revisar(partida: Partida): Promise<void> {
    const { cuentas, periodos } = this.dependencias;
    const { lineas } = partida;
    partida.exigirCuadrada();
    const encontradas = await cuentas.buscarVarias([...new Set(lineas.map(({ cuentaId }) => cuentaId))]);
    exigirCuentasDeMovimientos(lineas, new Map(encontradas.map((cuenta) => [cuenta.id.valor, cuenta])));
    const periodo = await periodos.bloquearParaEscribir(periodoDeFecha(partida.fecha, partida.mes === 13));
    periodo.exigirAbierto();
  }

  /** Le da el siguiente número del año de su fecha y la guarda contabilizada (la partida ya debe existir). */
  async hacerEfectiva(partida: Partida): Promise<void> {
    const { correlativos, partidas } = this.dependencias;
    partida.contabilizar(await correlativos.siguiente(RECURSO_DE_PARTIDAS, partida.fecha));
    await partidas.guardar(partida);
  }

  /** @throws PartidaDescuadrada, PeriodoContableCerrado, PeriodoDefinitivo y errores de cuenta. */
  async contabilizar(partida: Partida): Promise<void> {
    await this.revisar(partida);
    await this.hacerEfectiva(partida);
  }
}
