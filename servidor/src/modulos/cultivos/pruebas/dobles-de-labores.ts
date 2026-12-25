import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import { aCentavos, deCentavos } from '../../core/compartido/dominio/centavos.js';
import { textoDeMedios } from '../dominio/datos-de-labor.js';
import type { Ciclo, CicloId } from '../dominio/ciclo.js';
import type { Labor, LaborId } from '../dominio/labor.js';
import type { LaborDto, CostosDelAuxiliarDto, SolicitudDeLabor } from '../aplicacion/dto/labor.dto.js';
import type {
  AuxiliarDeCostos,
  ConfiguracionDeJornales,
  ConsultasDeLabores,
  FechaDeInicioDeLaEmpresa,
  FilaNuevaDelAuxiliar,
  JornaleroParaLabor,
  ParametrosDeJornalesDeLaEmpresa,
  ReferenciasDeLabores,
  RepositorioDeLabores,
  TipoDeLaborParaLabor,
} from '../aplicacion/puertos/labores.js';
import type { RepositorioCiclos, ResultadoDeEliminarSinHistoria } from '../aplicacion/puertos/repositorio-ciclos.js';
import type { EnlacesDeOtrosIngresos } from '../aplicacion/puertos/cosechas.js';

/** Ciclos en memoria: solo lo que usan los casos de uso de las labores y de eliminar ciclos. */
export class CiclosEnMemoria implements RepositorioCiclos {
  readonly eliminados: string[] = [];
  resultadoAlEliminar: ResultadoDeEliminarSinHistoria = 'ok';

  constructor(private readonly ciclos: Ciclo[] = []) {}

  async buscarBloqueando(id: CicloId): Promise<Ciclo | null> {
    return this.ciclos.find((ciclo) => ciclo.id.valor === id.valor) ?? null;
  }

  async buscar(id: CicloId): Promise<Ciclo | null> {
    return this.ciclos.find((ciclo) => ciclo.id.valor === id.valor) ?? null;
  }

  async buscarPorCodigo(): Promise<Ciclo | null> {
    return null;
  }

  async agregar(ciclo: Ciclo): Promise<void> {
    this.ciclos.push(ciclo);
  }

  async guardar(): Promise<void> {}

  async eliminarSinHistoria(id: CicloId): Promise<ResultadoDeEliminarSinHistoria> {
    if (this.resultadoAlEliminar === 'ok') this.eliminados.push(id.valor);
    return this.resultadoAlEliminar;
  }
}

function dineroDto(p: ReturnType<Labor['instantanea']>) {
  const dinero = (centavos: number) => deCentavos(centavos);
  return {
    tarifa: p.tarifaCentavos === null ? null : dinero(p.tarifaCentavos),
    costoDeJornales: dinero(p.costo.costoCentavos),
    bonificacionDiaria: dinero(p.bonificacionCentavos),
    factorDePrestaciones: dinero(p.factorDePrestaciones),
    factorDeCuotasPatronales: dinero(p.factorDeCuotasPatronales),
    prestaciones: dinero(p.costo.prestacionesCentavos),
    cuotasPatronales: dinero(p.costo.cuotasPatronalesCentavos),
    cargaLaboral: dinero(p.costo.prestacionesCentavos + p.costo.cuotasPatronalesCentavos),
  };
}

function aDto(labor: Labor): LaborDto {
  const p = labor.instantanea();
  const { id, empresaId, trabajadores, maquina, areaTrabajadaCentesimas, medios, mediosConIgss, ...resto } = p;
  return {
    ...resto,
    ...dineroDto(p),
    id: id.valor,
    cicloCodigo: 'C-1',
    parcelaCodigo: null,
    tipoDeLaborNombre: 'Chapeo',
    rubroNombre: 'Mano de obra',
    jornales: textoDeMedios(medios),
    jornalesConIgss: textoDeMedios(mediosConIgss),
    activoFijoId: null,
    horasDeMaquina: null,
    areaTrabajadaM2: null,
    fechaDeAnulacion: p.anulacion?.fecha ?? null,
    motivoDeAnulacion: p.anulacion?.motivo ?? null,
    trabajadores: [],
    avisos: [],
  } as unknown as LaborDto;
}

/** Labores en memoria: responden de repositorio y de consultas. */
export class LaboresEnMemoria implements RepositorioDeLabores, ConsultasDeLabores {
  private readonly registros = new Map<string, Labor>();

