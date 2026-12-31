import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type {
  DatosParaEstimarUnaCompra,
  PedidoDeDatosParaEstimar,
} from '../../../core/contratos/libro-de-compras-estimacion.contratos.js';
import type { SaldoDeEntrada } from '../../dominio/devolucion-por-facturar.js';
import type { OrigenDelCosto, TratamientoDeIva } from '../../dominio/estimacion-de-costo.js';
import type {
  EntradaPorFacturarDto,
  FiltrosDeEntradasPorFacturar,
  OpcionesParaAnotar,
} from '../dto/entrada-por-facturar.dto.js';

/** Con qué se estimó el costo de un movimiento; no se recalcula después. */
export interface EstimacionDeRenglon {
  origenDelCosto: OrigenDelCosto;
  /** Lo que decía el vale, en centavos; nulo si el costo se propuso del kardex. */
  montoEscrito: bigint | null;
  precioConIva: boolean;
  tratamientoDeIva: TratamientoDeIva;
  regimenDelProveedor: string | null;
  regimenDeLaEmpresa: string | null;
  ivaEstimado: bigint;
}

export type EstimacionGuardada = EstimacionDeRenglon & { movimientoId: string };

/** Una línea anotada de una entrada a la que le falta el precio. */
export interface RenglonSinPrecio {
  orden: number;
  articuloId: string;
  loteId: string | null;
  cantidad: bigint;
  cantidadEscrita: bigint;
  unidadEscritaId: string;
  montoEscrito: bigint | null;
  precioConIva: boolean;
  combustibleId: string | null;
  galones: string | null;
  /** Lo que no paga IVA, y la línea de otro módulo que lo pidió: se conservan al completar el precio. */
  exento: boolean;
  lineaDeOrigenId: string | null;
}

export interface FotoDelVale {
  archivoId: string;
  subidaPor: string | null;
}

export interface RepositorioDeEntradasPorFacturar {
  /** Toma el candado de la clave y devuelve el documento que ya la usó, si lo hay. */
  reservarClave(clave: string): Promise<{ documentoId: string; hashDelContenido: string } | null>;
  existeVale(proveedorId: string, numero: string): Promise<boolean>;
  /** Toma la fila del documento: anular, devolver y completar el precio de una entrada no se cruzan. */
  bloquear(documentoId: string): Promise<void>;
  saldos(documentoId: string): Promise<SaldoDeEntrada[]>;
  tieneDevoluciones(documentoId: string): Promise<boolean>;
  agregarEstimaciones(estimaciones: readonly EstimacionGuardada[]): Promise<void>;
  renglonesSinPrecio(documentoId: string): Promise<RenglonSinPrecio[]>;
  agregarRenglonesSinPrecio(documentoId: string, renglones: readonly RenglonSinPrecio[]): Promise<void>;
  fotoDe(documentoId: string): Promise<FotoDelVale | null>;
  /** Pone la foto vigente; la anterior se conserva con el motivo. */
  ponerFoto(
    documentoId: string,
    foto: { archivoId: string; reemplazada: { archivoId: string; motivo: string } | null },
  ): Promise<void>;
  /** Si otra foto de vale de la empresa tiene el mismo contenido recibido. */
  fotoRepetida(archivoId: string): Promise<boolean>;
}

export interface ProveedoresDeInventarios {
  /** Nulo si no es de la cuenta. */
  buscar(proveedorId: string): Promise<{ nombre: string; activo: boolean; esPersonaIndividual: boolean } | null>;
}

/** El costo neto por unidad base que se propone para un artículo, en millonésimas. */
export interface PrecioAnterior {
  costoUnitario: bigint;
  origen: Extract<OrigenDelCosto, 'ultima_compra' | 'promedio'>;
}

export interface PreciosAnteriores {
  /** Por artículo: la última compra a ese proveedor, la última compra o el promedio. */
  de(articuloIds: readonly string[], proveedorId: string): Promise<Map<string, PrecioAnterior>>;
}

export interface DatosParaEstimarCompras {
  consultar(operador: Operador, pedido: PedidoDeDatosParaEstimar): Promise<DatosParaEstimarUnaCompra>;
}

export interface ConsultasDeEntradasPorFacturar {
  listar(filtros: FiltrosDeEntradasPorFacturar): Promise<EntradaPorFacturarDto[]>;
  /** @throws RecursoNoEncontrado si no existe o el usuario no ve su bodega. */
  obtener(documentoId: string): Promise<EntradaPorFacturarDto>;
  opciones(): Promise<OpcionesParaAnotar>;
  /** Los id de los proveedores con alguna entrada pendiente en las bodegas que ve el usuario. */
  proveedoresConPendiente(): Promise<string[]>;
}
