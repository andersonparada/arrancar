import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { PlantacionConCampanas, PlantacionFueraDeEstado } from '../../../dominio/errores-de-cierres.js';
import { PlantacionRetirada } from '../../../dominio/eventos-de-cierres.js';
import type { PlantacionDto, SolicitudDeRetiro } from '../../dto/plantacion.dto.js';
import { plantacionExistente } from './dependencias-de-plantaciones.js';
import {
  baseDeEventoDeProduccion,
  cicloDeFormacionDe,
  fechaDelPaso,
  type DependenciasDeProduccion,
} from './dependencias-de-produccion.js';

type Entrada = { plantacionId: string; solicitud: SolicitudDeRetiro };

export class RetirarPlantacion {
  constructor(private readonly dependencias: DependenciasDeProduccion) {}

  /**
   * Retira la plantación (renovación, zoca, plaga, §3.7): pide a Activos fijos la baja de su activo con la causa y la deja
   * `retirada`. Sin campañas abiertas. La auditoría guarda la plantación como estaba (acción `inactivar`, con la causa).
   * @throws RecursoNoEncontrado si la plantación no existe o el operador no la ve.
   * @throws PlantacionFueraDeEstado si no está en producción.
   * @throws PlantacionConCampanas si tiene campañas abiertas.
   * @throws PlantacionInvalida si falta la causa o la fecha no sirve; y los errores de la baja en Activos fijos.
   */
  ejecutar(operador: Operador, entrada: Entrada): Promise<PlantacionDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.retirar(operador, entrada));
  }

  private async retirar(operador: Operador, entrada: Entrada): Promise<PlantacionDto> {
    const { plantaciones, consultasDePlantaciones, auditoria, activos, costos } = this.dependencias;
    const { plantacionId, solicitud } = entrada;
    const plantacion = await plantacionExistente(plantaciones, plantacionId);
    const anterior = await consultasDePlantaciones.obtener(plantacionId);
    if (anterior.estado !== 'en_produccion') throw new PlantacionFueraDeEstado('La plantación no está en producción.');
    if ((await costos.campanasDeLaPlantacion(plantacionId, true)) > 0)
      throw new PlantacionConCampanas('retirar la plantación');
    const fecha = await fechaDelPaso(this.dependencias, operador, solicitud.fecha);
    plantacion.retirar({ fecha, causa: solicitud.causa });
    const causa = plantacion.instantanea().causaDeRetiro ?? solicitud.causa;
    await activos.darDeBaja(operador, { plantacionId, fecha, causa });
    await plantaciones.guardar(plantacion);
    const accion = { recurso: 'cultivos.plantaciones', registroId: plantacionId, accion: 'inactivar' } as const;
    await auditoria.registrar({ ...accion, anterior, motivo: causa });
    await this.anunciar({ anterior, fecha, causa });
    return consultasDePlantaciones.obtener(plantacionId);
  }

  private async anunciar(entrada: { anterior: PlantacionDto; fecha: string; causa: string }): Promise<void> {
    const { anterior, fecha, causa } = entrada;
    const ciclo = await cicloDeFormacionDe(this.dependencias.ciclos, anterior);
    await this.dependencias.publicadorDeEventos.publicar([
      new PlantacionRetirada({
        ...baseDeEventoDeProduccion(ciclo, fecha),
        ...{ plantacionId: anterior.id, causa },
        activoFijoId: anterior.activoFijoId ?? '',
      }),
    ]);
  }
}
