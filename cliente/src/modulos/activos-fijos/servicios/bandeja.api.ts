import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { OrigenDeActivo } from './activos.api';
import type { ClaseDeCostoElegible } from './costos.api';

/** Una línea del libro con costo por capitalizar. Los montos son texto con dos decimales; en una nota de crédito, negativos. */
export interface LineaDeBandeja {
  lineaId: string;
  documentoId: string;
  numeroDeLinea: number;
  tipoDeDocumento: string;
  documento: string;
  fechaEmision: string;
  proveedorNombre: string;
  conceptoId: string;
  conceptoNombre: string;
  descripcion: string | null;
  tipoDeLinea: 'bien' | 'servicio';
  costo: string;
  capitalizado: string;
  pendiente: string;
  claseSugeridaId: string | null;
  claseSugeridaNombre: string | null;
  bajoElUmbral: boolean;
  anteriorALaFechaDeInicio: boolean;
  /** Nota de crédito sin marca que todavía no llega a su fecha de efecto: desde cuándo se puede aplicar a un activo. */
  aplicableAActivoDesde: string | null;
  activoSugeridoId: string | null;
  activoSugeridoCodigo: string | null;
}

export interface Bandeja {
  /** El umbral de la empresa en quetzales, o `null` si no tiene. */
  umbral: string | null;
  /** El inicio de la empresa (`aaaa-mm-dd`), o `null` si no lo tiene. */
  fechaDeInicio: string | null;
  lineas: LineaDeBandeja[];
}

/** Filtros de la bandeja; los vacíos no se mandan. */
export type FiltrosDeBandeja = {
  desde?: string;
  hasta?: string;
  conPropuesta?: boolean;
};

/** Un renglón de la cuadrícula; lo vacío va como `null` (el código lo propone el servidor). */
export interface DetalleDeUnidad {
  codigo: string | null;
  numeroDeSerie: string | null;
  placa: string | null;
  marca: string | null;
  modelo: string | null;
}

/** El activo (o los activos iguales) que nace de una asignación. */
export interface ActivoNuevoDeAsignacion {
  descripcion: string;
  claseId: string;
  tipoDeRegistro: 'activo' | 'bien_de_control';
  origen: OrigenDeActivo;
  activoPadreId: null;
  localidadId: string | null;
  departamentoId: string | null;
  responsable: string | null;
  enBodega: boolean;
  marca: string | null;
  modelo: string | null;
  valorComoGanadoComun: string | null;
  valorDeMatricula: string | null;
  valorCatastral: string | null;
  valoresDelInmuebleCompleto: boolean;
  observaciones: string | null;
  unidades: number;
  cantidadPorActivo: number;
  detalleDeUnidades: DetalleDeUnidad[];
}

/** Una parte de una línea con su destino: exactamente uno de `activoId`, `activoNuevo` o `altaConjuntaId`. */
export interface AsignacionDeLinea {
  lineaId: string;
  /** Con dos decimales; negativo en las líneas de una nota de crédito. */
  monto: string;
  activoId: string | null;
  activoNuevo: ActivoNuevoDeAsignacion | null;
  altaConjuntaId: string | null;
  claseDeCosto: ClaseDeCostoElegible | null;
  noEsEdificacion: boolean;
  /** Solo si el destino es un bien de control. */
  conceptoDeGastoId?: string | null;
}

export interface Capitalizacion {
  activos: { id: string; codigo: string; costo: string }[];
  costos: number;
  altaConjuntaIds: string[];
  /** Lo que conviene revisar; no bloquea. */
  avisos?: string[];
}

export interface Descarte {
  lineaId: string;
  avisos: string[];
}

export type CausaDeDescarte = 'saldos_iniciales' | 'gasto';

