import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export type ClaseDeDocumento =
  | 'entrada_manual'
  | 'salida_por_consumo'
  | 'recepcion_de_compra'
  | 'devolucion_a_proveedor'
  | 'rebaja_de_costo'
  | 'salida_de_traslado'
  | 'entrada_de_traslado'
  | 'salida_especial'
  | 'ajuste'
  | 'costo_adicional'
  | 'salida_por_venta'
  | 'devolucion_de_venta'
  | 'salida_a_produccion'
  | 'entrada_de_produccion'
  | 'devolucion_de_obra';

/**
 * Las clases que no se anulan desde Inventarios: el documento de un ajuste se anula anulando el ajuste, y los de una
 * venta o una producción solo por la orden del módulo que los creó.
 */
export type ClaseSinAnulacionPropia =
  'ajuste' | 'salida_por_venta' | 'devolucion_de_venta' | 'salida_a_produccion' | 'entrada_de_produccion';

const CLASES_DE_OTRO_ORIGEN: readonly ClaseDeDocumento[] = [
  'ajuste',
  'salida_por_venta',
  'devolucion_de_venta',
  'salida_a_produccion',
  'entrada_de_produccion',
];

export const esDeOtroOrigen = (clase: ClaseDeDocumento): clase is ClaseSinAnulacionPropia =>
  CLASES_DE_OTRO_ORIGEN.includes(clase);

/** Dónde va un traslado: salió y no ha entrado a ninguna bodega, o ya entró al destino. */
export type EstadoDeTraslado = 'en_transito' | 'recibido';

export type CausaDeEntrada = 'produccion_propia' | 'donacion_recibida' | 'aporte' | 'otra';
export type CausaDeSalidaEspecial = 'retiro_del_dueno' | 'donacion' | 'muestra';
export type DestinoDeSalida =
  | 'gasto'
  | 'obra_de_activo_fijo'
  | 'mantenimiento_de_activo_fijo'
  | 'consumo_interno'
  | 'otro_modulo';
export type UsoDeLaObra = 'material_de_obra' | 'mercaderia_para_uso_propio';
export type EstadoDeDocumento = 'vigente' | 'anulado';

/** Un renglón de un documento. Sin el permiso de costos, los costos llegan en `null`. */
export interface RenglonDeDocumento {
  movimientoId: string;
  articuloId: string;
  articuloCodigo: string;
  articuloNombre: string;
  loteId: string | null;
  loteCodigo: string | null;
  cantidad: string;
  unidadBaseNombre: string;
  cantidadEscrita: string | null;
  unidadEscritaSimbolo: string | null;
  costoUnitario: string | null;
  costoTotal: string | null;
}

export interface Documento {
  id: string;
  clase: ClaseDeDocumento;
  numero: number;
  fecha: string;
  bodegaId: string | null;
  bodegaNombre: string | null;
  documentoDeCompraId: string | null;
  documentoRelacionadoId: string | null;
  /** Solo en la salida de un traslado: a dónde va y si ya llegó. */
  bodegaDeDestinoId: string | null;
  bodegaDeDestinoNombre: string | null;
  estadoDeTraslado: EstadoDeTraslado | null;
  causa: CausaDeEntrada | CausaDeSalidaEspecial | null;
  destino: DestinoDeSalida | null;
  conceptoDeGastoId: string | null;
  conceptoDeGastoNombre: string | null;
  /** El activo de una salida a obra o a mantenimiento (INV-AF). */
  activoFijoId: string | null;
  /** Solo en la salida a obra (U-6): qué clase de costo le llegó al activo. */
  usoDeLaObra?: UsoDeLaObra | null;
  localidadId: string | null;
  departamentoId: string | null;
  entregadoA: string | null;
  soporte: string | null;
  observaciones: string | null;
  requiereFactura: boolean;
  /** La factura que la empresa emitió afuera por una salida especial. */
  serieFel: string | null;
  numeroFel: string | null;
  autorizacionFel: string | null;
  /** El ajuste aprobado del que nace (solo clase `ajuste`). */
  ajusteId: string | null;
  /** Solo en las clases que ordena otro módulo (venta): quién y con qué documento. */
  moduloDeOrigen: string | null;
  documentoDeOrigenId: string | null;
  estado: EstadoDeDocumento;
  motivoDeAnulacion: string | null;
  /** Recomendaciones del servidor que no impidieron guardar. */
  avisos: string[];
  costoTotal: string | null;
  renglones: RenglonDeDocumento[];
}

export interface FiltrosDeDocumentos {
  clase?: ClaseDeDocumento;
  bodegaId?: string;
  bodegaDeDestinoId?: string;
  articuloId?: string;
  estado?: EstadoDeDocumento;
  estadoDeTraslado?: EstadoDeTraslado;
  desde?: string;
  hasta?: string;
}

/** Un renglón que se manda: la cantidad va en la unidad escrita (la base si no se indica). */
export interface RenglonSolicitado {
  articuloId: string;
  loteId: string | null;
  cantidad: string;
  unidadId: string | null;
  /** Solo en las entradas. */
  costoTotal: string | null;
}

