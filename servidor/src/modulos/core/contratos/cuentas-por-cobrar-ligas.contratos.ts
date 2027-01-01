/**
 * Órdenes con las que el Libro de ventas liga una factura con las ventas ya anotadas sin factura (VCJ-9, D1). Las atiende
 * Cuentas por cobrar dentro de la transacción del registro; los permisos los cuida la ruta del libro. Dinero en centavos.
 */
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
}

export interface BusquedaDeVentasPorLigar {
  clienteId: string | null;
  /** Nulo: las de cualquier total (para elegirlas una a una). */
  totalCentavos: number | null;
  /** La fecha de la factura. */
  fecha: string;
  /** Pequeño contribuyente y consumidor final: cuenta además lo vendido sin factura ese día (art. 49). */
  conLoDelDia: boolean;
}

export interface VentasPorLigar {
  ventas: VentaPorLigar[];
  /** Cuántas no van en `ventas` porque son de cajas que el usuario no ve. */
  enOtraCaja: number;
  /** Cuántas de las halladas son del cliente pedido y se pueden ligar, aunque no quepan en `ventas`. */
  delCliente: number;
  /** Cuántas más, de las que el usuario ve, no caben en la lista para elegir. */
  mas?: number;
  /** Lo vendido sin factura ese día; el monto es nulo si hay ventas de cajas que el usuario no ve. */
  delDia: { cuantas: number; totalCentavos: number | null } | null;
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
}

export interface LigaPreparada {
  ventas: VentaLigada[];
  /** Los cargos que la factura sustituye; vacío si las ventas son de contado. */
  cargoIds: string[];
  /** Una venta con servicios sin cobrar completo: el IVA de ellos no puede ir a un mes anterior. */
  serviciosSinCobrar: boolean;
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
      };
      respuesta: Record<string, never>;
    };
  }
}

export {};

/** Lo que cubre una factura ligada con ventas ya anotadas sin factura: no es un ingreso nuevo, solo su IVA (VCJ-9). */
export interface RegularizacionEnEvento {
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
