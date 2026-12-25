import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { ErrorEsperado } from '../../../../core/compartido/dominio/errores.js';
import type { CargaInicialDePlantacionDto } from '../../dto/carga-inicial-de-plantacion.dto.js';
import type { PlantacionDto } from '../../dto/plantacion.dto.js';
import type { ActivosExistentes, ActivosLigables, CargaInicialDeLaEmpresa } from '../../puertos/carga-inicial.js';
import type { ConsultasParaCerrar } from '../../puertos/cierres.js';
import type { AuxiliarDeCostos } from '../../puertos/labores.js';
import type { PermisosDelOperador } from '../../puertos/reapertura-de-activos-fijos.js';
import type { RepositorioCiclos } from '../../puertos/repositorio-ciclos.js';
import type { ConsultasPlantaciones } from '../../puertos/repositorio-plantaciones.js';
import { activoDeLaCargaInicial } from '../plantaciones/dependencias-de-produccion.js';
import { cicloSinCostos } from './ciclo-sin-costos.js';

/** Lo que usa mirar la carga inicial de una plantación. */
export interface DependenciasDeCargaDePlantacion {
  unidadDeTrabajo: UnidadDeTrabajo;
  consultasDePlantaciones: ConsultasPlantaciones;
  ciclos: RepositorioCiclos;
  auxiliar: AuxiliarDeCostos;
  costos: ConsultasParaCerrar;
  activosExistentes: ActivosExistentes;
  activosLigables: ActivosLigables;
  cargaInicial: CargaInicialDeLaEmpresa;
  permisos: PermisosDelOperador;
}

type Motivo = CargaInicialDePlantacionDto['motivoSinLigar'];
type Situacion = { plantacion: PlantacionDto; abierta: boolean };

/**
 * Lo que la ficha de una plantación ofrece de la carga inicial: ligarla a un activo que ya existía o deshacerlo. Aplica
 * las mismas reglas que las acciones y no escribe nada.
 */
export class ObtenerCargaInicialDePlantacion {
  constructor(private readonly dependencias: DependenciasDeCargaDePlantacion) {}

  /** @throws RecursoNoEncontrado si la plantación no existe o el operador no la ve. */
  async ejecutar(operador: Operador, plantacionId: string): Promise<CargaInicialDePlantacionDto> {
    const veActivos = await this.dependencias.permisos.tiene(operador, 'activos-fijos.activos.ver');
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.leer(operador, { plantacionId, veActivos }));
  }

  private async leer(
    operador: Operador,
    { plantacionId, veActivos }: { plantacionId: string; veActivos: boolean },
  ): Promise<CargaInicialDePlantacionDto> {
    const { fechaDeInicio, cerrada } = await this.dependencias.cargaInicial.obtener(operador);
    const plantacion = await this.dependencias.consultasDePlantaciones.obtener(plantacionId);
    const situacion = { plantacion, abierta: fechaDeInicio !== null && !cerrada };
    const ligada = (await activoDeLaCargaInicial(this.dependencias, plantacion)) !== null;
    const enFormacion = situacion.abierta && plantacion.estado === 'en_formacion';
    const motivoSinLigar = enFormacion ? await this.motivoSinLigar(plantacion) : null;
    const puedeLigar = enFormacion && motivoSinLigar === null;
    return {
      ...{ plantacionId, fechaDeInicio, ligada, puedeLigar, motivoSinLigar },
      puedeDesligar: ligada && (await this.desligable(situacion)),
      activos: puedeLigar && veActivos ? await this.dependencias.activosLigables.ligables() : null,
    };
  }

  private async motivoSinLigar(plantacion: PlantacionDto): Promise<Motivo> {
    try {
      await cicloSinCostos(this.dependencias, plantacion);
      return null;
    } catch (error) {
      if (!(error instanceof ErrorEsperado)) throw error;
      return { codigo: error.codigo, mensaje: error.message };
    }
  }

  private async desligable({ plantacion, abierta }: Situacion): Promise<boolean> {
    if (!abierta || plantacion.estado !== 'en_produccion') return false;
    return (await this.dependencias.costos.campanasDeLaPlantacion(plantacion.id, false)) === 0;
  }
}
