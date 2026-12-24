/** El caporal anota cada día, como en el campo. */
import { randomUUID } from 'node:crypto';
import type { Hecho as HechoDeDemo } from '../comunes.js';
import { diasDeCuadrilla, type DiaDeCuadrilla, type TarjetaDelDia } from './dias.js';
import type { Finca } from './finca.js';
import type { PlanDeLaFinca } from './plan.js';

const refDe = (posicion: number): string => `p${posicion}`;

function tarjeta(finca: Finca, { labor, lote, personas, cantidades, horas }: TarjetaDelDia, orden: number) {
  return {
    formaDeLaborId: finca.cuadrilla.formas.get(labor),
    orden,
    lugar: { cicloId: finca.ciclos.get(lote), lugares: [] },
    renglones: personas.map((posicion, i) => ({
      persona: refDe(posicion),
      ...(cantidades ? { cantidad: String(cantidades[i]) } : {}),
      ...(horas ? { horas: String(horas) } : {}),
    })),
  };
}

async function anotar(finca: Finca, { fecha, medioDia, tarjetas }: DiaDeCuadrilla): Promise<void> {
  const personas = finca.cuadrilla.jornaleros.map((trabajadorId, i) => ({
    ...{ ref: refDe(i), trabajadorId, situacion: 'presente', medioDia },
    // El medio día del 24 y del 31 es lo acordado: la tarde ya la paga el asueto.
    causaDelDiaIncompleto: medioDia ? 'acordado' : null,
  }));
  await finca.actores.caporal.post('/api/planilla/dias-de-cuadrilla', {
    ...{ claveDeIdempotencia: randomUUID(), cuadrillaId: finca.cuadrilla.cuadrillaId },
    ...{ localidadId: finca.localidadId, fecha, personas },
    tarjetas: tarjetas.map((una, i) => tarjeta(finca, una, i + 1)),
  });
}

export const hechosDeLaCuadrilla = (plan: PlanDeLaFinca): HechoDeDemo<Finca>[] =>
  diasDeCuadrilla(plan).map((dia) => ({ fecha: dia.fecha, hacer: (finca) => anotar(finca, dia) }));
