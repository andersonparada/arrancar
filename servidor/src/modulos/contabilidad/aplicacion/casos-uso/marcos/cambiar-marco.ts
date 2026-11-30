import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { MarcoConPartidasEnElEjercicio, MarcoInvalido, marcoValido } from '../../../dominio/marcos/marco.js';
import type { MarcoDesde } from '../../../dominio/marcos/marco-vigente.js';
import type { MarcoDto, SolicitudDeMarco } from '../../dto/marco.dto.js';
import { marcoADto, type DependenciasDeMarcos } from './dependencias-de-marcos.js';

export class CambiarMarco {
  constructor(
    private readonly dependencias: Pick<DependenciasDeMarcos, 'unidadDeTrabajo' | 'repositorio' | 'auditoria'>,
  ) {}

  /**
   * Fija el marco contable que rige desde un ejercicio. Solo se puede si ese ejercicio y los siguientes no tienen
   * partidas contabilizadas (una sola contabilidad, C. Com. art. 375). Cambiar una fila que ya existe deja la anterior
   * en la auditoría.
   * Una vez adoptada la edición 2025 no se vuelve a la 2015 (uniformidad de las políticas, NIIF Pymes 10.8).
   * @throws MarcoInvalido si la edición no corresponde al marco o se vuelve a la 2015 después de la 2025.
   * @throws MarcoConPartidasEnElEjercicio si ya hay partidas desde ese ejercicio.
   */
  ejecutar(operador: Operador, ejercicio: number, solicitud: SolicitudDeMarco): Promise<MarcoDto> {
    const { unidadDeTrabajo, repositorio, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await repositorio.bloquearContabilizacion();
      const nuevo = {
        desdeEjercicio: ejercicio,
        ...marcoValido(ejercicio, await this.completarEdicion(ejercicio, solicitud)),
      };
      await this.rechazarVolverALa2015(nuevo);
      const anterior = await repositorio.obtener(ejercicio);
      if (anterior && anterior.marco === nuevo.marco && anterior.edicion === nuevo.edicion) return marcoADto(anterior);
      if (await repositorio.hayPartidasDesde(ejercicio)) throw new MarcoConPartidasEnElEjercicio(ejercicio);
      await repositorio.guardar(operador.empresaId, nuevo);
      if (anterior)
        await auditoria.registrar({
          recurso: 'contabilidad.marcos',
          registroId: `${operador.empresaId}:${ejercicio}`,
          accion: 'corregir',
          anterior: marcoADto(anterior),
        });
      return marcoADto(nuevo);
    });
  }

  /** Sin edición en la solicitud, se conserva la 2025 si ya se adoptó antes (no se pide volver a la 2015). */
  private async completarEdicion(ejercicio: number, solicitud: SolicitudDeMarco): Promise<SolicitudDeMarco> {
    if (solicitud.marco !== 'niif_pymes' || solicitud.edicion) return solicitud;
    const filas = await this.dependencias.repositorio.listar();
    const adoptada = filas.some(
      (f) => f.desdeEjercicio <= ejercicio && f.marco === 'niif_pymes' && f.edicion === '2025',
    );
    return adoptada ? { ...solicitud, edicion: '2025' } : solicitud;
  }

  private async rechazarVolverALa2015(nuevo: MarcoDesde): Promise<void> {
    if (nuevo.edicion !== '2015') return;
    const filas = await this.dependencias.repositorio.listar();
    if (filas.some((f) => f.desdeEjercicio <= nuevo.desdeEjercicio && f.edicion === '2025'))
      throw new MarcoInvalido('Ya se adoptó la edición 2025 de la NIIF para las Pymes: no se vuelve a la 2015.');
  }
}
