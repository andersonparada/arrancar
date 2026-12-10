import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { datosEditablesDeLote } from '../../datos-de-lote.js';
import type { LoteDto, SolicitudDeEdicionDeLote } from '../../dto/lote.dto.js';
import { exigirFechaNoFutura } from '../../../dominio/fecha-no-futura.js';
import { loteExistente, type DependenciasDeLotes } from './dependencias-de-lotes.js';

interface CambioDeLote {
  loteId: string;
  solicitud: SolicitudDeEdicionDeLote;
}

export class ActualizarLote {
  constructor(private readonly dependencias: DependenciasDeLotes) {}

  /**
   * Corrige los datos del lote; la finca y la especie no cambian.
   * @throws RecursoNoEncontrado si no existe o no se ve.
   * @throws LoteCerrado, FechaFutura o LoteInvalido si no cumple las reglas.
   */
  ejecutar(operador: Operador, { loteId, solicitud }: CambioDeLote): Promise<LoteDto> {
    const { unidadDeTrabajo, repositorio, consultas, pertenencias, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirFechaNoFutura(solicitud.fechaDeInicio, await reloj.hoy(operador), 'Fecha de inicio');
      const lote = await loteExistente(repositorio, loteId);
      lote.cambiarDatos(datosEditablesDeLote(solicitud), await pertenencias.historiaDelLote(loteId));
      await repositorio.guardar(lote);
      return consultas.obtener(loteId);
    });
  }
}
