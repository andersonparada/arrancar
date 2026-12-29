import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ReversaEnOtroPeriodo } from '../../../dominio/cierre/errores-de-cierre.js';
import type { ReversaAjena } from '../../../dominio/cierre/reversa-en-otro-mes.js';
import { etiquetaDeClave } from '../../../dominio/cierre/calendario-de-cierre.js';
import type { Partida } from '../../../dominio/partida.js';
import type { ClaveDePeriodo } from '../../../dominio/periodo.js';
import type { RegeneracionDto } from '../../dto/cierre.dto.js';
import { partidaParaAuditoria } from '../../dto/partida-para-auditoria.js';
import type { PartidasAutomaticasDelPeriodo } from '../../puertos/puertos-de-cierre.js';
import type { RepositorioDeHechos } from '../../puertos/puertos-de-hechos.js';
import type { ConsultasPartidas, RepositorioPartidas } from '../../puertos/puertos-de-partidas.js';
import { RECURSO_DE_PARTIDAS } from '../partidas/dependencias-de-partidas.js';
import type { DependenciasDeCierre } from './dependencias-de-cierre.js';

/** Lo que regenerar necesita además del cierre: las partidas automáticas del mes, los hechos y las partidas. */
export interface DependenciasDeRegeneracion extends DependenciasDeCierre {
  automaticas: PartidasAutomaticasDelPeriodo;
  hechos: RepositorioDeHechos;
  partidas: RepositorioPartidas;
  consultasDePartidas: ConsultasPartidas;
}

/**
 * Regenera un período abierto (`hechos.reprocesar`): anula las partidas automáticas del mes (con su auditoría), devuelve
 * sus hechos a pendientes y vuelve a procesar los eventos. Sirve después de corregir enlaces: las partidas nuevas salen
 * con la cuenta de hoy. Las aperturas de los módulos y las partidas manuales no se tocan.
 */
export class RegenerarPeriodo {
  constructor(private readonly dependencias: DependenciasDeRegeneracion) {}

  /** @throws RecursoNoEncontrado si el mes no existe, PeriodoContableCerrado o PeriodoDefinitivo si no está abierto,
   * ReversaEnOtroPeriodo si una partida del mes tiene su reversa en otro mes (la transacción se deshace). */
  ejecutar(operador: Operador, clave: ClaveDePeriodo): Promise<RegeneracionDto> {
    const { unidadDeTrabajo, inicios, periodos, automaticas, hechos, reprocesador } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await inicios.bloquearContabilizacion();
      const bloqueado = await periodos.bloquear(clave);
      if (!bloqueado) throw new RecursoNoEncontrado('El período');
      bloqueado.periodo.exigirAbierto();
      const vigentes = await automaticas.vigentes(clave);
      for (const partida of vigentes) await this.anular(operador, { partida, clave });
      await this.exigirSinReversasAjenas(vigentes, clave);
      await hechos.volverAPendiente(eventosDe(vigentes));
      return { ...clave, anuladas: vigentes.length, reproceso: await reprocesador.ejecutar(operador) };
    });
  }

  /** Las reversas del mismo mes ya se anularon (van primero): si a alguna original le queda reversa, está en otro mes. */
  private async exigirSinReversasAjenas(vigentes: readonly Partida[], clave: ClaveDePeriodo): Promise<void> {
    const ajenas: ReversaAjena[] = [];
    for (const partida of vigentes) {
      if (await this.dependencias.partidas.tieneReversa(partida.id)) ajenas.push(await this.reversaDe(partida));
    }
    if (ajenas.length > 0) throw new ReversaEnOtroPeriodo(etiquetaDeClave(clave), ajenas);
  }

  private async reversaDe(partida: Partida): Promise<ReversaAjena> {
    const { consultasDePartidas } = this.dependencias;
    const original = await consultasDePartidas.obtener(partida.id.valor);
    const reversa = await consultasDePartidas.obtener(original!.reversadaPorId!);
    return { numero: original!.numero!, fechaDeLaReversa: reversa!.fecha };
  }

  private async anular(operador: Operador, datos: { partida: Partida; clave: ClaveDePeriodo }): Promise<void> {
    const { partidas, consultasDePartidas, auditoria } = this.dependencias;
    const { partida, clave } = datos;
    const motivo = `Regeneración del período ${etiquetaDeClave(clave)}`;
    const anterior = partidaParaAuditoria(await consultasDePartidas.obtener(partida.id.valor));
    partida.anular({ usuarioId: operador.usuarioId, motivo, ahora: new Date() });
    await partidas.guardar(partida);
    await auditoria.registrar({
      recurso: RECURSO_DE_PARTIDAS,
      registroId: partida.id.valor,
      accion: 'anular',
      anterior,
      motivo,
    });
  }
}

const eventosDe = (partidas: readonly Partida[]): string[] => [
  ...new Set(partidas.map((partida) => partida.instantanea().hechoEventoId).filter((id): id is string => id !== null)),
];
