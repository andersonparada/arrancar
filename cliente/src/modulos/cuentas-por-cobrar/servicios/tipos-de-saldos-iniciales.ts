import type { ClaseDeRecibo } from './tipos-de-pagos-en-caja';

export type TipoDeSaldoInicial =
  | 'factura'
  | 'factura_cambiaria'
  | 'nota_de_debito'
  | 'otro_cargo'
  | 'nota_de_credito'
  | 'nota_de_abono'
  | 'saldo_a_favor';

export type AnticipoDe = 'ninguno' | 'bien' | 'servicio';

export interface EstadoDeLaCarga {
  /** `AAAA-MM-DD`, o `null` si la empresa todavía no la registró. */
  fechaDeInicio: string | null;
  cerrada: boolean;
}

/** Un saldo inicial vigente; el dinero viaja como texto con dos decimales. */
export interface SaldoInicial {
  id: string;
  tipo: TipoDeSaldoInicial;
  clienteId: string;
  clienteNombre: string;
  serie: string | null;
  numero: string | null;
  referencia: string | null;
  fechaEmision: string;
  vencimiento: string | null;
  total: string;
  /** Lo que faltaba cobrar (o usar) al empezar. */
  saldoPendiente: string;
  /** Lo que queda hoy. */
  saldoActual: string;
  contrasenaDelCliente: string | null;
  fechaDeContrasena: string | null;
  fechaProbableDePago: string | null;
  claseDelSaldoAFavor: ClaseDeRecibo | null;
  /** `null` en los documentos. */
  anticipoDe: AnticipoDe | null;
  fechaPactadaDePrestacion: string | null;
  autorizacionDelAnticipo: string | null;
  serieDelAnticipo: string | null;
  numeroDelAnticipo: string | null;
  /** Solo en la respuesta de cargar o corregir. */
  avisos?: string[];
}

export interface PaginaDeSaldosIniciales {
  carga: EstadoDeLaCarga;
  /** La clase que se propone para un saldo a favor (`null` si las formas de venta son de las dos). */
  claseSugerida: ClaseDeRecibo | null;
  elementos: SaldoInicial[];
  total: number;
  pagina: number;
  limite: number;
}

export interface ConsultaDeSaldosIniciales {
  clienteId?: string;
  pagina: number;
  limite: number;
}

export interface SolicitudDeSaldoInicial {
  clienteId: string;
  tipo: TipoDeSaldoInicial;
  serie?: string;
  numero?: string;
  referencia?: string;
  fechaEmision: string;
  vencimiento?: string;
  total?: string;
  saldoPendiente: string;
  contrasenaDelCliente?: string;
  fechaDeContrasena?: string;
  fechaProbableDePago?: string;
  claseDelSaldoAFavor?: ClaseDeRecibo;
  anticipoDe?: AnticipoDe;
  fechaPactadaDePrestacion?: string;
  autorizacionDelAnticipo?: string;
  serieDelAnticipo?: string;
  numeroDelAnticipo?: string;
}

export interface CuadreDeSaldosIniciales {
  carga: EstadoDeLaCarga;
  /** `null` si no hay fecha de inicio o la empresa no usa caja ni cartera. */
  revision: {
    resumen: string | null;
    hallazgos: { codigo: string; mensaje: string }[];
    cifras: { clave: string; etiqueta: string; tipo: string; valor: string }[];
  } | null;
}

export interface SolicitudDeApertura {
  clienteId: string;
  aplicaciones: { cargoId: string; monto: string }[];
  motivo: string;
  fecha?: string;
}
