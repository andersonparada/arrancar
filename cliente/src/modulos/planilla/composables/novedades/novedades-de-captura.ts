import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import type { Concepto } from '../../servicios/conceptos.api';
import type { DatosDeNovedad, MotivoDeAusencia } from '../../servicios/novedades.api';

/** Lo que se marca de una persona en un día: día completo, medio día o falta. */
export type Marca = 'dia' | 'medio' | 'ausencia';

/** Los conceptos y el motivo con los que se arman las novedades de una captura (grilla o asistencia). */
export interface ConceptosDeCaptura {
  dia: string | null;
  horas: string | null;
  unidades: string | null;
  motivoDeAusencia: MotivoDeAusencia;
}

/** Lo que se escribe aparte del día: horas extra y unidades, tal como las escribió la persona. */
export interface ExtrasDelDia {
  horas: string;
  unidades: string;
}

export const SIN_EXTRAS: ExtrasDelDia = { horas: '', unidades: '' };

export const NOMBRES_DE_MARCA: Record<Marca, string> = {
  dia: 'Día completo',
  medio: 'Medio día',
  ausencia: 'Faltó',
};

export const MOTIVOS_DE_AUSENCIA: Record<MotivoDeAusencia, string> = {
  injustificada: 'Falta injustificada',
  permiso_sin_goce: 'Permiso sin goce de sueldo',
  permiso_con_goce: 'Permiso con goce de sueldo',
  suspension_igss: 'Suspensión del IGSS',
  suspension_sin_cobertura_igss: 'Suspensión sin cobertura del IGSS',
};

const FORMA_DE_CANTIDAD = /^\d{1,8}(\.\d{1,2})?$/;

/** La cantidad escrita con punto decimal, o `null` si está vacía. */
export function cantidadEscrita(texto: string): string | null {
  const limpio = sinMiles(texto.trim());
  return limpio === '' ? null : limpio;
}

/** Una cantidad escrita es válida si es un número mayor que cero con hasta dos decimales (vacía no es un error). */
export function cantidadEsValida(texto: string): boolean {
  const limpio = sinMiles(texto.trim());
  return limpio === '' || (FORMA_DE_CANTIDAD.test(limpio) && Number(limpio) > 0);
}

/** Los conceptos activos que sirven para una forma de cálculo, por nombre. Es solo una ayuda: el servidor decide si sirve. */
export function conceptosPorForma(conceptos: Concepto[], forma: Concepto['formaDeCalculo']) {
  return (
    conceptos
      .filter((c) => c.activo && c.tipo === 'ingreso' && c.formaDeCalculo === forma)
      // Las horas ordinarias solo nacen de El día de la cuadrilla: aquí «horas» son las de más.
      .filter((c) => c.claveDeSistema !== 'hora_ordinaria')
      .map((c) => ({ valor: c.id, texto: c.nombre }))
      .sort((a, b) => a.texto.localeCompare(b.texto, 'es'))
  );
}

/** La persona y lo que se capturó de ella un día. */
export interface CapturaDeUnaPersona {
  trabajadorId: string;
  fecha: string;
  marca: Marca | null;
  extras: ExtrasDelDia;
}

function novedadDeLaMarca(captura: CapturaDeUnaPersona, conceptos: ConceptosDeCaptura): DatosDeNovedad | null {
  const { trabajadorId, fecha, marca } = captura;
  if (marca === 'ausencia') {
    return { trabajadorId, fecha, clase: 'ausencia', motivoDeAusencia: conceptos.motivoDeAusencia, cantidad: '1' };
  }
  if (marca === null) return null;
  const cantidad = marca === 'dia' ? '1' : '0.5';
  return { trabajadorId, fecha, clase: 'dias', conceptoId: conceptos.dia, cantidad };
}

/** Las novedades de una persona en un día: la marca, las horas extra y las unidades que tengan algo escrito. */
export function novedadesDeUnaPersona(captura: CapturaDeUnaPersona, conceptos: ConceptosDeCaptura): DatosDeNovedad[] {
  const { trabajadorId, fecha, extras } = captura;
  const horas = cantidadEscrita(extras.horas);
  const unidades = cantidadEscrita(extras.unidades);
  const novedades = [
    novedadDeLaMarca(captura, conceptos),
    horas && { trabajadorId, fecha, clase: 'horas' as const, conceptoId: conceptos.horas, cantidad: horas },
    unidades && { trabajadorId, fecha, clase: 'unidades' as const, conceptoId: conceptos.unidades, cantidad: unidades },
  ];
  return novedades.filter((novedad): novedad is DatosDeNovedad => Boolean(novedad));
}

/** Una persona para revisar antes de mandar: con su nombre, para decir a quién le falta algo. */
export interface PersonaCapturada {
  nombre: string;
  marca: Marca | null;
  extras: ExtrasDelDia;
}

/** Los problemas de lo capturado, escritos para que la persona sepa qué corregir (un renglón por problema). */
export function problemasDeLaCaptura(personas: PersonaCapturada[], conceptos: ConceptosDeCaptura): string[] {
  const problemas: string[] = [];
  const conDia = personas.some((p) => p.marca === 'dia' || p.marca === 'medio');
  if (conDia && !conceptos.dia) problemas.push('Elija el concepto con el que se pagan los días trabajados.');
  if (personas.some((p) => cantidadEscrita(p.extras.horas)) && !conceptos.horas) {
    problemas.push('Escribió horas extra: elija el concepto con el que se pagan.');
  }
  if (personas.some((p) => cantidadEscrita(p.extras.unidades)) && !conceptos.unidades) {
    problemas.push('Escribió unidades: elija el concepto con el que se pagan.');
  }
  const mal = personas.filter((p) => !cantidadEsValida(p.extras.horas) || !cantidadEsValida(p.extras.unidades));
  if (mal.length) {
    problemas.push(
      `Horas y unidades deben ser números mayores que cero, con hasta dos decimales: ${mal.map((p) => p.nombre).join(', ')}.`,
    );
  }
  return problemas;
}
