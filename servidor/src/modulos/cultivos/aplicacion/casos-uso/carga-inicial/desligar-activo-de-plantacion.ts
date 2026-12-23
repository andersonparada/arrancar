import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { PlantacionConCampanas, PlantacionFueraDeEstado } from '../../../dominio/errores-de-cierres.js';
import { PlantacionNoLigadaALaCarga } from '../../../dominio/errores-de-saldo-inicial.js';
import { motivoDeCorreccion } from '../../../dominio/saldo-inicial-del-ciclo.js';
import type { PlantacionDto } from '../../dto/plantacion.dto.js';
import type { SolicitudDeMotivo } from '../../dto/saldo-inicial.dto.js';
import type { ActivosExistentes, CargaInicialDeLaEmpresa } from '../../puertos/carga-inicial.js';
import type { ConsultasParaCerrar } from '../../puertos/cierres.js';
import type { RepositorioCiclos } from '../../puertos/repositorio-ciclos.js';
import type { ConsultasPlantaciones, RepositorioPlantaciones } from '../../puertos/repositorio-plantaciones.js';
import { plantacionExistente } from '../plantaciones/dependencias-de-plantaciones.js';
import { activoDeLaCargaInicial, cicloDeFormacionDe } from '../plantaciones/dependencias-de-produccion.js';
import {
  devolverLaVariacion,
  paraAuditar,
  type DependenciasDeDevolucion,
  type VariacionDevuelta,
} from '../variacion/devolver-la-variacion.js';
import { fechaDeInicioParaCorregir } from './filas-del-saldo-inicial.js';

/** Lo que usa deshacer la ligadura de una plantación con su activo existente. */
export interface DependenciasDeDesligadura extends DependenciasDeDevolucion {
  publicadorDeEventos: PublicadorEventos;
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  plantaciones: RepositorioPlantaciones;
  consultasDePlantaciones: ConsultasPlantaciones;
  ciclos: RepositorioCiclos;
  costos: ConsultasParaCerrar;
  activosExistentes: ActivosExistentes;
  cargaInicial: CargaInicialDeLaEmpresa;
}

type Entrada = { plantacionId: string; solicitud: SolicitudDeMotivo };

export class DesligarActivoDePlantacion {
  constructor(private readonly dependencias: DependenciasDeDesligadura) {}

  /**
   * Deshace la ligadura de una plantación con su activo existente, con la carga abierta (respuesta del representante del
   * 2026-12-21): la plantación vuelve a «en formación» y su ciclo de formación se reabre. No toca el activo en Activos
   * fijos y solo publica eventos si al ciclo volvió algo que estaba en variación. Exige motivo, que la plantación no tenga
   * campañas y que el activo ya existiera al empezar; deja `corregir` en la auditoría. Con la carga cerrada se rechaza: el
   * ajuste se hace en Contabilidad.
   * @throws RecursoNoEncontrado si la plantación no existe o el operador no la ve.
   * @throws SaldoInicialInvalido si falta el motivo.
   * @throws SaldoInicialSinFechaDeInicio, CorreccionConCargaCerrada según la carga de la empresa.
   * @throws PlantacionFueraDeEstado si no está en producción.
   * @throws PlantacionNoLigadaALaCarga si su activo no existía al empezar (lo creó Cultivos).
   * @throws PlantacionConCampanas si ya tiene campañas sin anular.
   */
  ejecutar(operador: Operador, entrada: Entrada): Promise<PlantacionDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.desligar(operador, entrada));
  }

  private async desligar(operador: Operador, entrada: Entrada): Promise<PlantacionDto> {
    const { plantaciones, consultasDePlantaciones, ciclos } = this.dependencias;
    const { plantacionId } = entrada;
    const motivo = motivoDeCorreccion(entrada.solicitud.motivo);
    await fechaDeInicioParaCorregir(this.dependencias.cargaInicial, operador);
    const plantacion = await plantacionExistente(plantaciones, plantacionId);
    const anterior = await consultasDePlantaciones.obtener(plantacionId);
    await this.exigirDesligable(anterior);
    const ciclo = await cicloDeFormacionDe(ciclos, anterior);
    plantacion.anularInicioDeProduccion();
    await plantaciones.guardar(plantacion);
    ciclo.reabrir({ conCorte: false });
    await ciclos.guardar(ciclo);
    const devuelta = await devolverLaVariacion(this.dependencias, operador, ciclo);
    await this.auditar(plantacionId, { anterior, devuelta, motivo });
    if (devuelta.eventos.length > 0) await this.dependencias.publicadorDeEventos.publicar(devuelta.eventos);
    return consultasDePlantaciones.obtener(plantacionId);
  }

  private auditar(
    registroId: string,
    { anterior, devuelta, motivo }: { anterior: PlantacionDto; devuelta: VariacionDevuelta; motivo: string },
  ): Promise<void> {
    return this.dependencias.auditoria.registrar({
      ...{ recurso: 'cultivos.plantaciones', registroId, accion: 'corregir', motivo },
      anterior: { ...anterior, variacionDevuelta: paraAuditar(devuelta) },
    });
  }

  private async exigirDesligable(plantacion: PlantacionDto): Promise<void> {
    if (plantacion.estado !== 'en_produccion')
      throw new PlantacionFueraDeEstado('La plantación no está en producción.');
    if (!(await activoDeLaCargaInicial(this.dependencias, plantacion))) throw new PlantacionNoLigadaALaCarga();
    if ((await this.dependencias.costos.campanasDeLaPlantacion(plantacion.id, false)) > 0)
      throw new PlantacionConCampanas('desligar el activo');
  }
}
