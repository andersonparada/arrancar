import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { datosEditablesDeLote } from '../../datos-de-lote.js';
import type { LoteDto, SolicitudDeEdicionDeLote } from '../../dto/lote.dto.js';
import { exigirFechaNoFutura } from '../../../dominio/fecha-no-futura.js';
import { loteExistente, type DependenciasDeLotes } from './dependencias-de-lotes.js';
import { historiaDelLote } from './historia-del-lote.js';
import { exigirInstalacionDelLote } from './instalacion-del-lote.js';
import { conPropietario } from './propietario-del-lote.js';

interface CambioDeLote {
  loteId: string;
  solicitud: SolicitudDeEdicionDeLote;
}

export class ActualizarLote {
  constructor(private readonly dependencias: DependenciasDeLotes) {}

  /**
   * Corrige los datos del lote; la finca y la especie no cambian.
   * @throws RecursoNoEncontrado si él o la instalación no existen o no se ven.
   * @throws InstalacionDeOtraFinca o InstalacionInactiva si la instalación nueva no sirve.
   * @throws LoteCerrado, FechaFutura o LoteInvalido si no cumple las reglas.
   */
  ejecutar(operador: Operador, { loteId, solicitud }: CambioDeLote): Promise<LoteDto> {
    const { unidadDeTrabajo, repositorio, consultas, reloj, terceros, movimientos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirFechaNoFutura(solicitud.fechaDeInicio, await reloj.hoy(operador), 'Fecha de inicio');
      // Antes de leer su historia: una entrada de cabezas a la vez no puede dejarlo cambiado.
      await movimientos.bloquear([loteId]);
      const lote = await loteExistente(repositorio, loteId);
      const antes = lote.instantanea();
      await this.revisarInstalacion(solicitud.instalacionId, antes);
      const datos = datosEditablesDeLote(await conPropietario(terceros, solicitud), antes);
      lote.cambiarDatos(datos, await historiaDelLote(this.dependencias, loteId));
      await repositorio.guardar(lote);
      return consultas.obtener(loteId);
    });
  }

  /** Solo la que se pone nueva: un lote puede seguir en la que se inactivó después. */
  private revisarInstalacion(
    instalacionId: string | null | undefined,
    antes: { instalacionId: string | null; localidadId: string },
  ): Promise<void> {
    if (instalacionId === antes.instalacionId) return Promise.resolve();
    const { localidadId } = antes;
    return exigirInstalacionDelLote(this.dependencias.instalaciones, { instalacionId, localidadId });
  }
}