  async buscarBloqueando(id: LaborId): Promise<Labor | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async agregar(labor: Labor): Promise<void> {
    this.registros.set(labor.id.valor, labor);
  }

  async guardarAnulacion(labor: Labor): Promise<void> {
    this.registros.set(labor.id.valor, labor);
  }

  async listar(): Promise<LaborDto[]> {
    return [...this.registros.values()].map(aDto);
  }

  async obtener(laborId: string): Promise<LaborDto> {
    const labor = this.registros.get(laborId);
    if (!labor) throw new RecursoNoEncontrado('La labor');
    return aDto(labor);
  }

  async recientes() {
    return { ciclos: [], tiposDeLabor: [], bodegas: [] };
  }
}

/** El auxiliar de costos en memoria. */
export class AuxiliarEnMemoria implements AuxiliarDeCostos {
  readonly filas: FilaNuevaDelAuxiliar[] = [];

  async agregar(fila: FilaNuevaDelAuxiliar): Promise<void> {
    this.filas.push(fila);
  }

  /** La fecha que cada prueba fije para el primer costo vigente; nula por omisión. */
  primerCosto: string | null = null;

  async primerCostoVigente(): Promise<string | null> {
    return this.primerCosto;
  }

  async deCiclo(cicloId: string): Promise<CostosDelAuxiliarDto> {
    const filas = this.filas.filter((fila) => fila.cicloId === cicloId);
    const total = filas.reduce((suma, fila) => suma + fila.montoCentavos, 0);
    const cifras = { costoReal: deCentavos(total), pasoABodega: '0.00', quedaEnElCiclo: deCentavos(total) };
    return { cicloId, ...cifras, filas: [] };
  }
}

/** Tipos de labor, rubros y jornaleros conocidos. */
export class ReferenciasDeLaboresEnMemoria implements ReferenciasDeLabores {
  constructor(
    private readonly conocidos: {
      tipos?: Record<string, TipoDeLaborParaLabor>;
      jornaleros?: Record<string, JornaleroParaLabor>;
    } = {},
  ) {}

  async tipoDeLabor(tipoDeLaborId: string): Promise<TipoDeLaborParaLabor | null> {
    return this.conocidos.tipos?.[tipoDeLaborId] ?? null;
  }

  async rubroActivo(): Promise<boolean> {
    return true;
  }

  async jornalero(jornaleroId: string): Promise<JornaleroParaLabor | null> {
    return this.conocidos.jornaleros?.[jornaleroId] ?? null;
  }

  async activoFijoExiste(): Promise<boolean> {
    return true;
  }
}

/** La configuración de jornales de la empresa, fija. */
export class ConfiguracionDeJornalesFija implements ConfiguracionDeJornales {
  constructor(private readonly parametros: Partial<ParametrosDeJornalesDeLaEmpresa> = {}) {}

  async obtener(): Promise<ParametrosDeJornalesDeLaEmpresa> {
    return {
      tarifaCentavos: aCentavos('100.00'),
      bonificacionCentavos: aCentavos('8.22'),
      factorDePrestaciones: 3055,
      factorDeCuotasPatronales: 1267,
      salarioMinimoCentavos: null,
      ...this.parametros,
    };
  }
}

/** La fecha de inicio de la empresa, fija. */
export class FechaDeInicioFija implements FechaDeInicioDeLaEmpresa {
  constructor(private readonly fecha: string | null = '2026-01-01') {}

  async obtener(): Promise<string | null> {
    return this.fecha;
  }
}

/** Los enlaces de otros ingresos de los subproductos: por omisión Contabilidad está apagada y no falta nada. */
export class EnlacesDeOtrosIngresosFijos implements EnlacesDeOtrosIngresos {
  constructor(public faltan: string[] = []) {}

  async rolesPorEnlazar(): Promise<string[]> {
    return this.faltan;
  }
}

/** La solicitud de una labor de cinco jornales, sin su ciclo ni su tipo. */
export const SOLICITUD_DE_LABOR: Omit<SolicitudDeLabor, 'cicloId' | 'tipoDeLaborId'> = {
  parcelaId: null,
  fecha: '2026-05-10',
  rubroId: null,
  jornales: '5',
  jornalesConIgss: null,
  tarifa: null,
  trabajadores: [],
  activoFijoId: null,
  horasDeMaquina: null,
  areaTrabajadaM2: null,
  observaciones: null,
};
