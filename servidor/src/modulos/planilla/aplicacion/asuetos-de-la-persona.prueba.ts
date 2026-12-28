import { describe, expect, it } from 'vitest';
import { CONDICION_DE_JORNAL, tramoDe } from '../dominio/calculo/entrada-de-ejemplo.soporte.js';
import type { AsuetoDePlanilla } from '../dominio/asuetos-de-planilla.js';
import { asuetosConMinimo, conLosDiasPrevios } from './asuetos-de-la-persona.js';
import type { PersonaParaCalcular } from './puertos/puertos-de-calculo.js';

const PERIODO = { desde: '2027-01-01', hasta: '2027-01-15' };
const deLey = (fecha: string): AsuetoDePlanilla => ({
  fecha,
  nombre: 'Asueto',
  medioDia: false,
  aplicaA: 'todos',
  origen: 'ley',
});
const persona = {
  localidadId: 'finca',
  departamentoCodigo: '05',
  tramos: [tramoDe(PERIODO, CONDICION_DE_JORNAL, [])],
  trabajador: { esMadre: false },
} as unknown as PersonaParaCalcular;

describe('asuetos de la persona con el mínimo de su fecha (PL-DESC-a)', () => {
  it('lee desde los mismos 14 días antes del período que las novedades, también del año anterior', () => {
    expect(conLosDiasPrevios(PERIODO)).toEqual({ desde: '2026-12-18', hasta: '2027-01-15' });
  });

  it('trae el asueto de los días previos y pone a cada uno el mínimo de su fecha', async () => {
    const pedidos: unknown[] = [];
    const minimos = {
      de: (pedido: { fecha: string }) => {
        pedidos.push(pedido);
        return Promise.resolve(pedido.fecha.startsWith('2027') ? { diario: 12_636, mensual: 0 } : null);
      },
    };
    const asuetos = await asuetosConMinimo(persona, {
      deLey: [deLey('2026-12-25'), deLey('2026-12-31'), deLey('2027-01-01')],
      fiestas: [],
      deLaEmpresa: [],
      periodo: PERIODO,
      minimos,
    });

    expect(asuetos.map(({ fecha, minimoDiario }) => [fecha, minimoDiario])).toEqual([
      ['2026-12-25', null],
      ['2026-12-31', null],
      ['2027-01-01', 12_636],
    ]);
    expect(pedidos[0]).toEqual({ actividad: 'no_agricola', departamento: '05', fecha: '2026-12-25' });
  });
});
