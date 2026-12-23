import { textoONulo } from '@/modulos/core/utilidades/edicion';
import type { Puesto } from '../../servicios/puestos.api';
import type { DatosDeAltaRapida, PersonaDeAltaRapida, Sexo, TipoDeContrato } from '../../servicios/trabajadores.api';
import { contratoDelPuesto } from './edicion-de-relacion';

/** Tope de personas por lote que acepta el servidor. */
export const TOPE_DE_PERSONAS = 200;

/** Una persona del lote mientras se escribe. La vecindad usa los nombres de campo de la lista de municipios. */
export interface PersonaEnEdicion {
  /** Identifica la fila aunque se quiten otras (clave de la lista, no viaja al servidor). */
  clave: number;
  nombres: string;
  apellidos: string;
  dpi: string;
  nit: string;
  sexo: Sexo | null;
  departamentoCodigo: string | null;
  municipioCodigo: string | null;
  fechaDeNacimiento: string;
  declaraMayoriaDeEdad: boolean;
  esMadre: boolean;
}

/** Lo que vale para todo el lote y la lista de personas. */
export interface EdicionDeAltaRapida {
  localidadId: string | null;
  puestoId: string | null;
  grupoDePagoId: string | null;
  fechaDeInicio: string;
  /** `null`: el que propone el puesto (indefinido si es permanente, a plazo fijo si es de temporada). */
  tipoDeContrato: TipoDeContrato | null;
  fechaDeFinEstimada: string;
  descripcionDelHecho: string;
  personas: PersonaEnEdicion[];
}

/** Una fila nueva; repite la vecindad de la anterior porque casi siempre es la misma cuadrilla del mismo pueblo. */
export function personaNueva(clave: number, anterior?: PersonaEnEdicion): PersonaEnEdicion {
  return {
    clave,
    nombres: '',
    apellidos: '',
    dpi: '',
    nit: '',
    sexo: null,
    departamentoCodigo: anterior?.departamentoCodigo ?? null,
    municipioCodigo: anterior?.municipioCodigo ?? null,
    fechaDeNacimiento: '',
    declaraMayoriaDeEdad: false,
    esMadre: false,
  };
}

export const altaRapidaNueva = (): EdicionDeAltaRapida => ({
  localidadId: null,
  puestoId: null,
  grupoDePagoId: null,
  fechaDeInicio: '',
  tipoDeContrato: null,
  fechaDeFinEstimada: '',
  descripcionDelHecho: '',
  personas: [personaNueva(1)],
});

/** El contrato que se usará: el elegido o, si no, el que propone el puesto. */
export const contratoResultante = (edicion: EdicionDeAltaRapida, puesto: Puesto | null): TipoDeContrato =>
  edicion.tipoDeContrato ?? (puesto ? contratoDelPuesto(puesto) : 'indefinido');

/** ¿Una fila está sin tocar? Las filas vacías no se mandan (así se puede dejar una de sobra al final). */
export const personaVacia = (persona: PersonaEnEdicion): boolean =>
  !persona.nombres.trim() && !persona.apellidos.trim() && !persona.dpi.trim() && !persona.nit.trim();

/** Las filas que se van a mandar: las que tienen algo escrito. */
export const personasPorMandar = (edicion: EdicionDeAltaRapida): PersonaEnEdicion[] =>
  edicion.personas.filter((persona) => !personaVacia(persona));

const dpiSinEspacios = (texto: string): string | null => textoONulo(texto.replaceAll(/[\s-]/g, ''));

export const personaAEnviar = (persona: PersonaEnEdicion): PersonaDeAltaRapida => {
  const conFecha = persona.fechaDeNacimiento.trim() !== '';
  return {
    nombres: persona.nombres.trim(),
    apellidos: persona.apellidos.trim(),
    dpi: dpiSinEspacios(persona.dpi),
    nit: textoONulo(persona.nit),
    sexo: persona.sexo as Sexo,
    vecindadDepartamentoCodigo: persona.departamentoCodigo ?? '',
    vecindadMunicipioCodigo: persona.municipioCodigo ?? '',
    fechaDeNacimiento: conFecha ? persona.fechaDeNacimiento : null,
    declaraMayoriaDeEdad: !conFecha && persona.declaraMayoriaDeEdad,
    esMadre: persona.sexo === 'F' && persona.esMadre,
  };
};

/** Lo que se manda: el lote con sus personas y la clave que evita dar de alta dos veces el mismo lote. */
export function datosDeAltaRapida(
  edicion: EdicionDeAltaRapida,
  contexto: { puesto: Puesto | null; claveDeIdempotencia: string },
): DatosDeAltaRapida {
  const contrato = contratoResultante(edicion, contexto.puesto);
  const aPlazo = contrato !== 'indefinido';
  return {
    localidadId: edicion.localidadId as string,
    puestoId: edicion.puestoId as string,
    grupoDePagoId: edicion.grupoDePagoId as string,
    fechaDeInicio: edicion.fechaDeInicio,
    // Sin elección no se manda el tipo: decide el servidor con la configuración de la empresa (§23).
    ...(edicion.tipoDeContrato ? { tipoDeContrato: edicion.tipoDeContrato } : {}),
    fechaDeFinEstimada: aPlazo ? textoONulo(edicion.fechaDeFinEstimada) : null,
    descripcionDelHecho: aPlazo ? textoONulo(edicion.descripcionDelHecho) : null,
    personas: personasPorMandar(edicion).map(personaAEnviar),
    claveDeIdempotencia: contexto.claveDeIdempotencia,
  };
}

/** El error del servidor de un campo de una persona del lote (`personas.N.campo`) por su posición entre las que se mandan. */
export function errorDeLaPersona(errores: Record<string, string>, posicion: number, campo: string): string | undefined {
  return errores[`personas.${posicion}.${campo}`];
}

/** Los errores de personas (o de la persona completa, sin campo) que no caen en un campo; se muestran juntos arriba. */
export function erroresDelLote(errores: Record<string, string>): string[] {
  return Object.entries(errores)
    .filter(([campo]) => campo === 'personas' || /^personas\.\d+$/.test(campo))
    .map(([, mensaje]) => mensaje);
}
