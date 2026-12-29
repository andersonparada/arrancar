import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PartidaCalculada } from '../../../dominio/cierre/partida-calculada.js';
import { partidaDelSistema } from '../../../dominio/partida-del-sistema.js';
import { periodoDeFecha } from '../../../dominio/periodo.js';
import { partidaParaAuditoria } from '../../dto/partida-para-auditoria.js';
import { ContabilizadorDePartida, cargarPartidaParaCambiar } from '../partidas/contabilizador-de-partida.js';
import { RECURSO_DE_PARTIDAS } from '../partidas/dependencias-de-partidas.js';
import type { DependenciasDeEjercicios } from './dependencias-de-ejercicios.js';

/**
 * Escribe y anula las partidas que solo el sistema toca: las de cierre y traslado (§4.4). No pasan por «requiere
 * aprobación» ni por las reglas de lo escrito a mano.
 */
export class PartidasDelEjercicio {
  private readonly contabilizador: ContabilizadorDePartida;

  constructor(private readonly dependencias: DependenciasDeEjercicios) {
    this.contabilizador = new ContabilizadorDePartida({
      ...dependencias,
      periodos: dependencias.periodosDePartidas,
    });
  }

  /** Bloquea el período de su fecha, que debe estar abierto, y la deja contabilizada. Devuelve su id. */
  async asentar(operador: Operador, calculada: PartidaCalculada): Promise<string> {
    const { cuentas, partidas } = this.dependencias;
    const encontradas = await cuentas.buscarVarias(calculada.lineas.map(({ cuentaId }) => cuentaId));
    const partida = partidaDelSistema({
      empresaId: operador.empresaId,
      calculada,
      cuentas: new Map(encontradas.map((cuenta) => [cuenta.id.valor, cuenta])),
    });
    await this.exigirPeriodoAbierto(partida.fecha, partida.mes === 13);
    await partidas.agregar(partida);
    await this.contabilizador.hacerEfectiva(partida);
    return partida.id.valor;
  }

  /** La anula en su período, que debe estar abierto, y la deja en la auditoría como estaba. */
  async anular(operador: Operador, partidaId: string, motivo: string): Promise<void> {
    const { partidas, consultasDePartidas, auditoria } = this.dependencias;
    const partida = await cargarPartidaParaCambiar(this.dependencias, partidaId);
    const anterior = partidaParaAuditoria(await consultasDePartidas.obtener(partidaId));
    partida.anular({ usuarioId: operador.usuarioId, motivo, ahora: new Date() });
    await this.exigirPeriodoAbierto(partida.fecha, partida.mes === 13);
    await partidas.guardar(partida);
    await auditoria.registrar({
      recurso: RECURSO_DE_PARTIDAS,
      registroId: partidaId,
      accion: 'anular',
      anterior,
      motivo,
    });
  }

  private async exigirPeriodoAbierto(fecha: string, periodo13: boolean): Promise<void> {
    const periodo = await this.dependencias.periodosDePartidas.bloquearParaEscribir(periodoDeFecha(fecha, periodo13));
    periodo.exigirAbierto();
  }
}
