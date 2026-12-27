import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { LineaDeMas } from '../../servicios/embargos-de-mas.tipos';
import {
  cuentasDe,
  datosDeDeMas,
  edicionDeDeMas,
  erroresDeDeMas,
  gruposPorCausa,
  lineasGuardadas,
  resumenDeDeMas,
  totalEntregadoDeMas,
} from './retenido-de-mas';

const linea = (cambios: Partial<LineaDeMas> = {}): LineaDeMas => ({
  lineaId: 'l1',
  periodoDesde: '2026-11-01',
  periodoHasta: '2026-11-30',
  fechaDeDevengo: '2026-11-30',
  causa: 'sobre_el_limite',
  impedimento: null,
  retenido: '2500.00',
  correcto: '2100.00',
  deMas: '400.00',
  devolvible: '400.00',
  entregadoDeMas: '0.00',
  ...cambios,
});

beforeEach(() => setActivePinia(createPinia()));

describe('lo retenido de más', () => {
  it('junta por causa lo que hoy se puede devolver y deja fuera lo frenado', () => {
    const grupos = gruposPorCausa([
      linea(),
      linea({ lineaId: 'l2', devolvible: '50.25' }),
      linea({ lineaId: 'l3', causa: 'error_de_registro', devolvible: '100.00' }),
      linea({ lineaId: 'l4', devolvible: '0.00', impedimento: 'otra_orden' }),
    ]);

    expect(grupos.map(({ causa, total }) => [causa, total])).toEqual([
      ['sobre_el_limite', '450.25'],
      ['error_de_registro', '100.00'],
    ]);
  });

  it('dice por qué algo está guardado', () => {
    const [guardada] = lineasGuardadas([linea({ impedimento: 'otra_orden', devolvible: '0.00' }), linea()]);

    expect(guardada?.porQue).toContain('Otra orden');
  });

  it('suma lo ya entregado de más y explica las cuentas', () => {
    expect(totalEntregadoDeMas([linea({ entregadoDeMas: '200.00' }), linea()])).toBe('200.00');
    expect(cuentasDe(linea())).toContain('lo correcto eran');
    expect(cuentasDe(linea({ correcto: null }))).not.toContain('correcto');
  });

  it('tras el cese pide el levantamiento, y el único ya viene elegido', () => {
    const sinNada = edicionDeDeMas('tras_el_cese', ['a', 'b']);
    expect(Object.keys(erroresDeDeMas(sinNada))).toEqual(['resolucionId', 'documentoDeRespaldo', 'motivo']);

    expect(edicionDeDeMas('tras_el_cese', ['a']).resolucionId).toBe('a');
    expect(edicionDeDeMas('sobre_el_limite', ['a']).resolucionId).toBeNull();
  });

  it('envía sin monto, que lo mide el servidor, y lo resume antes de pedirlo', () => {
    const edicion = { ...edicionDeDeMas('sobre_el_limite', []), documentoDeRespaldo: ' Oficio 1 ', motivo: ' m ' };

    expect(datosDeDeMas(edicion)).toEqual({
      causa: 'sobre_el_limite',
      resolucionId: null,
      documentoDeRespaldo: 'Oficio 1',
      motivo: 'm',
    });
    const [grupo] = gruposPorCausa([linea()]);
    expect(resumenDeDeMas(grupo!, 'Berta')).toMatch(/400\.00 a Berta, de 1 período/);
  });
});
