/** Un aviso del servidor sobre la declaración o el ISR: su código y un detalle sin cifras de dinero. */
export interface AvisoDeDeclaracion {
  codigo: string;
  detalle: string;
}

export type EstadoDeDeclaracion = 'preparada' | 'presentada' | 'pagada' | 'anulada';
export type EstadoDelPagoDeIsr = 'vigente' | 'anulado';

/** La declaración del IGSS de un mes. El dinero va como texto, o `null` si quien mira no ve montos. */
export interface Declaracion {
  id: string;
  mes: string;
  estado: EstadoDeDeclaracion;
  /** Quien ve solo una parte de la empresa la recibe sin dinero, conteos ni textos libres, y no puede actuar. */
  cifrasOcultas: boolean;
  trabajadores: number | null;
  base: string | null;
  laboral: string | null;
  patronal: string | null;
  irtra: string | null;
  intecap: string | null;
  total: string | null;
  numeroDePlanillaIgss: string | null;
  fechaDePresentacion: string | null;
  fechaDePago: string | null;
  observaciones: string | null;
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  altas: number | null;
  bajas: number | null;
  avisos: AvisoDeDeclaracion[];
}

/** Las cifras de un mes que todavía no termina: solo para verlas, no es una declaración y no bloquea nada. */
export interface VistaPreviaDeDeclaracion {
  vistaPrevia: true;
  mes: string;
  trabajadores: number;
  base: string | null;
  laboral: string | null;
  patronal: string | null;
  irtra: string | null;
  intecap: string | null;
  total: string | null;
  altas: number;
  bajas: number;
  avisos: AvisoDeDeclaracion[];
}

/** Lo que responde preparar: la declaración creada o, si el mes sigue en curso, solo la vista previa. */
export type ResultadoDePreparar = Declaracion | VistaPreviaDeDeclaracion;

export interface PagoDeIsr {
  id: string;
  mes: string;
  monto: string | null;
  fecha: string;
  estado: EstadoDelPagoDeIsr;
  cifrasOcultas: boolean;
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  avisos: AvisoDeDeclaracion[];
}

/** El ISR retenido de un mes y, si ya se pagó a la SAT, su pago vigente. */
export interface IsrDelMes {
  mes: string;
  retenido: string | null;
  cifrasOcultas: boolean;
  pago: PagoDeIsr | null;
  avisos: AvisoDeDeclaracion[];
}

export interface DatosDePresentacion {
  numeroDePlanillaIgss: string;
  fecha?: string;
  observaciones?: string;
}

/** Para pagar la boleta del IGSS o el ISR a la SAT; `claveDeIdempotencia` evita que un reintento pague dos veces. */
export interface DatosDePagoABanco {
  cuentaBancariaId: string;
  fecha?: string;
  referencia?: string;
  claveDeIdempotencia: string;
}

export interface DatosDePagoDeIsr extends DatosDePagoABanco {
  mes: string;
}

export interface DatosDeAnulacionDeDeclaracion {
  motivo: string;
  fecha?: string;
}