export interface DatosDeEntrada {
  fecha: string;
  bodegaId: string;
  causa: CausaDeEntrada;
  soporte: string;
  observaciones: string | null;
  renglones: RenglonSolicitado[];
}

export interface DatosDeSalida {
  fecha: string;
  bodegaId: string;
  destino: DestinoDeSalida;
  conceptoDeGastoId: string | null;
  /** Solo con destino obra o mantenimiento de un activo fijo. */
  activoFijoId: string | null;
  /** Solo con destino obra (U-6): material de obra o mercadería para uso propio. */
  usoDeLaObra?: UsoDeLaObra | null;
  localidadId: string | null;
  departamentoId: string | null;
  entregadoA: string | null;
  observaciones: string | null;
  renglones: RenglonSolicitado[];
}

/** La FEL de una salida especial: número y autorización juntos, o ninguno. */
export interface DatosDeFel {
  serieFel: string | null;
  numeroFel: string | null;
  autorizacionFel: string | null;
}

export interface DatosDeSalidaEspecial extends DatosDeFel {
  fecha: string;
  bodegaId: string;
  causa: CausaDeSalidaEspecial;
  soporte: string;
  entregadoA: string | null;
  observaciones: string | null;
  renglones: RenglonSolicitado[];
}

export type BaseDeCostoAdicional = 'valor' | 'cantidad' | 'peso' | 'manual';

/** Un costo adicional: de una línea de factura del libro (`lineaId`) o de un soporte escrito, no de los dos. */
export interface DatosDeCostoAdicional {
  fecha: string;
  lineaId: string | null;
  soporte: string | null;
  monto: string;
  base: BaseDeCostoAdicional;
  observaciones: string | null;
  /** Con la base `manual`, `parte` es lo que le toca a cada entrada; con las demás va en `null`. */
  entradas: { movimientoDeEntradaId: string; parte: string | null }[];
}

const RUTA = '/inventarios';

/** Cada clase de documento se anula por su propia ruta (y su propio permiso); el documento de un ajuste se anula
 * anulando el ajuste. */
const RUTA_DE_ANULACION: Record<Exclude<ClaseDeDocumento, ClaseSinAnulacionPropia>, string> = {
  entrada_manual: 'entradas',
  salida_por_consumo: 'salidas',
  recepcion_de_compra: 'recepciones',
  devolucion_a_proveedor: 'devoluciones-a-proveedor',
  rebaja_de_costo: 'rebajas-de-costo',
  // Un traslado se anula entero, siempre por su salida.
  salida_de_traslado: 'traslados',
  entrada_de_traslado: 'traslados',
  salida_especial: 'salidas-especiales',
  costo_adicional: 'costos-adicionales',
  devolucion_de_obra: 'devoluciones-de-obra',
};

/** La recepción de un traslado se anula por su salida (documento relacionado): el servidor solo acepta esa. */
export function idParaAnular(documento: Pick<Documento, 'id' | 'clase' | 'documentoRelacionadoId'>): string {
  return documento.clase === 'entrada_de_traslado' && documento.documentoRelacionadoId
    ? documento.documentoRelacionadoId
    : documento.id;
}

export class ApiDocumentos {
  constructor(private readonly http: ClienteHttp) {}

  listar(filtros: FiltrosDeDocumentos = {}) {
    return this.http.obtener<Documento[]>(`${RUTA}/documentos`, { ...filtros });
  }

  obtener(id: string) {
    return this.http.obtener<Documento>(`${RUTA}/documentos/${id}`);
  }

  registrarEntrada(datos: DatosDeEntrada) {
    return this.http.crear<Documento>(`${RUTA}/entradas`, datos);
  }

  registrarSalida(datos: DatosDeSalida) {
    return this.http.crear<Documento>(`${RUTA}/salidas`, datos);
  }

  registrarSalidaEspecial(datos: DatosDeSalidaEspecial) {
    return this.http.crear<Documento>(`${RUTA}/salidas-especiales`, datos);
  }

  /** Anota (o corrige) la factura FEL de una salida especial; queda en la auditoría. */
  anotarFel(documentoId: string, datos: DatosDeFel) {
    return this.http.reemplazar<Documento>(`${RUTA}/salidas-especiales/${documentoId}/fel`, datos);
  }

  registrarCostoAdicional(datos: DatosDeCostoAdicional) {
    return this.http.crear<Documento>(`${RUTA}/costos-adicionales`, datos);
  }

  /** Anula el documento y recalcula el costo desde su fecha; el motivo queda en la auditoría. */
  anular(
    documento: Pick<Documento, 'id' | 'documentoRelacionadoId'> & {
      clase: Exclude<ClaseDeDocumento, ClaseSinAnulacionPropia>;
    },
    motivo: string,
  ) {
    const ruta = `${RUTA}/${RUTA_DE_ANULACION[documento.clase]}/${idParaAnular(documento)}/anular`;
    return this.http.crear<Documento>(ruta, { motivo });
  }
}

export const apiDocumentos = new ApiDocumentos(clienteHttp);
