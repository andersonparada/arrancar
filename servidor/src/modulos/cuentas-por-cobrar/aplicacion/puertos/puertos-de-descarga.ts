import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { ArticuloDelMostradorDto } from '../dto/existencias-del-mostrador.dto.js';

/** Un renglón que sale de la bodega: la cantidad en la unidad base del artículo. */
export interface RenglonPorDescargar {
  articuloId: string;
  loteId: string | null;
  cantidad: string;
  /** La línea de la venta: el movimiento la recuerda. */
  lineaDeOrigenId: string | null;
}

export interface PedidoDeSalida {
  /** La venta o, en la descarga posterior, la línea. */
  origenId: string;
  bodegaId: string;
  fecha: string;
  renglones: RenglonPorDescargar[];
}

/** La salida quedó, con el costo de cada renglón en el orden pedido; o no alcanzó la existencia y no quedó nada. */
export type ResultadoDeSalida =
  | { tipo: 'hecha'; documentoId: string; costoCentavos: number; costosPorRenglon: number[] }
  | { tipo: 'sin_existencia'; articuloId: string | null };

export interface AnulacionDeSalida {
  origenId: string;
  motivo: string;
}

export interface DevolucionDeSalida {
  origenId: string;
  fecha: string;
  motivo: string;
  renglones: { movimientoDeSalidaId: string; cantidad: string }[];
}

/** Las órdenes a Inventarios, dentro de la transacción de la venta. Nunca se escriben sus tablas. */
export interface OrdenesDeInventarios {
  /** Si no alcanza la existencia no queda nada de la orden y la transacción sigue sana. */
  registrarSalida(operador: Operador, pedido: PedidoDeSalida): Promise<ResultadoDeSalida>;
  /** @returns `false` si el mes de la salida ya está cerrado: hay que devolver con fecha de hoy. */
  anularSalida(operador: Operador, anulacion: AnulacionDeSalida): Promise<boolean>;
  /** El kardex de lo que volvió con una devolución de venta se deshace. @throws RequiereInventarios o MesCerrado */
  anularDevolucion(operador: Operador, anulacion: AnulacionDeSalida): Promise<void>;
  devolverSalida(
    operador: Operador,
    devolucion: DevolucionDeSalida,
  ): Promise<{ documentoId: string; costoCentavos: number }>;
  /**
   * Exige que el mes de la fecha siga abierto y no deja que se cierre hasta que termine la transacción.
   * @throws MesCerrado
   */
  exigirMesAbierto(operador: Operador, fecha: string): Promise<void>;
}

/** Los módulos de los que depende vender mercadería. */
export interface ModulosDeLaVenta {
  /**
   * Toma el candado compartido de los módulos de la cuenta hasta el fin de la transacción y vuelve a comprobar que
   * Ventas y cobros e Inventarios sigan activos: no se desactivan a mitad de una venta.
   * @throws RequiereInventarios o ModuloNoDisponible
   */
  exigirActivos(operador: Operador): Promise<void>;
}

/** Una salida guardada tal como se necesita para devolverla. */
export interface SalidaGuardadaDeVenta {
  /** La de la salida: decide si al anular la venta se quita o entra como devolución. */
  fecha: string;
  renglones: { movimientoDeSalidaId: string; cantidad: string }[];
}

/** Un lote tal como se necesita para saber si se puede vender. */
export interface LoteDeVenta {
  id: string;
  codigo: string;
  fechaDeVencimiento: string | null;
}

/** Lo que Ventas lee de Inventarios (tablas de `usaTablasDe`), con la seguridad por bodega de quien opera. */
export interface LecturasDeInventarios {
  veLaBodega(bodegaId: string): Promise<boolean>;
  /** Nula si no existe o no se ve. */
  bodega(bodegaId: string): Promise<{ id: string; nombre: string } | null>;
  /** Lo que hay en la bodega de cada artículo de los productos activos que se venden. */
  existenciasParaVender(bodegaId: string): Promise<ArticuloDelMostradorDto[]>;
  /** Lo que hay en la bodega de esos artículos, con sus lotes. */
  existenciasDe(bodegaId: string, articuloIds: readonly string[]): Promise<ArticuloDelMostradorDto[]>;
  lotes(ids: readonly string[]): Promise<LoteDeVenta[]>;
  /** `inventarios.vencimientos.dias_de_aviso` de la empresa. */
  diasDeAvisoDeVencimiento(operador: Operador): Promise<number>;
  /** Nulo si el documento no existe o su bodega no se ve. */
  salida(documentoId: string): Promise<SalidaGuardadaDeVenta | null>;
}
