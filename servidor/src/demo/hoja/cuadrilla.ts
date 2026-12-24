/**
 * El momento de «El día de la cuadrilla»: lo que la pantalla propone hoy, leído con el caporal, y lo que debe quedar,
 * primero quitando del tabaco y después agregando al corte.
 */
import type { ClienteDeDemo } from '../cliente.js';
import { CAJAS_POR_CORTADOR } from '../finca/dias.js';
import { PRIMERA_PERSONA } from '../finca/personal.js';
import { personaDeDemo } from '../identidades.js';

const RUTA = '/api/planilla/dias-de-cuadrilla';

export interface Propuesta {
  personas: number;
  /** Una tarjeta por labor propuesta, con quiénes van. */
  tarjetas: { labor: string; lote: string; personas: string[]; porHora: boolean }[];
}

export interface Pantalla {
  personas: { trabajadorId: string; nombre: string; presente: boolean }[];
  tarjetas: { formaDeLaborId: string; lugar?: { cicloId: string }; personas: string[] }[];
  formas: { formaDeLaborId: string; labor: string; forma: string }[];
}

export interface Cuadrilla {
  id: string;
  localidadId: string;
}

export async function pantallaDe(caporal: ClienteDeDemo, dia: string): Promise<Pantalla & { cuadrilla: Cuadrilla }> {
  const [cuadrilla] = await caporal.get<Cuadrilla[]>(`${RUTA}/cuadrillas`);
  const { id, localidadId } = cuadrilla!;
  const pantalla = await caporal.get<Pantalla>(
    `${RUTA}/pantalla?cuadrillaId=${id}&localidadId=${localidadId}&fecha=${dia}`,
  );
  return { ...pantalla, cuadrilla: cuadrilla! };
}

export async function propuestaDeLaCuadrilla(
  { caporal, duena }: { caporal: ClienteDeDemo; duena: ClienteDeDemo },
  dia: string,
): Promise<Propuesta> {
  const pantalla = await pantallaDe(caporal, dia);
  const ciclos = await duena.get<{ id: string; codigo: string }[]>('/api/cultivos/ciclos');
  const nombres = new Map(pantalla.personas.map(({ trabajadorId, nombre }) => [trabajadorId, nombre]));
  return {
    personas: pantalla.personas.filter(({ presente }) => presente).length,
    tarjetas: pantalla.tarjetas.map(({ formaDeLaborId, lugar, personas }) => {
      const { labor, forma } = pantalla.formas.find((una) => una.formaDeLaborId === formaDeLaborId)!;
      return {
        ...{ labor, porHora: forma === 'hora' },
        lote: ciclos.find(({ id }) => id === lugar?.cicloId)?.codigo ?? 'sin siembra',
        personas: personas.map((id) => nombres.get(id)!),
      };
    }),
  };
}

/** Los cuatro que cortan la papaya: las cuatro primeras fichas de la finca. */
export const cortadores = (): string[] =>
  CAJAS_POR_CORTADOR.map((_, i) => {
    const { nombres, apellidos } = personaDeDemo(PRIMERA_PERSONA + i);
    return `${nombres} ${apellidos}`;
  });

/** Quienes quedan anotados en esa siembra (los propuestos menos los que se pasan al corte), por día y por hora. */
export function quedanEn({ tarjetas }: Propuesta, lote: string): { porDia: number; porHora: number } {
  const corte = new Set(cortadores());
  const cuantos = (porHora: boolean) =>
    tarjetas
      .filter((una) => una.lote === lote && una.porHora === porHora)
      .flatMap(({ personas }) => personas)
      .filter((nombre) => !corte.has(nombre)).length;
  return { porDia: cuantos(false), porHora: cuantos(true) };
}
