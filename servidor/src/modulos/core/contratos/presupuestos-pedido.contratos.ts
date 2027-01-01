/**
 * Lo pedido y lo recibido sin factura, para Presupuestos y «Dinero por mes» (ORD-C6, §9 y §10 del diseño). Cada unidad
 * cuenta una vez: como pedido, como recibido sin factura o como facturado. Los montos van en quetzales y en centavos.
 */
import './mediador.contratos.js';

/** La sección del presupuesto a la que va lo pedido. */
export type MedidaDelPedido = 'gasto' | 'compra' | 'inversion';

/** Lo de una línea de orden que todavía no es ni factura ni entrega sin factura. */
export interface LineaPedidaPendiente {
  lineaId: string;
  proveedorId: string;
  proveedor: string;
  medida: MedidaDelPedido;
  conceptoId: string;
  /** La esperada o, sin ella, la de la orden (`AAAA-MM-DD`). */
  fecha: string;
  /** Cuándo se envió la orden (ISO en UTC, como el registro de los documentos). */
  enviadaEn: string;
  /** Sin el IVA que da crédito, y con él. */
  sinIvaCentavos: number;
  conIvaCentavos: number;
  /**
   * De lo que esta línea tiene en bodega «por facturar», la parte que ya cobra una factura ligada a la orden (llegó
   * después de ligarla y falta ligarla en bodega): entre 0 y 1.
   */
  yaFacturadoDeLaEntrega: number;
}

export interface PedidoDeCompras {
  /** El concepto de cada línea enviada, tenga o no saldo: lo recibido sin factura cuenta en el de su orden. */
  conceptoDeLinea: Record<string, string>;
  /** Con algo por llegar, o con una entrega que su factura ya cobra. */
  lineas: LineaPedidaPendiente[];
  /** Cosas pedidas sin precio ni estimado: no se pueden sumar. */
  sinPrecio: number;
  /** Hay facturas sin ligar de un proveedor con algo pendiente de lo mismo: podrían contarse dos veces. */
  posibleRepetido: boolean;
}

/** Mercadería que entró a la bodega y que ninguna factura ligada cobra todavía. */
export interface EntregaSinFactura {
  movimientoId: string;
  /** La línea de la orden de la que llegó, si la hay. */
  lineaDeOrigenId: string | null;
  fecha: string;
  registradoEn: string;
  proveedorId: string;
  proveedor: string;
  /** El del artículo; sin él, nulo. */
  conceptoId: string | null;
  concepto: string | null;
  /** Lo que cuenta como compra: sin lo devuelto, lo ligado ni lo que se dio de baja por no haberse comprado. */
  compraCentavos: number;
  /** Lo que todavía se va a pagar, sin el IVA acreditable, y ese IVA. */
  porPagarCentavos: number;
  ivaCentavos: number;
}

/** Una entrega ligada a su factura: dice cuánto de lo facturado ya se había contado al recibir. */
export interface LigaDeEntrega {
  conceptoId: string;
  concepto: string;
  fechaDeEntrada: string;
  fechaDeDocumento: string;
  fechaDeLiga: string;
  recibidoCentavos: number;
  facturadoCentavos: number;
}

export interface RecibidoSinFactura {
  entregas: EntregaSinFactura[];
  ligas: LigaDeEntrega[];
  /** Entregas anotadas sin precio: no entran a la bodega y no se pueden sumar. */
  sinPrecio: number;
  posibleRepetido: boolean;
}

/** Una cosa de una orden que se quiere comparar contra lo que queda del presupuesto. */
export interface LineaPorComprobar {
  medida: MedidaDelPedido;
  conceptoId: string;
  /** `AAAA-MM-DD`: cuándo se espera. */
  fecha: string;
  sinIvaCentavos: number;
}

export interface ConsultaDeDisponible {
  lineas: LineaPorComprobar[];
  /** Si la orden ya está enviada: lo suyo ya va restado como pedido. */
  yaContadas: boolean;
  /** Los de quien pregunta: sin ver presupuestos no se entregan montos. */
  permisos: ReadonlySet<string>;
}

/** Un rubro que se pasa; el monto es nulo para quien no ve presupuestos. */
export interface RubroExcedido {
  rubro: string;
  porCentavos: number | null;
}

declare module './mediador.contratos.js' {
  interface PreguntasEntreModulos {
    'compras.pedido_por_rubro': { datos: Record<string, never>; respuesta: PedidoDeCompras };
    'inventarios.recibido_sin_factura': { datos: Record<string, never>; respuesta: RecibidoSinFactura };
    /** El plazo de pago de cada proveedor, en días; nulo si no se le ha puesto. */
    'presupuestos.plazos_de_proveedores': {
      datos: { proveedorIds: string[] };
      respuesta: { dias: Record<string, number | null> };
    };
    /** Solo avisa: nada se impide ni se autoriza. */
    'presupuestos.disponible': { datos: ConsultaDeDisponible; respuesta: { excedidos: RubroExcedido[] } };
  }
}
