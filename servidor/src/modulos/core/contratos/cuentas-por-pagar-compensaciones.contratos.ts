/**
 * La mitad por pagar de una compensación (COMP-1). Ventas y cobros pregunta qué se le debe al proveedor, ordena pagarlo
 * con la forma `compensacion` y, al anular, ordena anular ese pago; todo dentro de su transacción. Ninguna de las tres
 * publica eventos de pago. El dinero va en centavos (quetzales) y el mediador no revisa permisos: los exige la ruta que origina.
 */

/** Un cargo por pagar del proveedor que se puede ofrecer para compensar. */
export interface CargoPorCompensar {
  cargoId: string;
  etiqueta: string;
  /** `AAAA-MM-DD`. */
  fechaEmision: string;
  vencimiento: string | null;
  saldoCentavos: number;
  autorizado: boolean;
  /** La empresa es agente de retención y la factura no trae ninguna: hay que preguntar si la van a retener. */
  preguntarRetencion: boolean;
}

export interface PagoDeCompensacion {
  proveedorId: string;
  /** `AAAA-MM-DD`. */
  fecha: string;
  /** El número de la compensación: queda como referencia del pago. */
  numero: string;
  lineas: Array<{ cargoId: string; montoCentavos: number }>;
  /** La respalda una escritura pública: queda anotado para el reporte de bancarización. */
  conEscritura: boolean;
  /** La persona confirmó que a las facturas sin retención no se les va a retener. */
  confirmoSinRetencion: boolean;
}

/** Lo que el pago entregó a un cargo, como queda en la constancia de la compensación. */
export interface RenglonPagadoPorCompensacion {
  cargoId: string;
  etiqueta: string;
  montoCentavos: number;
  saldoAnteriorCentavos: number;
  retencionDescontadaCentavos: number;
  /** Quien autorizó el pago del cargo (id de usuario). */
  autorizadoPor: string | null;
}

export interface PagoDeCompensacionHecho {
  pagoId: string;
  /** La contraseña que se creó para los cargos que no estaban en ninguna; nula si todos ya tenían. */
  contrasenaCreadaId: string | null;
  renglones: RenglonPagadoPorCompensacion[];
  bancarizacion: BancarizacionDeCompensacion;
}

/** Lo que Cuentas por pagar sabe del umbral de bancarización con este pago. Qué hacer con ello lo decide quien compensa. */
export interface BancarizacionDeCompensacion {
  /** Por qué llega al umbral; `null` si no llega. */
  motivo: string | null;
  /** Qué perdería la empresa sin bancarizar; `null` si faltan sus datos fiscales para saberlo. */
  efecto: { iva: boolean; isr: boolean } | null;
  /** Lo pagado al proveedor en el mes por todos los módulos, con este pago y antes de retenciones. */
  sumaDelMesCentavos: number;
}

declare module './mediador.contratos.js' {
  interface OrdenesEntreModulos {
    'cuentas-por-pagar.cargos_para_compensar': { datos: { proveedorId: string }; respuesta: CargoPorCompensar[] };
    'cuentas-por-pagar.pagar_con_compensacion': { datos: PagoDeCompensacion; respuesta: PagoDeCompensacionHecho };
    'cuentas-por-pagar.anular_pago_de_compensacion': {
      datos: { pagoId: string; contrasenaCreadaId: string | null; motivo: string };
      /** Lo que no se deshizo y debe revisar quien anula. */
      respuesta: { avisos: string[] };
    };
  }
}

export {};
