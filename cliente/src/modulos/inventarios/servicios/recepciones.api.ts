import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { Documento } from './documentos.api';
import type { SobreDeLaNota } from './notas.api';
import type { CausaDeResto } from './restos.api';

/** Una línea del Libro de compras con lo recibido y lo que falta. Los montos viajan como texto. */
export interface LineaPorRecibir {
  lineaId: string;
  documentoId: string;
  numeroDeLinea: number;
  /** `factura`, `nota_de_credito`…; las notas se aplican con una devolución o una rebaja. */
  tipoDeDocumento: string;
  /** La factura que corrige una nota. */
  documentoAfectadoId: string | null;
  documento: string;
  fechaEmision: string;
  proveedorId: string;
  proveedorNombre: string;
  conceptoId: string;
  conceptoNombre: string;
  descripcion: string | null;
  costo: string;
  recibido: string;
  /** El resto que nunca llegó y ya se descartó. */
  descartado: string;
  pendiente: string;
  articuloSugeridoId: string | null;
  articuloSugeridoCodigo: string | null;
  articuloSugeridoNombre: string | null;
  /** La línea está marcada como inventario en el libro; una nota de crédito puede no estarlo. */
  esInventario: boolean;
  /** El documento es anterior a la fecha de inicio: si ya estaba en el saldo inicial, se descarta. */
  anteriorALaFechaDeInicio: boolean;
  /** Si al descartarla se pide la causa, se ofrece la casilla o nada; lo decide el servidor. */
  preguntaDeCausa: PreguntaDeCausa;
  /** De la factura de una nota; nulos si la línea no es de una nota. Sin entradas no se devuelve ni se rebaja. */
  facturaConEntradas: boolean | null;
  facturaConRepartos: boolean | null;
  facturaPorRecibir: boolean | null;
  /** La factura de la nota quedó en el saldo inicial (o es del sistema anterior). */
  facturaEnSaldos: boolean | null;
}

export type CausaDeDescarte = 'saldos_iniciales' | 'gasto';

export type PreguntaDeCausa = 'no_se_ofrece' | 'obligatoria' | 'opcional' | 'opcional_fuera_de_plazo';

export interface DatosDeDescarte {
  motivo: string;
  causa?: CausaDeDescarte;
}

/** Una línea apartada de la bandeja, con quién la descartó y por qué. */
export interface LineaDescartada {
  lineaId: string;
  documentoId: string;
  numeroDeLinea: number;
  tipoDeDocumento: string;
  documento: string;
  fechaEmision: string;
  proveedorNombre: string;
  conceptoNombre: string;
  descripcion: string | null;
  costo: string;
  motivo: string;
  causa: CausaDeDescarte | CausaDeResto | null;
  /** Nulo si se descartó la línea entera; si no, el resto que se descartó de ella, con su monto. */
  restoId: string | null;
  monto: string | null;
  /** La nota de crédito que cubre el resto. */
  notaCompensada: string | null;
  /** Quitó la marca de una compra anterior al inicio y no dice la causa. */
  sinCausa: boolean;
  descartadaEn: string;
  descartadaPorNombre: string | null;
}

export interface Descartadas {
  lineas: LineaDescartada[];
  total: number;
  pagina: number;
  limite: number;
  proveedores: { id: string; nombre: string }[];
}

export interface ConsultaDeDescartadas {
  desde?: string;
  hasta?: string;
  proveedorId?: string;
  pagina: number;
  limite: number;
}

export interface FiltrosDePorRecibir {
  desde?: string;
  hasta?: string;
  proveedorId?: string;
  conceptoId?: string;
  /** Suma las notas del sistema anterior que no están marcadas como inventario. */
  notasSinMarca?: boolean;
}

export interface LoteNuevo {
  codigo: string;
  fechaDeVencimiento: string | null;
  fechaDeFabricacion: string | null;
}

export interface RenglonDeRecepcion {
  lineaId: string;
  articuloId: string;
  loteId: string | null;
  loteNuevo: LoteNuevo | null;
  cantidad: string;
  unidadId: string | null;
  /** La parte del costo de la línea que se recibe. */
  monto: string;
}

export interface DatosDeRecepcion {
  fecha: string;
  bodegaId: string;
  observaciones: string | null;
  renglones: RenglonDeRecepcion[];
  /** Por qué es otra entrega, cuando hay mercadería del proveedor anotada sin factura. */
  motivoDeOtraEntrega?: string;
}

export interface DatosDeDevolucion {
  fecha: string;
  /** La línea de la nota de crédito que respalda la devolución. */
  lineaId: string;
  observaciones: string | null;
  renglones: { movimientoDeEntradaId: string; cantidad: string; unidadId: string | null }[];
  /** Solo al devolver mercadería del saldo inicial: cuánto de la nota le corresponde. */
  montoDeLaNota?: string;
}

export interface DatosDeRebaja {
  fecha: string;
  lineaId: string;
  monto: string;
  base: 'valor' | 'cantidad';
  observaciones: string | null;
  sobre: SobreDeLaNota;
}

const RUTA = '/inventarios';

export class ApiRecepciones {
  constructor(private readonly http: ClienteHttp) {}

  listar(filtros: FiltrosDePorRecibir = {}) {
    return this.http.obtener<{ lineas: LineaPorRecibir[] }>(`${RUTA}/por-recibir`, { ...filtros });
  }

  /** Crea un documento de recepción por bodega y documento del libro. */
  recibir(datos: DatosDeRecepcion) {
    return this.http.crear<{ documentos: Documento[] }>(`${RUTA}/recepciones`, datos);
  }

  devolver(datos: DatosDeDevolucion) {
    return this.http.crear<Documento>(`${RUTA}/devoluciones-a-proveedor`, datos);
  }

  rebajar(datos: DatosDeRebaja) {
    return this.http.crear<Documento>(`${RUTA}/rebajas-de-costo`, datos);
  }

  listarDescartadas(consulta: ConsultaDeDescartadas) {
    return this.http.obtener<Descartadas>(`${RUTA}/por-recibir/descartadas`, { ...consulta });
  }

  /** La línea deja de ser inventario en el Libro de compras; el motivo queda en la auditoría. */
  descartar(lineaId: string, datos: DatosDeDescarte) {
    return this.http.crear<{ lineaId: string; causa: CausaDeDescarte | null; avisos: string[] }>(
      `${RUTA}/por-recibir/${lineaId}/descartar`,
      datos,
    );
  }

  /** Deshace un descarte: la línea vuelve a la bandeja (y a ser inventario, si lo era). */
  devolverALaBandeja(lineaId: string) {
    return this.http.crear<{ lineaId: string; avisos: string[] }>(`${RUTA}/por-recibir/${lineaId}/devolver`);
  }

  /**
   * Las recepciones vigentes de una factura (con sus renglones), para elegir qué devolver. El servidor filtra por la
   * factura y basta el permiso de recibir.
   */
  recepcionesDeLaFactura(facturaId: string) {
    return this.http.obtener<Documento[]>(`${RUTA}/recepciones`, { documentoDeCompraId: facturaId });
  }
}

export const apiRecepciones = new ApiRecepciones(clienteHttp);
