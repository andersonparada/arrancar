import { nombreDe, type PersonaDelDiaEnEdicion, type TarjetaEnEdicion } from './edicion-del-dia';
import type { Formas } from './reglas-del-dia';
import { tituloDeTarjeta } from './textos-del-dia';

const DE_PERSONA = /^personas\.(\d+)\.(?:personaNueva\.)?(\w+)$/;
const DE_LABOR = /^tarjetas\.(\d+)\.(?:renglones\.(\d+)\.)?/;

/** Los campos de una persona nueva que tienen casilla en la pantalla. */
const CON_CASILLA = new Set([
  'nombres',
  'apellidos',
  'sexo',
  'dpi',
  'nit',
  'vecindadDepartamentoCodigo',
  'vecindadMunicipioCodigo',
  'fechaDeNacimiento',
  'declaraMayoriaDeEdad',
  'primerDia',
  'motivoDelPrimerDia',
]);

/** Lo que se mandó, en el orden en que el servidor numera los errores. */
export interface LoEnviado {
  personas: readonly PersonaDelDiaEnEdicion[];
  labores: readonly TarjetaEnEdicion[];
  formas: Formas;
  /** Las personas nuevas en el orden en que se ven, que no es el orden en que viajan. */
  mostradas?: readonly PersonaDelDiaEnEdicion[];
}

/** Los errores de una persona nueva, con la posición que entiende su formulario (`personas.N.campo`). */
export function erroresDeLasNuevasDelDia(
  errores: Record<string, string>,
  enviadas: readonly PersonaDelDiaEnEdicion[],
  mostradas: readonly PersonaDelDiaEnEdicion[] = enviadas,
): Record<string, string> {
  const nuevas = mostradas.filter((p) => p.nueva);
  const salida: Record<string, string> = {};
  for (const [campo, mensaje] of Object.entries(errores)) {
    const hallado = DE_PERSONA.exec(campo);
    const posicion = hallado ? nuevas.indexOf(enviadas[Number(hallado[1])]!) : -1;
    if (posicion >= 0) salida[`personas.${posicion}.${hallado![2]}`] = mensaje;
  }
  return salida;
}

function deLaLabor(campo: string, { personas, labores, formas }: LoEnviado): string[] {
  const [, labor, renglon] = DE_LABOR.exec(campo) ?? [];
  const tarjeta = labores[Number(labor)];
  if (!tarjeta) return [];
  const persona = personas.find((p) => p.ref === tarjeta.renglones[Number(renglon)]?.ref);
  return [...(persona ? [nombreDe(persona)] : []), tituloDeTarjeta(formas.get(tarjeta.formaDeLaborId)!)];
}

/** A quién o a qué labor se refiere el campo; vacío si es del día entero. */
function deQuien(campo: string, enviado: LoEnviado): string[] {
  const [, indice] = DE_PERSONA.exec(campo) ?? [];
  if (indice === undefined) return deLaLabor(campo, enviado);
  const persona = enviado.personas[Number(indice)];
  return persona ? [nombreDe(persona)] : [];
}

function tieneCasilla(campo: string, { personas }: LoEnviado): boolean {
  const [, indice, nombre] = DE_PERSONA.exec(campo) ?? [];
  return indice !== undefined && Boolean(personas[Number(indice)]?.nueva) && CON_CASILLA.has(nombre!);
}

function lineaDeRechazo(campo: string, mensaje: string, enviado: LoEnviado): string {
  const quien = deQuien(campo, enviado).join(', ');
  const linea = quien ? `${quien}: ${mensaje}` : mensaje;
  return tieneCasilla(campo, enviado) ? `${linea} Revise su ficha, arriba.` : linea;
}

/**
 * Todos los rechazos, diciendo de quién o de qué labor son: se muestran en la barra. También los que tienen casilla,
 * porque esta puede quedar fuera de la vista y entonces «Guardar» parece no hacer nada.
 */
export function rechazosDelDia(errores: Record<string, string>, enviado: LoEnviado): string[] {
  return [...new Set(Object.entries(errores).map(([campo, mensaje]) => lineaDeRechazo(campo, mensaje, enviado)))];
}
