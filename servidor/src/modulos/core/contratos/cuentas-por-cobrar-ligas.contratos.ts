/**
 * Órdenes con las que el Libro de ventas liga una factura con las ventas ya anotadas sin factura (VCJ-9, D1). Las atiende
 * Cuentas por cobrar dentro de la transacción del registro; los permisos los cuida la ruta del libro. Dinero en centavos.
 */
import type {
  FacturaDelDiaPreparada,
  LoDelDia,
  PeticionDeFacturaDelDia,
} from './cuentas-por-cobrar-factura-del-dia.contratos.js';

export const MOTIVOS_PARA_NO_LIGAR = [
  'con_devolucion',
  'con_castigo',
  'antes_de_la_inscripcion',
  'entrega_posterior',
  'ya_ligada',
  'no_disponible',
  /** De una caja que el usuario no ve: no se dice por qué. */
  'otra_caja',
] as const;
export type MotivoParaNoLigar = (typeof MOTIVOS_PARA_NO_LIGAR)[number];

/** Lo mínimo de una venta que puede ser la de la factura: de una caja ajena no se dice más. */
export interface VentaPorLigar {
  ventaId: string;
  numero: string;
  /** El día de la entrega, `AAAA-MM-DD`. */
  fecha: string;
  /** El neto de lo devuelto. */
  totalCentavos: number;
  /** Nula en la de una caja que el usuario no ve. */
  condicion: 'contado' | 'fiada' | null;
  /** Por qué no se puede ligar; nulo si se puede. */
  motivo: MotivoParaNoLigar | null;
  /** Solo en la lista para elegirlas, que lleva las que se ven: sin ellos no se sabe cuáles se pueden juntar. */
  sinCliente?: boolean;
  cajaId?: string;
}

export interface BusquedaDeVentasPorLigar {
  clienteId: string | null;
  /** Nulo: las de cualquier total (para elegirlas una a una). */
  totalCentavos: number | null;
  /** La fecha de la factura. */
  fecha: string;
  /** Factura de pequeño contribuyente a consumidor final: el día cuyas ventas pueden ir juntas; nulo si no aplica. */
  diaDeLasVentas: string | null;
  /** El establecimiento de la factura, si lo dice. */
  localidadId?: string | null;
  /** Trae además las ventas del día, para elegirlas. */
  conLista?: boolean;
}

export interface VentasPorLigar {
  ventas: VentaPorLigar[];
  /** Cuántas no van en `ventas` porque son de cajas que el usuario no ve. */
  enOtraCaja: number;
  /** Cuántas de las halladas son del cliente pedido y se pueden ligar, aunque no quepan en `ventas`. */
  delCliente: number;
  /** Cuántas más, de las que el usuario ve, no caben en la lista para elegir. */
  mas?: number;
  /** Lo vendido sin factura ese día que puede ir en la factura del día. */
  delDia: LoDelDia | null;
}

export interface LineaVendidaPorLigar {
  tipo: string;
  claseFiscal: string;
  conceptoDeIngresoId: string | null;
  totalCentavos: number;
  esComponenteDeCombo: boolean;
}

/** Lo que de una venta ligada necesitan el libro (mes e IVA) y Contabilidad (si tuvo partida propia). */
export interface VentaLigada {
  ventaId: string;
  numero: string;
  /** El día de la entrega. */
  fecha: string;
  totalCentavos: number;
  inscrita: boolean;
  regimenIva: string | null;
  condicion: 'contado' | 'credito' | 'mixto';
  lineas: LineaVendidaPorLigar[];
  pagos: { destinoDelDinero: string; cobroId: string | null; medioId: string; montoCentavos: number }[];
  /** De una caja que el usuario no ve: sus montos no se repiten en los avisos. */
  oculta?: boolean;
}

export interface PeticionDeLiga {
  ventaIds: string[];
  clienteId: string | null;
  /** La fecha de la factura. */
  fecha: string;
  /** Con dato, es la factura del día. */
  delDia?: PeticionDeFacturaDelDia | null;
  /** Los datos de la factura: si una venta ya la lleva, se dice que ya quedó registrada. */
  factura?: { serie: string; numero: string; autorizacion: string };
}

export interface LigaPreparada {
  ventas: VentaLigada[];
  /** Los cargos que la factura sustituye; vacío si las ventas son de contado. */
  cargoIds: string[];
  /** Una venta con servicios sin cobrar completo: el IVA de ellos no puede ir a un mes anterior. */
  serviciosSinCobrar: boolean;
  /** Con dato, es la factura del día: no sustituye cargos ni lleva partida. */
  delDia?: FacturaDelDiaPreparada | null;
  /** La mayor fecha de anulación de las facturas que antes cubrieron estas ventas. */
  soltadaEl?: string | null;
}

declare module './mediador.contratos.js' {
  interface OrdenesEntreModulos {
    'cuentas-por-cobrar.ventas_por_ligar': { datos: BusquedaDeVentasPorLigar; respuesta: VentasPorLigar };
    /** Bloquea las ventas y comprueba que se puedan ligar juntas. No escribe nada. */
    'cuentas-por-cobrar.preparar_liga': { datos: PeticionDeLiga; respuesta: LigaPreparada };
    /** Deja la regularización y su auditoría, con el documento ya guardado. */
    'cuentas-por-cobrar.guardar_liga': {
      datos: {
        documentoId: string;
        ventaIds: string[];
        fecha: string;
        /** «A-123» y su total, para la auditoría. */
        factura: string;
        totalCentavos: number;
        delDia?: (FacturaDelDiaPreparada & { diferenciaCentavos: number }) | null;
      };
      respuesta: Record<string, never>;
    };
  }
}

export {};

/** Lo que cubre una factura ligada con ventas ya anotadas sin factura: no es un ingreso nuevo, solo su IVA (VCJ-9). */
export interface RegularizacionEnEvento {
  /** La partida no puede quedar antes de esta fecha: la de la reversa de la factura que antes cubrió las ventas. */
  noAntesDe?: string | null;
  /** Vacía en la factura del día: lo vendido ya está contado y no hay IVA pendiente. */
  ventas: {
    ventaId: string;
    inscrita: boolean;
    regimenIva: string | null;
    condicion: 'contado' | 'credito' | 'mixto';
    lineas: {
      tipo: string;
      claseFiscal: string;
      conceptoDeIngresoId: string | null;
      totalCentavos: number;
      esComponenteDeCombo: boolean;
    }[];
    pagos: { destinoDelDinero: string; cobroId: string | null }[];
  }[];
}
