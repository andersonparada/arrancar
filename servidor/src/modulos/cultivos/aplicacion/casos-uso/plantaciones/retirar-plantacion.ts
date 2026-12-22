import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { PlantacionConCampanas, PlantacionFueraDeEstado } from '../../../dominio/errores-de-cierres.js';
import { PlantacionDeLaCargaInicial } from '../../../dominio/errores-de-saldo-inicial.js';
import { PlantacionRetirada } from '../../../dominio/eventos-de-cierres.js';
import type { PlantacionDto, SolicitudDeRetiro } from '../../dto/plantacion.dto.js';
import type { ActivoExistente } from '../../puertos/carga-inicial.js';
import { plantacionExistente } from './dependencias-de-plantaciones.js';
import {
  baseDeEventoDeProduccion,
  activoDeLaCargaInicial,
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
   * @throws PlantacionDeLaCargaInicial si su activo ya existía al empezar y todavía no está dado de baja en Activos fijos.
   * @throws PlantacionInvalida si falta la causa o la fecha no sirve; y los errores de la baja en Activos fijos.
   */
  ejecutar(operador: Operador, entrada: Entrada): Promise<PlantacionDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.retirar(operador, entrada));
  }

  private async retirar(operador: Operador, entrada: Entrada): Promise<PlantacionDto> {
    const { plantaciones, consultasDePlantaciones, auditoria, costos } = this.dependencias;
    const { plantacionId, solicitud } = entrada;
    const plantacion = await plantacionExistente(plantaciones, plantacionId);
    const anterior = await consultasDePlantaciones.obtener(plantacionId);
    if (anterior.estado !== 'en_produccion') throw new PlantacionFueraDeEstado('La plantación no está en producción.');
    if ((await costos.campanasDeLaPlantacion(plantacionId, true)) > 0)
      throw new PlantacionConCampanas('retirar la plantación');
    const fecha = await fechaDelPaso(this.dependencias, operador, solicitud.fecha);
    plantacion.retirar({ fecha, causa: solicitud.causa });
    const causa = plantacion.instantanea().causaDeRetiro ?? solicitud.causa;
    const deLaCarga = await activoDeLaCargaInicial(this.dependencias, anterior);
    await this.darDeBajaElActivo(operador, { anterior, fecha, causa, deLaCarga });
    await plantaciones.guardar(plantacion);
    const accion = { recurso: 'cultivos.plantaciones', registroId: plantacionId, accion: 'inactivar' } as const;
    await auditoria.registrar({ ...accion, anterior, motivo: causa });
    if (!deLaCarga) await this.anunciar({ anterior, fecha, causa });
    return consultasDePlantaciones.obtener(plantacionId);
  }

  /**
   * El activo de Cultivos se da de baja con la orden de Activos fijos. El que ya existía al empezar (carga inicial) no es
   * de Cultivos: ya debe estar dado de baja allá, y aquí solo se retira la plantación (sin evento: la baja y su partida
   * son de Activos fijos).
   */
  private async darDeBajaElActivo(
    operador: Operador,
    entrada: { anterior: PlantacionDto; fecha: string; causa: string; deLaCarga: ActivoExistente | null },
  ): Promise<void> {
    const { anterior, fecha, causa, deLaCarga } = entrada;
    if (!deLaCarga) {
      await this.dependencias.activos.darDeBaja(operador, { plantacionId: anterior.id, fecha, causa });
      return;
    }
    if (deLaCarga.estado !== 'dado_de_baja')
      throw new PlantacionDeLaCargaInicial('retirar mientras su activo siga vigente');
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
