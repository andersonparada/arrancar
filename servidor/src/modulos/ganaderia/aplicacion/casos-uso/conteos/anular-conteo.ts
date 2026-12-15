import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FichaDeConteoDto, SolicitudDeAnulacionDeConteo } from '../../dto/conteo.dto.js';
import { conteoParaActualizar, type DependenciasDeConteos } from './dependencias-de-conteos.js';

interface Anulacion {
  conteoId: string;
  solicitud: SolicitudDeAnulacionDeConteo;
}

export class AnularConteo {
  constructor(private readonly dependencias: DependenciasDeConteos) {}

  /**
   * Anula un conteo, abierto o cerrado, con su motivo; queda en la auditoría con sus líneas como estaban. Un conteo
   * cerrado dentro del cierre de Ganadería no se anula: hay que reabrirlo primero.
   * @throws RecursoNoEncontrado si no existe o no se ve.
   * @throws CambioSinEfecto si ya estaba anulado; MotivoMuyCorto si el motivo no sirve.
   * @throws PeriodoCerradoEnGanaderia si estaba cerrado y su fecha cae dentro del cierre de Ganadería.
   */
  ejecutar(operador: Operador, { conteoId, solicitud }: Anulacion): Promise<FichaDeConteoDto> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria, cierre } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const conteo = await conteoParaActualizar(repositorio, conteoId);
      const anterior = await consultas.obtener(conteoId);
      if (conteo.instantanea().estado === 'cerrado') await cierre.exigirAbierto(conteo.instantanea().fecha);
      conteo.anular({ por: operador.usuarioId, en: new Date(), motivo: solicitud.motivo });
      await repositorio.guardarEstado(conteo);
      const motivo = conteo.instantanea().motivoDeAnulacion ?? solicitud.motivo;
      await auditoria.registrar({
        recurso: 'ganaderia.conteos',
        registroId: conteoId,
        accion: 'anular',
        anterior,
        motivo,
      });
      return consultas.obtener(conteoId);
    });
  }
}
