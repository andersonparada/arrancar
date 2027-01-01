import type { Consumo } from '../../dominio/consumos.js';
import type { EstadoDeOrden } from '../../dominio/orden.js';
import type { ClaseDeProducto, OrigenDelPrecio } from '../../dominio/productos.js';
import type { Rinde } from '../../dominio/receta.js';

export interface Orden {
  id: string;
  anio: number;
  numero: number;
  claveDeCaptura: string;
  /** Resumen de lo que se envió: la misma clave con otro contenido se rechaza. */
  huellaDeCaptura: string;
  versionId: string;
  rinde: Rinde;
  fecha: string;
  bodegaDeInsumosId: string;
  bodegaDeProductoId: string;
  cantidadPreparada: string;
  /** Nulo con varios productos: lo de cada uno va en `ProductoDeOrden`. */
  cantidadProducida: string | null;
  cantidadDanada: string;
  manoDeObra: string;
  gastosIndirectos: string;
  costoDeInsumos: string;
  costoTotal: string;
  costoEsperado: string;
  loteId: string | null;
  venceEl: string | null;
  documentoDeSalidaId: string | null;
  documentoDeEntradaId: string | null;
  diferenciaConfirmada: boolean;
  notaDeDiferencia: string | null;
  estado: EstadoDeOrden;
}

export interface ConsumoGuardado extends Consumo {
  costo: string;
  movimientoId: string | null;
}

/** Algo que salió del lote y entró a bodega. */
export interface ProductoDeOrden {
  articuloId: string;
  unidadId: string;
  clase: ClaseDeProducto;
  /** En `unidadId`. */
  cantidadBuena: string;
  cantidadDanada: string;
  costo: string;
  /** Por unidad base y sin IVA; nulo, como su origen y el peso, con un solo producto. */
  precioUsado: string | null;
  origenDelPrecio: OrigenDelPrecio | null;
  valorDeReparto: string | null;
  loteId: string | null;
  venceEl: string | null;
  /** La entrada del kardex. */
  movimientoId: string;
}

export interface OrdenPorAgregar {
  orden: Orden;
  productos: ProductoDeOrden[];
  consumos: ConsumoGuardado[];
  ajusteIds: string[];
}

export interface RepositorioDeOrdenes {
  /** Candado por empresa y clave hasta el fin de la transacción: el doble toque espera su turno. */
  bloquearClave(empresaId: string, clave: string): Promise<void>;
  porClave(clave: string): Promise<{ id: string; huellaDeCaptura: string } | null>;
  /** @throws ClaveDeCapturaRepetida si la clave la usó un lote que el usuario no ve. */
  agregar(datos: OrdenPorAgregar, empresaId: string): Promise<void>;
  /** La orden con su fila bloqueada, con lo que se consumió y sus pérdidas. */
  bloquear(id: string): Promise<OrdenPorAgregar | null>;
  anular(id: string, datos: { usuarioId: string; motivo: string; fecha: string }): Promise<void>;
}
