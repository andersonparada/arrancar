import { numeroONulo, textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type {
  CausaDeFin,
  DatosDeAfiliacion,
  DatosParaCompletar,
  Sexo,
  Trabajador,
} from '../../servicios/trabajadores.api';

/** La ventana «Terminar relación». */
export interface EdicionDeTerminacion {
  abierta: boolean;
  fechaDeFin: string;
  causaDeFin: CausaDeFin | null;
}

export const terminacionCerrada = (): EdicionDeTerminacion => ({ abierta: false, fechaDeFin: '', causaDeFin: null });

export const datosDeTerminacion = (edicion: EdicionDeTerminacion): { fechaDeFin: string; causaDeFin: CausaDeFin } => ({
  fechaDeFin: edicion.fechaDeFin,
  causaDeFin: edicion.causaDeFin as CausaDeFin,
});

/** La ventana «Cambiar afiliación al IGSS»: el cambio exige un motivo que queda en la auditoría. */
export interface EdicionDeAfiliacion {
  abierta: boolean;
  afiliadoIgss: boolean;
  numeroDeAfiliacion: string;
  motivoSinIgss: string;
  motivo: string;
}

export const afiliacionCerrada = (): EdicionDeAfiliacion => ({
  abierta: false,
  afiliadoIgss: true,
  numeroDeAfiliacion: '',
  motivoSinIgss: '',
  motivo: '',
});

export const afiliacionAbierta = (trabajador: Trabajador): EdicionDeAfiliacion => ({
  abierta: true,
  afiliadoIgss: trabajador.afiliadoIgss,
  numeroDeAfiliacion: textoDeEdicion(trabajador.numeroDeAfiliacion),
  motivoSinIgss: textoDeEdicion(trabajador.motivoSinIgss),
  motivo: '',
});

/** Con afiliación va el número y no el motivo de no estarlo; sin ella, al revés. */
export const datosDeAfiliacion = (edicion: EdicionDeAfiliacion): DatosDeAfiliacion => ({
  afiliadoIgss: edicion.afiliadoIgss,
  numeroDeAfiliacion: edicion.afiliadoIgss ? textoONulo(edicion.numeroDeAfiliacion) : null,
  motivoSinIgss: edicion.afiliadoIgss ? null : textoONulo(edicion.motivoSinIgss),
  motivo: edicion.motivo.trim(),
});

/** La ventana «Completar datos»: lo que faltó en un alta rápida. */
export interface EdicionParaCompletar {
  abierta: boolean;
  sexo: Sexo | null;
  fechaDeNacimiento: string;
  estadoCivil: string | null;
  hijos: string;
  departamentoCodigo: string | null;
  municipioCodigo: string | null;
  numeroDeAfiliacion: string;
}

export const completarCerrado = (): EdicionParaCompletar => ({
  abierta: false,
  sexo: null,
  fechaDeNacimiento: '',
  estadoCivil: null,
  hijos: '',
  departamentoCodigo: null,
  municipioCodigo: null,
  numeroDeAfiliacion: '',
});

export const completarAbierto = (trabajador: Trabajador): EdicionParaCompletar => ({
  abierta: true,
  sexo: trabajador.sexo,
  fechaDeNacimiento: textoDeEdicion(trabajador.fechaDeNacimiento),
  estadoCivil: trabajador.estadoCivil,
  hijos: textoDeEdicion(trabajador.hijos),
  departamentoCodigo: trabajador.vecindadDepartamentoCodigo,
  municipioCodigo: trabajador.vecindadMunicipioCodigo,
  numeroDeAfiliacion: textoDeEdicion(trabajador.numeroDeAfiliacion),
});

/** Solo viaja lo que se llenó: lo vacío se deja como está en el servidor. */
export function datosParaCompletar(edicion: EdicionParaCompletar, afiliado: boolean): DatosParaCompletar {
  const datos: DatosParaCompletar = {
    estadoCivil: edicion.estadoCivil,
    hijos: numeroONulo(edicion.hijos),
  };
  if (edicion.sexo) datos.sexo = edicion.sexo;
  if (edicion.fechaDeNacimiento) datos.fechaDeNacimiento = edicion.fechaDeNacimiento;
  if (edicion.departamentoCodigo && edicion.municipioCodigo) {
    datos.vecindadDepartamentoCodigo = edicion.departamentoCodigo;
    datos.vecindadMunicipioCodigo = edicion.municipioCodigo;
  }
  if (afiliado && edicion.numeroDeAfiliacion.trim()) datos.numeroDeAfiliacion = edicion.numeroDeAfiliacion.trim();
  return datos;
}
