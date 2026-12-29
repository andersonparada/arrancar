import { describe, expect, it } from 'vitest';
import { PendientesDeDestajo } from './pendientes-de-destajo.js';
import type { DiaAnotado, PlanillaConDias } from './puertos/puertos-de-dias-comunes.js';

const anotado = (clase: string, mas: Partial<DiaAnotado> = {}) =>
  ({ trabajadorId: 'ana', nombre: 'Ana', fecha: '2026-12-24', clase, parteDelDia: null, ...mas }) as DiaAnotado;

async function pendientes(comunes: DiaAnotado[], montos: DiaAnotado[] = [], aprobada = false) {
  const consultas = {
    anotados: () => Promise.resolve(comunes),
    recargos: () => Promise.resolve([]),
    recargosComoMonto: () => Promise.resolve(montos),
  };
  const descanso = { descanso: 'mas_de_medio_dia' as const, jornada: 800, aDestajo: true };
  const descansos = { delDia: () => Promise.resolve(new Map([['ana', descanso as never]])) };
  const casos = new PendientesDeDestajo(consultas, descansos);
  return (await casos.de({ aprobada } as PlanillaConDias)).unidadesSinSeparar;
}

const unidades = anotado('unidades', { cantidad: '20' });

describe('unidades de un medio asueto por separar', () => {
  it('el medio día a jornal ya dice la mañana', async () => {
    const [dia] = await pendientes([anotado('dias', { cantidad: '0.50' }), unidades]);
    expect(dia!.mananaDicha).toBe(true);
    expect((await pendientes([unidades]))[0]!.mananaDicha).toBe(false);
  });

  it('un monto sin responder se pregunta; con «sí» queda resuelto y con «no» sigue la pregunta', async () => {
    const monto = (esRecargoDeLaTarde: boolean | null) => anotado('monto', { monto: '65', esRecargoDeLaTarde });
    expect((await pendientes([unidades], [monto(null)]))[0]!.montosSinResponder).toHaveLength(1);
    expect(await pendientes([unidades], [monto(true)])).toEqual([]);
    expect((await pendientes([unidades], [monto(false)]))[0]!.montosSinResponder).toEqual([]);
  });

  it('en una aprobada con un monto que nadie respondió no se avisa: pudo ser el recargo', async () => {
    const monto = anotado('monto', { monto: '65', esRecargoDeLaTarde: null });
    expect(await pendientes([unidades], [monto], true)).toEqual([]);
  });
});
