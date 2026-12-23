import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';
import type { OpcionDeCatalogo } from './catalogos.api';

export type ClaseDeContrato = 'arrendamiento' | 'usufructo' | 'comodato' | 'aparceria' | 'otro';
export type LadoDeContrato = 'recibido' | 'otorgado';
export type FormaDeRenta = 'dinero' | 'especie_cantidad' | 'especie_porcentaje';
export type PeriodicidadDeRenta =
  'mensual' | 'bimestral' | 'trimestral' | 'semestral' | 'anual' | 'por_cosecha' | 'unica';
export type QuienPagaElIusi = 'arrendador' | 'arrendatario';
export type TipoDeDocumentoDeContrato =
  'escritura_publica' | 'documento_privado' | 'documento_privado_legalizado' | 'verbal';
export type EstadoDeContrato = 'vigente' | 'terminado' | 'anulado';

/** Una parcela que cubre el contrato; `superficieM2` es nulo si cubre toda la parcela. */
export interface ParcelaDeContrato {
  parcelaId: string;
  codigo: string;
  nombre: string;
  superficieM2: string | null;
}

/** La renta pactada; todo es nulo en un comodato o un usufructo gratuito. El dinero viaja como texto. */
export interface RentaDeContrato {
  formaDeRenta: FormaDeRenta | null;
  periodicidad: PeriodicidadDeRenta | null;
  montoPorPeriodo: string | null;
  moneda: string | null;
  montoIncluyeIva: boolean | null;
  cantidadPorPeriodo: string | null;
  unidadDeEspecie: string | null;
  porcentajeDeCosecha: string | null;
  producto: string | null;
  /** El artículo y la unidad de Inventarios de la renta en especie; se conservan aunque no se muestren. */
  articuloId: string | null;
  unidadDeEspecieId: string | null;
  diaDeVencimiento: number | null;
  mesesDeRentaAnticipada: number;
}

/** Lo que el usuario escribe de un contrato (sin las parcelas, que van aparte). */
export interface DatosDeContrato extends RentaDeContrato {
  localidadId: string;
  clase: ClaseDeContrato;
  lado: LadoDeContrato;
  contraparteId: string;
  fechaDeInicio: string;
  fechaDeFin: string | null;
  prorrogaAutomatica: boolean;
  iusiACargoDe: QuienPagaElIusi;
  tipoDeDocumento: TipoDeDocumentoDeContrato | null;
  documento: string | null;
  inscrito: boolean;
  fechaDeInscripcion: string | null;
  datosDeInscripcion: string | null;
  observaciones: string | null;
}

/** Una parcela como se manda: su id y, si el contrato cubre solo una parte, sus m². */
export interface ParcelaEnviada {
  parcelaId: string;
  superficieM2: string | null;
}

export interface CambioDeContrato extends DatosDeContrato {
  parcelas: ParcelaEnviada[];
  /** Quien edita dice que la unidad escrita de otro modo es la misma de la renta ya anotada. */
  confirmarMismaUnidad?: boolean;
}

export interface SolicitudDeContrato extends CambioDeContrato {
  /** Con un contrato otorgado, abre el uso «cedida a terceros» de sus parcelas desde su inicio. */
  abrirUsoCedido: boolean;
}

/** Contrato tal como lo manda el servidor. */
export interface Contrato extends RentaDeContrato {
  id: string;
  numero: number;
  anioDeNumero: number;
  localidadId: string;
  localidadNombre: string;
  clase: ClaseDeContrato;
  lado: LadoDeContrato;
  contraparteId: string;
  contraparte: string;
  articuloNombre: string | null;
  unidadDeEspecieNombre: string | null;
  fechaDeInicio: string;
  fechaDeFin: string | null;
  prorrogaAutomatica: boolean;
  iusiACargoDe: QuienPagaElIusi;
  tipoDeDocumento: TipoDeDocumentoDeContrato | null;
  documento: string | null;
  inscrito: boolean;
  fechaDeInscripcion: string | null;
  datosDeInscripcion: string | null;
  estado: EstadoDeContrato;
  fechaDeTerminacion: string | null;
  motivoDeTerminacion: string | null;
  anuladoEn: string | null;
  motivoDeAnulacion: string | null;
  observaciones: string | null;
  /** El documento del contrato (PDF o foto); se sube con su propia acción, no con el formulario. */
  archivoId: string | null;
  parcelas: ParcelaDeContrato[];
  /** Lo calcula el servidor con la regla de inscripción; nunca bloquea. */
  debeInscribirse: boolean;
}

/** Una división que el contrato cubre por incluir completo a su terreno. */
export interface DivisionCubierta {
  parcelaId: string;
  madreId: string;
  codigo: string;
  nombre: string;
  /** El contrato que hoy manda en ella en vez de este; nulo si manda este. */
  mandaOtro: { contratoId: string; numero: number; hasta: string | null } | null;
}

