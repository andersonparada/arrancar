import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { CicloNoAbierto, PlantacionInvalida } from '../../../dominio/errores-de-ciclos.js';
import { PlantacionFueraDeEstado } from '../../../dominio/errores-de-cierres.js';
import {
  ActivoNoSirveParaPlantacion,
  PlantacionConCostoDeFormacion,
  SaldoInicialConCargaCerrada,
  SaldoInicialSinFechaDeInicio,
} from '../../../dominio/errores-de-saldo-inicial.js';
import type { PlantacionDto, SolicitudDeActivoExistente } from '../../dto/plantacion.dto.js';
import type { ActivosExistentes, CargaInicialDeLaEmpresa } from '../../puertos/carga-inicial.js';
import type { AuxiliarDeCostos } from '../../puertos/labores.js';
import type { RepositorioCiclos } from '../../puertos/repositorio-ciclos.js';
import type { ConsultasPlantaciones, RepositorioPlantaciones } from '../../puertos/repositorio-plantaciones.js';
import { soloSaldoInicialQuitado } from './filas-del-saldo-inicial.js';
import { plantacionExistente } from '../plantaciones/dependencias-de-plantaciones.js';
import { cicloDeFormacionDe } from '../plantaciones/dependencias-de-produccion.js';

/** Lo que usa ligar una plantación a un activo que ya existía. */
export interface DependenciasDeLigadura {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  plantaciones: RepositorioPlantaciones;
  consultasDePlantaciones: ConsultasPlantaciones;
  ciclos: RepositorioCiclos;
  auxiliar: AuxiliarDeCostos;
  activos: ActivosExistentes;
  cargaInicial: CargaInicialDeLaEmpresa;
}

type Entrada = { plantacionId: string; solicitud: SolicitudDeActivoExistente };

export class LigarPlantacionAActivoExistente {
  constructor(private readonly dependencias: DependenciasDeLigadura) {}

  /**
   * Carga inicial (`diseno-cultivos.md` §8): una plantación que ya producía al empezar a usar el sistema se liga al activo
   * que ya está en Activos fijos. Pasa a producción desde la fecha dicha y cierra su ciclo de formación sin mover costo ni
   * publicar el evento contable: el balance de apertura ya lleva el activo. Después, su inicio y su retiro se atienden en
   * Activos fijos (el activo no nació en Cultivos).
   * @throws RecursoNoEncontrado si la plantación o el activo no existen o el operador no los ve.
   * @throws PlantacionFueraDeEstado si ya no está en formación.
   * @throws SaldoInicialSinFechaDeInicio, SaldoInicialConCargaCerrada según la carga de la empresa.
   * @throws PlantacionInvalida si la fecha no es válida, no es anterior al inicio de la empresa o es anterior a la siembra.
   * @throws PlantacionConCostoDeFormacion si su formación ya tiene costos en el sistema.
   * @throws ActivoNoSirveParaPlantacion si el activo no es del balance, es de otro módulo, está dado de baja o ya es de otra plantación.
   */
  ejecutar(operador: Operador, entrada: Entrada): Promise<PlantacionDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.ligar(operador, entrada));
  }

  private async ligar(operador: Operador, entrada: Entrada): Promise<PlantacionDto> {
    const { plantaciones, consultasDePlantaciones, ciclos, auditoria } = this.dependencias;
    const { plantacionId, solicitud } = entrada;
    const { fechaDeInicioDeProduccion: fecha, activoFijoId } = solicitud;
    const plantacion = await plantacionExistente(plantaciones, plantacionId);
    const anterior = await consultasDePlantaciones.obtener(plantacionId);
    if (anterior.estado !== 'en_formacion') throw new PlantacionFueraDeEstado('La plantación no está en formación.');
    await this.exigirFechaDeCarga(operador, fecha);
    const ciclo = await this.cicloSinCostos(anterior);
    await this.exigirActivo(activoFijoId);
    plantacion.iniciarProduccion({ fecha, activoFijoId });
    await plantaciones.guardar(plantacion);
    ciclo.cerrar(fecha);
    await ciclos.guardar(ciclo);
    const motivo = 'Carga inicial: la plantación se liga a un activo que ya existía en Activos fijos';
    await auditoria.registrar({
      recurso: 'cultivos.plantaciones',
      registroId: plantacionId,
      accion: 'cerrar',
      anterior,
      motivo,
    });
    return consultasDePlantaciones.obtener(plantacionId);
  }

  /** El ciclo de formación, abierto y sin costo vigente: solo admite un saldo inicial ya quitado, con su fila contraria. */
  private async cicloSinCostos(plantacion: PlantacionDto): Promise<Ciclo> {
    const ciclo = await cicloDeFormacionDe(this.dependencias.ciclos, plantacion);
    if (!ciclo.estaAbierto()) throw new CicloNoAbierto();
    const { filas } = await this.dependencias.auxiliar.deCiclo(ciclo.id.valor);
    if (ciclo.instantanea().saldoInicialEn !== null || !soloSaldoInicialQuitado(filas))
      throw new PlantacionConCostoDeFormacion();
    return ciclo;
  }

  private async exigirFechaDeCarga(operador: Operador, fecha: string): Promise<void> {
    const { fechaDeInicio, cerrada } = await this.dependencias.cargaInicial.obtener(operador);
    if (fechaDeInicio === null) throw new SaldoInicialSinFechaDeInicio();
    if (cerrada) throw new SaldoInicialConCargaCerrada();
    if (fecha >= fechaDeInicio)
      throw new PlantacionInvalida(`La producción de una plantación que ya existía empezó antes del ${fechaDeInicio}.`);
  }

  private async exigirActivo(activoId: string): Promise<void> {
    const { activos } = this.dependencias;
    const activo = await activos.buscar(activoId);
    if (!activo) throw new RecursoNoEncontrado('El activo fijo');
    if (activo.tipoDeRegistro !== 'activo') throw new ActivoNoSirveParaPlantacion('no es un activo del balance');
    if (activo.estado === 'dado_de_baja') throw new ActivoNoSirveParaPlantacion('ya está dado de baja');
    if (activo.moduloDeOrigen !== null) throw new ActivoNoSirveParaPlantacion('lo creó otro módulo');
    if ((await activos.plantacionDelActivo(activoId)) !== null)
      throw new ActivoNoSirveParaPlantacion('ya es de otra plantación');
  }
}
