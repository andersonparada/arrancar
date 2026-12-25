import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** Una recomendación del servidor que no impide guardar la labor. */
export interface AvisoDeLabor {
  codigo: 'jornales_sin_igss' | 'sin_prestaciones' | 'base_menor_al_minimo' | 'libro_de_salarios';
  mensaje: string;
}

/** Un trabajador del detalle; el dinero es nulo para quien no ve costos. */
export interface TrabajadorDeLabor {
  id: string;
  jornaleroId: string | null;
  nombre: string;
  jornales: string;
  afiliadoIgss: boolean;
  monto: string | null;
}

/** Una labor tal como la manda el servidor; el dinero es nulo para quien no tiene `costos.ver`. */
export interface Labor {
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
  rubroNombre: string;
  jornales: string;
  jornalesConIgss: string;
  tarifa: string | null;
  costoDeJornales: string | null;
  cargaLaboral: string | null;
  horasDeMaquina: string | null;
  areaTrabajadaM2: string | null;
  observaciones: string | null;
  estado: 'vigente' | 'anulada';
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  trabajadores: TrabajadorDeLabor[];
  avisos: AvisoDeLabor[];
  /** `planilla`: se anotó en «El día de la cuadrilla»; se corrige allí. */
  origenDeJornales?: 'cultivos' | 'planilla';
  unidad?: string | null;
  unidades?: string | null;
}

/** Un trabajador al registrar: se elige del catálogo de jornaleros. */
export interface DatosDeTrabajadorDeLabor {
  jornaleroId: string;
  jornales: string;
}

/** Lo que se manda para registrar una labor. */
export interface DatosDeLabor {
  cicloId: string;
  parcelaId: string | null;
  fecha: string;
  tipoDeLaborId: string;
  jornales: string;
  jornalesConIgss: string | null;
  tarifa: string | null;
  trabajadores: DatosDeTrabajadorDeLabor[];
  activoFijoId: string | null;
  horasDeMaquina: string | null;
  areaTrabajadaM2: string | null;
  observaciones: string | null;
}

/** Los filtros de la lista; solo viaja lo que tiene valor. */
export interface FiltrosDeLabores {
  cicloId?: string | null;
  localidadId?: string | null;
  desde?: string | null;
  hasta?: string | null;
}

/** Lo que el campo trae a mano: lo que el usuario registró en los últimos 30 días. */
export interface CamposRecientes {
  ciclos: Array<{
    id: string;
    codigo: string;
    nombre: string;
    localidadId: string;
    porcentajeDelPresupuesto: string | null;
  }>;
  tiposDeLabor: Array<{ id: string; nombre: string; rubroId: string }>;
  /** Las bodegas de sus últimas aplicaciones, la más reciente primero. */
  bodegas: Array<{ id: string; nombre: string }>;
}

/** Una fila del auxiliar de costos de un ciclo. */
export interface CostoDelCiclo {
  id: string;
  fecha: string;
  origen: string;
  rubroNombre: string | null;
  monto: string;
  esReversa: boolean;
}

/** La mano de obra anotada en «El día de la cuadrilla» que todavía no es costo: estimada y por confirmar. */
export interface ManoDeObraEstimada {
  salarial: string;
  bonificacion: string;
  cuotasPatronales: string;
  prestaciones: string;
  /** Nulo si no hay con qué estimar. */
  total: string | null;
  totalConLoEstimado: string | null;
  faltanCargas: boolean;
  laboresPendientes: number;
  laboresIncompletas: number;
}

/** Una recomendación sobre el costo (p. ej. la renta en especie que falta devengar). */
export interface AvisoDeCostos {
  codigo: string;
  mensaje: string;
  /** Solo en el aviso de una división: de qué contrato es. */
  contratoId?: string;
}

export interface CostosDelCiclo {
  cicloId: string;
  costoReal: string;
  /** Lo que las cosechas llevaron a la bodega y lo que todavía carga la siembra. */
  pasoABodega: string;
  quedaEnElCiclo: string;
  /** Mano de obra de planillas que llegó con la siembra cerrada; ausente si no hay. */
  manoDeObraEnVariacion?: string;
  filas: CostoDelCiclo[];
  /** Solo para quien ve los contratos de Parcelas. */
  avisos?: AvisoDeCostos[];
  /** Nula o ausente: no hay nada de Planilla que estimar. */
  manoDeObraEstimada?: ManoDeObraEstimada | null;
}

const RUTA = '/cultivos/labores';

/** Los filtros como consulta de la URL. */
function consultaDe(filtros: FiltrosDeLabores): Record<string, string> {
  const consulta: Record<string, string> = {};
  for (const [clave, valor] of Object.entries(filtros)) if (valor) consulta[clave] = valor;
  return consulta;
}

export class ApiLabores {
  constructor(private readonly http: ClienteHttp) {}

  listar(filtros: FiltrosDeLabores = {}) {
    return this.http.obtener<Labor[]>(RUTA, consultaDe(filtros));
  }

  registrar(datos: DatosDeLabor) {
    return this.http.crear<Labor>(RUTA, datos);
  }

  anular(id: string, motivo: string) {
    return this.http.crear<Labor>(`${RUTA}/${id}/anular`, { motivo });
  }

  recientes() {
    return this.http.obtener<CamposRecientes>('/cultivos/campo/recientes');
  }

  /** El auxiliar de costos del ciclo; es dinero y exige `cultivos.costos.ver`. */
  costosDelCiclo(cicloId: string) {
    return this.http.obtener<CostosDelCiclo>(`/cultivos/ciclos/${cicloId}/costos`);
  }
}

export const apiLabores = new ApiLabores(clienteHttp);
