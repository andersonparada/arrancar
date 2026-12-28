import { textoDeEdicion } from '@/modulos/core/utilidades/edicion';
import type { ActividadDeLabor, DatosDeLabor, DestinoDeLabor, Labor } from '../../servicios/labores.tipos';
import { SIN_PREGUNTA, type EnQueSeTrabaja, type PreguntaDeLaLabor } from './pregunta-de-trabajo';

export interface EdicionDeLabor {
  /** Nulo al crear. */
  id: string | null;
  nombre: string;
  destinoDelCosto: DestinoDeLabor | null;
  actividad: ActividadDeLabor | null;
  construccionOMejora: boolean;
  peligrosa: boolean;
  /** «¿En qué se trabaja?»: nulo mientras no se contesta. */
  enQue: EnQueSeTrabaja | null;
  tipoDeLaborId: string | null;
}

export const edicionDeLaborNueva = (): EdicionDeLabor => ({
  id: null,
  nombre: '',
  destinoDelCosto: null,
  actividad: null,
  construccionOMejora: false,
  peligrosa: false,
  enQue: null,
  tipoDeLaborId: null,
});

/** Lo que ya contestó una labor guardada, según su destino. */
function respondido(destino: DestinoDeLabor | null, conGanado: boolean): EnQueSeTrabaja | null {
  if (destino === null) return null;
  if (destino === 'produccion' && conGanado) return 'animales';
  return destino === 'comun_del_campo' ? 'finca' : 'no_es_del_campo';
}

export const edicionDeLabor = (labor: Labor, conGanado = false): EdicionDeLabor => ({
  id: labor.id,
  nombre: textoDeEdicion(labor.nombre),
  destinoDelCosto: labor.destinoDelCosto,
  actividad: labor.actividad,
  construccionOMejora: labor.construccionOMejora,
  peligrosa: labor.peligrosa,
  enQue: respondido(labor.destinoDelCosto, conGanado),
  tipoDeLaborId: null,
});

/** El destino y el enlace que salen de la respuesta; una labor ya enlazada se reparte si nada dice otra cosa. */
function destinoDe(edicion: EdicionDeLabor, { preguntar, enlazadaCon }: PreguntaDeLaLabor) {
  const { enQue, tipoDeLaborId, destinoDelCosto } = edicion;
  if (!preguntar) return { destinoDelCosto };
  if (enlazadaCon !== null) return { destinoDelCosto: destinoDelCosto ?? ('comun_del_campo' as const) };
  if (enQue === 'no_es_del_campo') return { destinoDelCosto };
  if (enQue === 'animales') return { destinoDelCosto: 'produccion' as const };
  const comun = { destinoDelCosto: 'comun_del_campo' as const };
  return enQue === 'siembra' ? { ...comun, tipoDeLaborId } : comun;
}

export function datosDeLabor(edicion: EdicionDeLabor, pregunta: PreguntaDeLaLabor = SIN_PREGUNTA): DatosDeLabor {
  const { nombre, actividad, construccionOMejora, peligrosa } = edicion;
  return {
    nombre: nombre.trim(),
    actividad,
    construccionOMejora,
    peligrosa,
    ...destinoDe(edicion, pregunta),
  };
}
