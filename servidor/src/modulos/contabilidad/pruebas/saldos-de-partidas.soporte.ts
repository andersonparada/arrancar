/** Lo que quedó en cada cuenta con las partidas automáticas contabilizadas (las reversas incluidas). */
import type { armarEscenarioDeHechos } from './escenario-de-hechos.soporte.js';

type Escenario = Awaited<ReturnType<typeof armarEscenarioDeHechos>>;

const vigentes = (e: Escenario) => e.partidasAutomaticas().filter((p) => p.instantanea().estado === 'contabilizada');

/** Debe menos Haber por cuenta; sin las que quedan en cero. `ejercicio` limita a las partidas de ese año. */
export function saldosDe(e: Escenario, ejercicio?: number): Record<string, number> {
  const netos = new Map<string, number>();
  for (const partida of vigentes(e).filter((p) => !ejercicio || p.ejercicio === ejercicio))
    for (const { cuentaId, debe, haber } of partida.lineas)
      netos.set(cuentaId, (netos.get(cuentaId) ?? 0) + debe - haber);
  return Object.fromEntries([...netos].filter(([, neto]) => neto !== 0));
}

/** El saldo de una cuenta, cero incluido. */
export const saldoDe = (e: Escenario, cuentaId: string, ejercicio?: number): number =>
  saldosDe(e, ejercicio)[cuentaId] ?? 0;
