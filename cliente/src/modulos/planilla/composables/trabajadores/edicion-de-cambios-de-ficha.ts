import { numeroONulo, textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type {
  CausaDeFin,
  DatosDeAfiliacion,
  DatosDeTerminacion,
  DatosParaCompletar,
  Sexo,
  Trabajador,
} from '../../servicios/trabajadores.api';

/** La ventana «Terminar relación». */
export interface EdicionDeTerminacion {
  abierta: boolean;
  fechaDeFin: string;
  causaDeFin: CausaDeFin | null;
  /** La casilla de inamovilidad: sin ella el servidor no termina la relación (CT arts. 151 c y 153, 209 y 223, 380, 66 a 68). */
  confirmoSinInamovilidad: boolean;
  /** La renuncia o el acuerdo constan por escrito y son voluntarios: solo se pide en renuncia y mutuo acuerdo. */
  confirmoRenunciaEscritaYVoluntaria: boolean;
}

export const terminacionCerrada = (): EdicionDeTerminacion => ({
  abierta: false,
  fechaDeFin: '',
  causaDeFin: null,
  confirmoSinInamovilidad: false,
  confirmoRenunciaEscritaYVoluntaria: false,
});

/** Si la causa es renuncia o mutuo acuerdo y la empresa exige la constancia, la ventana pide la casilla de renuncia. */
export const pideConstanciaDeRenuncia = (causa: CausaDeFin | null, exigir: boolean): boolean =>
  exigir && (causa === 'renuncia' || causa === 'mutuo_acuerdo');

/** La ventana «Terminar relación» recién abierta: sin fecha, sin causa y con la casilla sin marcar. */
export const terminacionAbierta = (): EdicionDeTerminacion => ({ ...terminacionCerrada(), abierta: true });

/** Lo que se manda al servidor al terminar: la fecha, la causa y las casillas. */
export const datosDeTerminacion = (edicion: EdicionDeTerminacion): DatosDeTerminacion => ({
  fechaDeFin: edicion.fechaDeFin,
  causaDeFin: edicion.causaDeFin as CausaDeFin,
  confirmoSinInamovilidad: edicion.confirmoSinInamovilidad,
  confirmoRenunciaEscritaYVoluntaria:
    pideConstanciaDeRenuncia(edicion.causaDeFin, true) && edicion.confirmoRenunciaEscritaYVoluntaria,
});

/** El texto de la casilla de renuncia: se pide en toda renuncia y todo mutuo acuerdo, no solo a algunas personas. */
export const TEXTO_DE_LA_CASILLA_DE_RENUNCIA = 'La renuncia o el acuerdo constan por escrito y son voluntarios';

/** El texto de la casilla de inamovilidad, el que dio el abogado: no es configurable porque es un control. */
export const TEXTO_DE_LA_CASILLA_DE_INAMOVILIDAD =
  'Confirmo que la persona no está embarazada ni en período de lactancia (CT arts. 151 c y 153), no es directivo ni fundador de un sindicato protegido (CT arts. 209 y 223), no está protegida por un emplazamiento en conflicto colectivo (CT art. 380) y no está suspendida por enfermedad, accidente o maternidad (CT arts. 66 a 68).';

/** El aviso de la ficha con «Madre trabajadora» marcada: sigue aunque se marque la casilla. */
export const AVISO_DE_MADRE_AL_TERMINAR =
  'En la ficha figura como madre trabajadora: puede estar protegida contra la terminación (CT arts. 151 c y 153). Revíselo antes de continuar.';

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
