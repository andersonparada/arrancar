import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import {
  PlantacionConCampanas,
  PlantacionFueraDeEstado,
  ReaperturaConFechaCerrada,
} from '../../../dominio/errores-de-cierres.js';
import { CicloInvalido } from '../../../dominio/errores-de-ciclos.js';
import { InicioDeProduccionAnulado } from '../../../dominio/eventos-de-cierres.js';
import type { PlantacionDto } from '../../dto/plantacion.dto.js';
import { plantacionExistente } from './dependencias-de-plantaciones.js';
import {
  baseDeEventoDeProduccion,
  cicloDeFormacionDe,
  filaDeTraslado,
  type DependenciasDeProduccion,
} from './dependencias-de-produccion.js';

type Entrada = { plantacionId: string; motivo: string };

export class AnularInicioDeProduccion {
  constructor(private readonly dependencias: DependenciasDeProduccion) {}

  /**
   * Deshace el paso a producción (§3.7): solo si Activos fijos acepta anular su activo (sin depreciación cerrada y con el mes
   * abierto), el mes del paso sigue abierto y la plantación no tiene campañas. Reabre el ciclo de formación, le devuelve su
   * saldo con la fila contraria de `traslado_a_activo` y deja la plantación en formación.
   * @throws RecursoNoEncontrado si la plantación no existe o el operador no la ve.
   * @throws CicloInvalido si falta el motivo.
   * @throws PlantacionFueraDeEstado si no está en producción.
   * @throws PlantacionConCampanas si ya tiene campañas sin anular.
   * @throws ReaperturaConFechaCerrada si el período del paso ya está cerrado.
   * @throws ErrorEsperado de Activos fijos (`activo_con_libros_usados`…); nada queda a medias.
   */
  ejecutar(operador: Operador, entrada: Entrada): Promise<PlantacionDto> {
    const motivo = entrada.motivo.trim();
    if (!motivo || motivo.length > 300) throw new CicloInvalido('El motivo lleva de 1 a 300 caracteres.');
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () =>
      this.anular(operador, { plantacionId: entrada.plantacionId, motivo }),
    );
  }

  private async anular(operador: Operador, entrada: Entrada): Promise<PlantacionDto> {
    const { plantaciones, consultasDePlantaciones, auditoria, ciclos, activos } = this.dependencias;
    const { plantacionId, motivo } = entrada;
    const plantacion = await plantacionExistente(plantaciones, plantacionId);
    const anterior = await consultasDePlantaciones.obtener(plantacionId);
    await this.exigirDeshacible(operador, anterior);
    const ciclo = await cicloDeFormacionDe(ciclos, anterior);
    plantacion.anularInicioDeProduccion();
    await plantaciones.guardar(plantacion);
    await activos.anular(operador, { plantacionId, motivo });
    const { fecha, traslado } = await this.devolverElTraslado(operador, { ciclo, anterior });
    ciclo.reabrir();
    await ciclos.guardar(ciclo);
    const accion = { recurso: 'cultivos.plantaciones', registroId: plantacionId, accion: 'reabrir' } as const;
    await auditoria.registrar({ ...accion, anterior, motivo });
    await this.anunciar(ciclo, { anterior, fecha, traslado });
    return consultasDePlantaciones.obtener(plantacionId);
  }

  /** La fila contraria de `traslado_a_activo` por lo que había pasado a Activos fijos. */
  private async devolverElTraslado(operador: Operador, entrada: { ciclo: Ciclo; anterior: PlantacionDto }) {
    const { ciclo, anterior } = entrada;
    const traslado = (await this.dependencias.costos.totales(ciclo.id.valor)).trasladoAActivoCentavos;
    const hoy = await this.dependencias.reloj.hoy(operador);
    const inicio = anterior.fechaDeInicioDeProduccion ?? hoy;
    const fecha = hoy > inicio ? hoy : inicio;
    await this.dependencias.auxiliar.agregar(
      filaDeTraslado(ciclo, {
        activoId: anterior.activoFijoId ?? anterior.id,
        fecha,
        montoCentavos: traslado,
        esReversa: true,
      }),
    );
    return { fecha, traslado };
  }

  private async anunciar(
    ciclo: Ciclo,
    entrada: { anterior: PlantacionDto; fecha: string; traslado: number },
  ): Promise<void> {
    const { anterior, fecha, traslado } = entrada;
    await this.dependencias.publicadorDeEventos.publicar([
      new InicioDeProduccionAnulado({
        ...baseDeEventoDeProduccion(ciclo, fecha),
        ...{ plantacionId: anterior.id, claseDeActivoId: null, montoCentavos: traslado },
        activoFijoId: anterior.activoFijoId ?? '',
      }),
    ]);
  }

  private async exigirDeshacible(operador: Operador, plantacion: PlantacionDto): Promise<void> {
    if (plantacion.estado !== 'en_produccion')
      throw new PlantacionFueraDeEstado('La plantación no está en producción.');
    if ((await this.dependencias.costos.campanasDeLaPlantacion(plantacion.id, false)) > 0)
      throw new PlantacionConCampanas('deshacer el inicio de la producción');
    const inicio = plantacion.fechaDeInicioDeProduccion ?? '';
    if ((await this.dependencias.fechas.primerDiaAbierto(operador, inicio)) !== null)
      throw new ReaperturaConFechaCerrada(inicio);
  }
}
