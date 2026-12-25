import type { AvisoDeRentaEnEspecie } from '../../dominio/aviso-de-renta-en-especie.js';
import type { AvisoDeLabor } from '../../dominio/avisos-de-labor.js';

/** Quién mira: sin `costos.ver` no ve dinero; sin `cambiar-tarifa` no fija la tarifa del jornal. */
export interface VistaDeCostos {
  verCostos: boolean;
  puedeCambiarTarifa: boolean;
  /** Ve el DPI de los trabajadores: exige `cultivos.jornaleros.ver` (§22.1). */
  verDpi: boolean;
}

/** Un trabajador del detalle; el dinero es nulo para quien no ve costos. */
export interface TrabajadorDeLaborDto {
  id: string;
  jornaleroId: string | null;
  nombre: string;
  dpi: string | null;
  jornales: string;
  afiliadoIgss: boolean;
  factorAplicado: string | null;
  monto: string | null;
  prestaciones: string | null;
  cuotasPatronales: string | null;
  /** Solo quien viene de Planilla: de él no hay DPI ni dinero. */
  trabajadorId: string | null;
  parte: string | null;
  horas: string | null;
  unidades: string | null;
}

/** Una labor tal como se ve en pantalla. El dinero va como texto y es nulo para quien no tiene `costos.ver`. */
export interface LaborDto {
  id: string;
  anio: number;
  numero: number;
  cicloId: string;
  cicloCodigo: string;
  localidadId: string;
  parcelaId: string | null;
  parcelaCodigo: string | null;
  fecha: string;
  tipoDeLaborId: string;
  tipoDeLaborNombre: string;
  rubroId: string;
  rubroNombre: string;
  jornales: string;
  jornalesConIgss: string;
  tarifa: string | null;
  costoDeJornales: string | null;
  bonificacionDiaria: string | null;
  factorDePrestaciones: string | null;
  factorDeCuotasPatronales: string | null;
  prestaciones: string | null;
  cuotasPatronales: string | null;
  cargaLaboral: string | null;
  activoFijoId: string | null;
  horasDeMaquina: string | null;
  areaTrabajadaM2: string | null;
  observaciones: string | null;
  estado: 'vigente' | 'anulada';
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  /** `planilla`: se anotó en «El día de la cuadrilla», la paga Planilla y se corrige allí. */
  origenDeJornales: 'cultivos' | 'planilla';
  unidad: string | null;
  unidades: string | null;
  trabajadores: TrabajadorDeLaborDto[];
  avisos: AvisoDeLabor[];
}

/** Un trabajador de la solicitud: del catálogo (`jornaleroId`) o con nombre escrito. */
export interface SolicitudDeTrabajador {
  jornaleroId: string | null;
  nombre: string | null;
  dpi: string | null;
  jornales: string;
  afiliadoIgss: boolean | null;
}

/** Lo que se recibe para registrar una labor, ya validado en su forma. */
export interface SolicitudDeLabor {
  cicloId: string;
  parcelaId: string | null;
  fecha: string;
  tipoDeLaborId: string;
  /** Si no llega, el del tipo de labor. */
  rubroId: string | null;
  jornales: string;
  jornalesConIgss: string | null;
  tarifa: string | null;
  trabajadores: SolicitudDeTrabajador[];
  activoFijoId: string | null;
  horasDeMaquina: string | null;
  areaTrabajadaM2: string | null;
  observaciones: string | null;
}

export interface FiltrosDeLabores {
  cicloId?: string;
  localidadId?: string;
  tipoDeLaborId?: string;
  desde?: string;
  hasta?: string;
  incluirAnuladas?: boolean;
}

/** Lo que el campo trae a mano: lo que el usuario registró en los últimos 30 días. */
export interface CamposRecientesDto {
  ciclos: Array<{
    id: string;
    codigo: string;
    nombre: string;
    localidadId: string;
    /** Costo real entre presupuesto, en porcentaje; nulo sin `costos.ver` o sin presupuesto. */
    porcentajeDelPresupuesto: string | null;
  }>;
  tiposDeLabor: Array<{ id: string; nombre: string; rubroId: string }>;
  /** Las bodegas de las últimas aplicaciones del usuario, la más reciente primero; solo las que Inventarios le deja ver. */
  bodegas: Array<{ id: string; nombre: string }>;
}

/**
 * De dónde viene una fila `traslado_entre_ciclos` de la hoja de costo (§22.3, CU-6e): la división o el ajuste de ella, el
 * otro ciclo y, en un ajuste, el hecho que lo causó. La pantalla arma la leyenda («Traslado al ciclo X», «Ajuste de la
 * división con el ciclo X por <hecho> del <fecha>»).
 */
export interface TrasladoDelCicloDto {
  divisionId: string;
  tipo: 'division' | 'ajuste';
  /**
   * El renglón mueve un centavo en un rubro que el hecho no tocó, por el redondeo acumulado (CU-6e-P5). La hoja de costo lo
   * muestra como «Ajuste de redondeo de la división con el ciclo X».
   */
  esDeRedondeo: boolean;
  otroCicloId: string;
  otroCicloNombre: string;
  causa: { origen: string; fechaDelHecho: string } | null;
}

/** Una fila del auxiliar de costos de un ciclo. */
export interface CostoDelCicloDto {
  id: string;
  fecha: string;
  /** La fecha del hecho que causa la fila (en una reversa, la de su original). */
  fechaDelHecho: string;
  origen: string;
  origenId: string;
  rubroId: string | null;
  rubroNombre: string | null;
  parcelaId: string | null;
  monto: string;
  esReversa: boolean;
  /** Solo en las filas `traslado_entre_ciclos`. */
  traslado: TrasladoDelCicloDto | null;
}

/** Lo que da el auxiliar de un ciclo: su costo real y sus filas. */
export interface CostosDelAuxiliarDto {
  cicloId: string;
  /** Suma de los cargos (sin cosecha, pérdida ni traslado, §3.5), con sus reversas. */
  costoReal: string;
  /** Lo que las cosechas sacaron del ciclo hacia la bodega (positivo; las anuladas se descuentan). */
  pasoABodega: string;
  /** La suma de todas las filas: lo que todavía carga la siembra. */
  quedaEnElCiclo: string;
  /** Mano de obra de planillas que llegó con el ciclo cerrado y está en variación; solo si la hay. */
  manoDeObraEnVariacion?: string;
  filas: CostoDelCicloDto[];
}

/** Los costos de un ciclo con los avisos de lo que todavía no incluye (R-11: la renta en especie sin devengar). */
/** La mano de obra anotada en «El día de la cuadrilla» sin planilla aprobada: no está en el costo registrado. */
export interface ManoDeObraDelCicloDto {
  salarial: string;
  bonificacion: string;
  cuotasPatronales: string;
  prestaciones: string;
  /** Nulo si no hay con qué estimar. */
  total: string | null;
  totalConLoEstimado: string | null;
  /** Algún factor de carga está en cero: no sirve para un costo por unidad. */
  faltanCargas: boolean;
  laboresPendientes: number;
  /** Con renglones sin precio, sin jornal o sin cantidad. */
  laboresIncompletas: number;
}

export interface CostosDelCicloDto extends CostosDelAuxiliarDto {
  avisos: AvisoDeRentaEnEspecie[];
  manoDeObraEstimada: ManoDeObraDelCicloDto | null;
}