/** Una línea apartada de la bandeja, con quién la descartó y por qué. */
export interface LineaDescartada {
  descarteId: string;
  lineaId: string;
  documentoId: string;
  documento: string;
  numeroDeLinea: number;
  tipoDeDocumento: string;
  fechaEmision: string;
  proveedorNombre: string;
  conceptoId: string;
  conceptoNombre: string;
  descripcion: string | null;
  /** Con dos decimales; negativo en una nota de crédito. */
  costo: string;
  motivo: string;
  /** Solo en una compra anterior al inicio de la empresa. */
  causa: CausaDeDescarte | null;
  conceptoDeGastoNombre: string | null;
  descartadaPorNombre: string | null;
  descartadaEn: string;
}

export interface Descartadas {
  lineas: LineaDescartada[];
  total: number;
  pagina: number;
  porPagina: number;
  /** Los proveedores con algo descartado, para el filtro. */
  proveedores: { id: string; nombre: string }[];
}

export type ConsultaDeDescartadas = {
  desde?: string | undefined;
  hasta?: string | undefined;
  proveedorId?: string | undefined;
  pagina: number;
};

export interface ConceptoOfrecido {
  id: string;
  nombre: string;
}

/** Lo que la ventana de descarte (o la de un bien de control) necesita saber de una línea. */
export interface PropuestaDeGasto {
  /** La compra es anterior al inicio de la empresa: hay que decir por qué se descarta. */
  pideCausa: boolean;
  causaPropuesta: CausaDeDescarte | null;
  /** Hay que decir a qué gasto va (salvo con «ya está en los saldos iniciales»). */
  pideConcepto: boolean;
  conceptoPropuestoId: string | null;
  conceptos: ConceptoOfrecido[];
}

/** Lo que se manda al descartar o completar; la causa y el concepto van solo si aplican. */
export interface DatosDeSalida {
  causa?: CausaDeDescarte;
  conceptoDeGastoId?: string;
}

export interface DescartePorCompletar {
  descarteId: string;
  lineaId: string;
  documento: string;
  numeroDeLinea: number;
  fechaEmision: string;
  monto: string;
  motivo: string;
  pideCausa: boolean;
  causaPropuesta: CausaDeDescarte | null;
  conceptoPropuestoId: string | null;
}

export interface CostoPorCompletar {
  costoId: string;
  activoId: string;
  codigoDelActivo: string;
  fecha: string;
  monto: string;
  conceptoPropuestoId: string | null;
}

export interface PorCompletar {
  descartes: DescartePorCompletar[];
  costos: CostoPorCompletar[];
  conceptos: ConceptoOfrecido[];
}

const RUTA = '/activos-fijos/bandeja';

export class ApiBandeja {
  constructor(private readonly http: ClienteHttp) {}

  obtener(filtros: FiltrosDeBandeja = {}) {
    return this.http.obtener<Bandeja>(RUTA, filtros);
  }

  capitalizar(asignaciones: AsignacionDeLinea[]) {
    return this.http.crear<Capitalizacion>(`${RUTA}/capitalizar`, { asignaciones });
  }

  listarDescartadas(consulta: ConsultaDeDescartadas) {
    return this.http.obtener<Descartadas>(`${RUTA}/descartadas`, { ...consulta });
  }

  propuestaDeGasto(lineaId: string) {
    return this.http.obtener<PropuestaDeGasto>(`${RUTA}/${lineaId}/propuesta-de-gasto`);
  }

  descartar(lineaId: string, datos: DatosDeSalida & { motivo: string }) {
    return this.http.crear<Descarte>(`${RUTA}/${lineaId}/descartar`, datos);
  }

  porCompletar() {
    return this.http.obtener<PorCompletar>(`${RUTA}/por-completar`);
  }

  completar(descarteId: string, datos: DatosDeSalida) {
    return this.http.crear<Descarte>(`${RUTA}/descartes/${descarteId}/completar`, datos);
  }

  devolver(lineaId: string) {
    return this.http.crear<Descarte>(`${RUTA}/${lineaId}/devolver`);
  }
}

export const apiBandeja = new ApiBandeja(clienteHttp);