/** La ficha: el contrato con los avisos que no bloquean y las notas fijas que redacta el servidor. */
export interface FichaDeContrato extends Contrato {
  avisos: string[];
  divisiones: DivisionCubierta[];
  notas: string[];
}

/** Un contrato de un terreno de arriba que cubre a la división de la ficha. */
export interface ContratoQueCubre {
  contrato: Contrato;
  terrenoNombre: string;
  situacion: 'rige' | 'por_empezar' | 'vencido';
  /** El contrato que hoy manda en la división en vez de este; nulo si manda este. */
  mandaOtro: DivisionCubierta['mandaOtro'];
}

export interface TerminacionDeContrato {
  fecha: string;
  motivo: string;
}

/** Los filtros de la lista; solo viaja lo que tiene valor. */
export interface FiltrosDeContratos {
  localidadId?: string | null;
  lado?: LadoDeContrato | null;
  clase?: ClaseDeContrato | null;
  estado?: EstadoDeContrato | null;
  parcelaId?: string | null;
  venceAntesDe?: string | null;
  texto?: string;
}

/** Lo que se elige al registrar un contrato: localidad y contraparte (un tercero de la cuenta). */
export interface CatalogosDeContratos {
  localidades: OpcionDeCatalogo[];
  contrapartes: OpcionDeCatalogo[];
  /** Las parcelas activas de todas las localidades que el operador ve, para marcarlas sin pedir ver parcelas. */
  parcelas: ParcelaDeCatalogo[];
  /** Lo activo de Inventarios; vacíos sin el módulo o si la empresa no pide el producto en los contratos. */
  articulos: ArticuloDeCatalogo[];
  unidades: UnidadDeCatalogo[];
}

export interface ArticuloDeCatalogo {
  id: string;
  codigo: string;
  nombre: string;
  /** La unidad en que Inventarios cuenta el artículo. */
  unidadBaseId: string;
}

export interface UnidadDeCatalogo {
  id: string;
  nombre: string;
  simbolo: string;
}

/** Una parcela activa que se puede marcar en un contrato. */
export interface ParcelaDeCatalogo {
  id: string;
  localidadId: string;
  /** El terreno del que es división; nulo si no lo es. */
  parcelaMadreId: string | null;
  codigo: string;
  nombre: string;
}

const RUTA = '/parcelas/contratos';

/** Los filtros como consulta de la URL: solo lo que tiene valor. */
export function consultaDeContratos(filtros: FiltrosDeContratos): Record<string, string> {
  const consulta: Record<string, string> = {};
  const { texto, ...resto } = filtros;
  for (const [clave, valor] of Object.entries(resto)) if (valor) consulta[clave] = valor;
  if (texto?.trim()) consulta.texto = texto.trim();
  return consulta;
}

export class ApiContratos {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar e importar en Excel. */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  listar(filtros: FiltrosDeContratos = {}) {
    return this.http.obtener<Contrato[]>(RUTA, consultaDeContratos(filtros));
  }

  obtener(id: string) {
    return this.http.obtener<FichaDeContrato>(`${RUTA}/${id}`);
  }

  /** Los contratos de los terrenos de arriba que cubren la división. */
  queCubren(parcelaId: string) {
    return this.http.obtener<ContratoQueCubre[]>(`${RUTA}/que-cubren/${parcelaId}`);
  }

  catalogos() {
    return this.http.obtener<CatalogosDeContratos>(`${RUTA}/catalogos`);
  }

  registrar(datos: SolicitudDeContrato) {
    return this.http.crear<FichaDeContrato>(RUTA, datos);
  }

  actualizar(id: string, datos: CambioDeContrato) {
    return this.http.reemplazar<FichaDeContrato>(`${RUTA}/${id}`, datos);
  }

  terminar(id: string, datos: TerminacionDeContrato) {
    return this.http.crear<FichaDeContrato>(`${RUTA}/${id}/terminar`, datos);
  }

  anular(id: string, motivo: string) {
    return this.http.crear<FichaDeContrato>(`${RUTA}/${id}/anular`, { motivo });
  }

  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }

  /** Sube el documento del contrato, o reemplaza el que tenía. */
  subirDocumento(id: string, archivo: File) {
    return this.http.subir<FichaDeContrato>(`${RUTA}/${id}/documento`, archivo);
  }

  /** Desde donde se abre el documento en otra pestaña (la sesión viaja en la cookie). */
  direccionDelDocumento(id: string): string {
    return `/api${RUTA}/${id}/documento`;
  }
}

export const apiContratos = new ApiContratos(clienteHttp);
