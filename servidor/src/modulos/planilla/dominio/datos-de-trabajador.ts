export const SEXOS = ['F', 'M'] as const;
export const FORMAS_DE_PAGO = ['transferencia', 'cheque', 'efectivo'] as const;
export const TIPOS_DE_CUENTA = ['monetaria', 'ahorro'] as const;

export type Sexo = (typeof SEXOS)[number];
export type FormaDeTrabajador = (typeof FORMAS_DE_PAGO)[number];
export type TipoDeCuenta = (typeof TIPOS_DE_CUENTA)[number];

/** La cuenta bancaria de la persona: los tres datos o ninguno. Dato sensible: se enmascara al mostrarse. */
export interface CuentaBancaria {
  banco: string;
  tipoDeCuenta: TipoDeCuenta;
  numeroDeCuenta: string;
}

/** Cuándo y por quién se declaró que la persona es mayor de edad (la pone el servidor, nunca el cliente). */
export interface DeclaracionDeMayoria {
  usuarioId: string;
  fecha: Date;
}

/** Lo que se escribe de un trabajador (`docs/modulos/diseno-planilla.md` §5.8, §21.5 y §22). */
export interface DatosDeTrabajador {
  terceroId: string;
  codigo: string;
  sexo: Sexo;
  /** Nula si no se conoce: entonces hace falta la declaración de mayoría de edad. */
  fechaDeNacimiento: string | null;
  nacionalidad: string;
  estadoCivil: string | null;
  hijos: number | null;
  /** Madre trabajadora: tiene el asueto del 10 de mayo y su inamovilidad se avisa al terminar (§23.3). Solo con sexo F. */
  esMadre: boolean;
  vecindadDepartamentoCodigo: string;
  vecindadMunicipioCodigo: string;
  afiliadoIgss: boolean;
  numeroDeAfiliacion: string | null;
  motivoSinIgss: string | null;
  localidadId: string;
  grupoDePagoId: string | null;
  formaDePago: FormaDeTrabajador;
  cuenta: CuentaBancaria | null;
}

/** Lo que el dominio sabe del tercero y no puede leer por sí solo. */
export interface ContextoDelTercero {
  /** ¿La persona tiene DPI en Terceros? Sin él no se registra cuenta bancaria y el alta queda con datos incompletos. */
  tieneDpi: boolean;
}

/** Tope de la lista de trabajadores por solicitud de alta rápida. */
export const TOPE_DE_ALTA_RAPIDA = 200;
