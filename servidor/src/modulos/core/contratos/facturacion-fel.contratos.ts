/**
 * Lo que un módulo emisor le entrega a Factura electrónica para certificar, sin saber qué certificador hay. El dinero
 * va en centavos enteros; las cantidades y precios, como texto decimal.
 */
export interface DireccionDeDocumento {
  direccion: string;
  codigoPostal: string;
  municipio: string;
  departamento: string;
  /** Dos letras: `GT`. */
  pais: string;
}

/** Foto del emisor tomada al encolar. */
export interface EmisorDeDocumento {
  nit: string;
  razonSocial: string;
  nombreComercial: string;
  codigoDeEstablecimiento: number;
  direccion: DireccionDeDocumento;
  /** El régimen de IVA con el que el emisor armó la venta. */
  regimenIva: string;
}

export interface ReceptorDeDocumento {
  clase: 'nit' | 'cui' | 'cf';
  identificacion: string;
  nombre: string;
  correo: string | null;
  direccion: DireccionDeDocumento | null;
}

export interface LineaDeDocumento {
  clase: 'bien' | 'servicio';
  descripcion: string;
  unidad: string;
  cantidad: string;
  precioUnitario: string;
  descuentoCentavos: number;
  /** Lo que se cobró por la línea, ya con el descuento. */
  totalCentavos: number;
  claseFiscal: 'gravada' | 'exenta' | 'exportacion' | 'no_afecta';
  /** Escenario de la frase tipo 4; obligatorio en las líneas sin IVA del régimen general. */
  escenarioDeExencion: number | null;
}

export interface AbonoDeDocumento {
  numero: number;
  /** `aaaa-mm-dd`. */
  venceEl: string;
  montoCentavos: number;
}

/** La factura que corrige una nota. */
export interface DocumentoDeOrigen {
  tipoDte: string;
  autorizacion: string;
  serie: string;
  numero: string;
  /** `aaaa-mm-dd`. */
  fechaDeEmision: string;
  motivo: string;
}

export interface DocumentoNeutral {
  tipoDte: string;
  /** `aaaa-mm-ddThh:mm:ss-06:00`, sin milésimas. */
  emitidoEn: string;
  fechaDeEntrega: string | null;
  emisor: EmisorDeDocumento;
  receptor: ReceptorDeDocumento;
  lineas: LineaDeDocumento[];
  totalCentavos: number;
  /** Solo en las cambiarias. */
  abonos: AbonoDeDocumento[];
  notaSobre: DocumentoDeOrigen | null;
}

/** Lo que se necesita para anular un DTE ya certificado. */
export interface AnulacionNeutral {
  autorizacion: string;
  nitDelEmisor: string;
  idDelReceptor: string;
  /** La fecha y hora exactas con que se emitió. */
  emitidoEn: string;
  anuladoEn: string;
  motivo: string;
}
