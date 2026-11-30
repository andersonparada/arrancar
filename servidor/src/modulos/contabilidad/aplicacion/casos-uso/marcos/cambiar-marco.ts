import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { MarcoConPartidasEnElEjercicio, marcoValido } from '../../../dominio/marcos/marco.js';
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
   * @throws MarcoInvalido si la edición no corresponde al marco.
   * @throws MarcoConPartidasEnElEjercicio si ya hay partidas desde ese ejercicio.
   */
  ejecutar(operador: Operador, ejercicio: number, solicitud: SolicitudDeMarco): Promise<MarcoDto> {
    const { unidadDeTrabajo, repositorio, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const nuevo = { desdeEjercicio: ejercicio, ...marcoValido(ejercicio, solicitud) };
      await repositorio.bloquearContabilizacion();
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
}
