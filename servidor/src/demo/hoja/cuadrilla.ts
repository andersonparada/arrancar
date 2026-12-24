/**
 * El momento de «El día de la cuadrilla»: lo que la pantalla propone hoy, leído con el caporal, y lo que debe quedar,
 * primero quitando del tabaco y después agregando al corte.
 */
import type { ClienteDeDemo } from '../cliente.js';
import { FIESTAS_DE_LA_FINCA, jornadaDe } from '../calendario.js';
import { CAJAS_DE_UN_CORTE } from '../finca/datos.js';
import { CAJAS_POR_CORTADOR, horasDeRiego } from '../finca/dias.js';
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

const tarjetaEnTexto = (cuantos: number, labor: string, lote: string): string => `${cuantos} en ${labor} (${lote})`;

/** Quienes quedan anotados en esa siembra: los propuestos menos los que se pasan al corte de papaya. */
export function quedanEn({ tarjetas }: Propuesta, lote: string): number {
  const propuestos = tarjetas.filter((una) => una.lote === lote).flatMap(({ personas }) => personas);
  const corte = new Set(cortadores());
  return propuestos.filter((nombre) => !corte.has(nombre)).length;
}

/** La pantalla propone las labores por hora sin horas, y sin ellas no deja guardar. */
function pasosFinales({ tarjetas }: Propuesta, dia: string): string {
  const porHora = tarjetas.filter((una) => una.porHora).map(({ labor }) => labor);
  return porHora.length > 0
    ? `3) Poner ${horasDeRiego(dia)} horas a ${porHora.join(' y a ')} y «Guardar»`
    : '3) «Guardar»';
}

/** Las líneas del minuto 1 a 6. La primera labor propuesta es la del tabaco, de la que salen los del corte. */
export function lineasDeLaCuadrilla(propuesta: Propuesta, dia: string): string[] {
  const { personas, tarjetas } = propuesta;
  const corte = cortadores();
  const [tabaco, ...otras] = tarjetas;
  if (!tabaco) return ['La pantalla no propone ninguna labor: se anota a mano'];
  const quedan = [
    tarjetaEnTexto(tabaco.personas.length - corte.length, tabaco.labor, tabaco.lote),
    ...otras.map((una) => tarjetaEnTexto(una.personas.length, una.labor, una.lote)),
    tarjetaEnTexto(corte.length, 'Corte de papaya', 'P-1'),
  ];
  const cajas = corte.map((nombre, i) => `${nombre} ${CAJAS_POR_CORTADOR[i]}`).join(', ');
  return [
    ...(jornadaDe(dia, FIESTAS_DE_LA_FINCA) === 'completa'
      ? []
      : ['AVISO: hoy no es día completo de trabajo en el campo']),
    `Propone: ${personas} personas; ${tarjetas.map((una) => tarjetaEnTexto(una.personas.length, una.labor, una.lote)).join(', ')}`,
    `1) Quitar de ${tabaco.labor} a ${corte.join(', ')}`,
    `2) Agregar Corte de papaya en P-1 con ellos, en cajas: ${cajas}`,
    pasosFinales(propuesta, dia),
    `Debe quedar: ${quedan.join(', ')}; ${CAJAS_DE_UN_CORTE} cajas`,
  ];
}
