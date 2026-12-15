import { numeroONulo, textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type {
  AfiliacionAlAlta,
  Cuenta,
  DatosDeTrabajador,
  FormaDePago,
  Sexo,
  TipoDeCuenta,
  Trabajador,
} from '../../servicios/trabajadores.api';

/** Lo que muestra cada campo de la ficha de la persona mientras se edita. */
export interface EdicionDeTrabajador {
  terceroId: string | null;
  codigo: string;
  sexo: Sexo | null;
  fechaDeNacimiento: string;
  /** Casilla «declaro que es mayor de edad»: solo cuenta si no se sabe la fecha de nacimiento (queda a nombre de quien la marca). */
  declaraMayoriaDeEdad: boolean;
  estadoCivil: string | null;
  hijos: string;
  esMadre: boolean;
  /** Vecindad: se llaman así para usar la lista de departamentos y municipios de todo el sistema. */
  departamentoCodigo: string | null;
  municipioCodigo: string | null;
  afiliadoIgss: boolean;
  numeroDeAfiliacion: string;
  motivoSinIgss: string;
  formaDePago: FormaDePago;
  banco: string;
  tipoDeCuenta: TipoDeCuenta | null;
  numeroDeCuenta: string;
}

/** Una persona nueva: afiliada al IGSS y pagada en efectivo hasta que se diga otra cosa. */
export function trabajadorNuevo(): EdicionDeTrabajador {
  return {
    terceroId: null,
    codigo: '',
    sexo: null,
    fechaDeNacimiento: '',
    declaraMayoriaDeEdad: false,
    estadoCivil: null,
    hijos: '',
    esMadre: false,
    departamentoCodigo: null,
    municipioCodigo: null,
    afiliadoIgss: true,
    numeroDeAfiliacion: '',
    motivoSinIgss: '',
    formaDePago: 'efectivo',
    banco: '',
    tipoDeCuenta: null,
    numeroDeCuenta: '',
  };
}

/** La ficha guardada, lista para editar. El número de cuenta enmascarado no se edita: se deja vacío. */
export function edicionDelTrabajador(trabajador: Trabajador, verCuenta: boolean): EdicionDeTrabajador {
  return {
    terceroId: trabajador.terceroId,
    codigo: trabajador.codigo,
    sexo: trabajador.sexo,
    fechaDeNacimiento: textoDeEdicion(trabajador.fechaDeNacimiento),
    declaraMayoriaDeEdad: false,
    estadoCivil: trabajador.estadoCivil,
    hijos: textoDeEdicion(trabajador.hijos),
    esMadre: trabajador.esMadre,
    departamentoCodigo: trabajador.vecindadDepartamentoCodigo,
    municipioCodigo: trabajador.vecindadMunicipioCodigo,
    afiliadoIgss: trabajador.afiliadoIgss,
    numeroDeAfiliacion: textoDeEdicion(trabajador.numeroDeAfiliacion),
    motivoSinIgss: textoDeEdicion(trabajador.motivoSinIgss),
    formaDePago: trabajador.formaDePago,
    banco: verCuenta ? textoDeEdicion(trabajador.cuenta?.banco) : '',
    tipoDeCuenta: verCuenta ? (trabajador.cuenta?.tipoDeCuenta ?? null) : null,
    numeroDeCuenta: verCuenta ? textoDeEdicion(trabajador.cuenta?.numeroDeCuenta) : '',
  };
}

/** La cuenta escrita: los tres datos o ninguno (`null`). Con datos a medias el servidor dice cuál falta. */
export function cuentaEscrita(edicion: EdicionDeTrabajador): Cuenta | null {
  const banco = textoONulo(edicion.banco);
  const numeroDeCuenta = textoONulo(edicion.numeroDeCuenta);
  if (banco === null && numeroDeCuenta === null && edicion.tipoDeCuenta === null) return null;
  return {
    banco: edicion.banco.trim(),
    tipoDeCuenta: edicion.tipoDeCuenta as TipoDeCuenta,
    numeroDeCuenta: edicion.numeroDeCuenta.trim(),
  };
}

/**
 * Lo que se manda de la ficha. Sin `trabajadores.cuenta-bancaria` no se manda la cuenta (el servidor la conserva); la
 * casilla de mayoría de edad solo viaja si no hay fecha de nacimiento.
 */
export function datosDeTrabajador(edicion: EdicionDeTrabajador, verCuenta: boolean): DatosDeTrabajador {
  return {
    terceroId: edicion.terceroId as string,
    codigo: edicion.codigo.trim(),
    sexo: edicion.sexo as Sexo,
    fechaDeNacimiento: textoONulo(edicion.fechaDeNacimiento),
    nacionalidad: 'GT',
    estadoCivil: edicion.estadoCivil,
    hijos: numeroONulo(edicion.hijos),
    esMadre: edicion.sexo === 'F' && edicion.esMadre,
    vecindadDepartamentoCodigo: edicion.departamentoCodigo ?? '',
    vecindadMunicipioCodigo: edicion.municipioCodigo ?? '',
    formaDePago: edicion.formaDePago,
    ...(verCuenta ? { cuenta: cuentaEscrita(edicion) } : {}),
  };
}

/** La afiliación al IGSS que se da al registrar: con ella, el motivo no va; sin ella, el número tampoco. */
export function afiliacionDelAlta(edicion: EdicionDeTrabajador): AfiliacionAlAlta {
  return {
    afiliadoIgss: edicion.afiliadoIgss,
    numeroDeAfiliacion: edicion.afiliadoIgss ? textoONulo(edicion.numeroDeAfiliacion) : null,
    motivoSinIgss: edicion.afiliadoIgss ? null : textoONulo(edicion.motivoSinIgss),
  };
}

/** ¿Hace falta la declaración de mayoría de edad? Sí, mientras no se sepa la fecha de nacimiento. */
export const pideDeclaracionDeMayoria = (edicion: Pick<EdicionDeTrabajador, 'fechaDeNacimiento'>): boolean =>
  edicion.fechaDeNacimiento.trim() === '';
