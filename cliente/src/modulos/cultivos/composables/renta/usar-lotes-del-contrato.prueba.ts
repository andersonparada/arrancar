import { describe, expect, it } from 'vitest';
import type { LoteDeContrato } from '../../servicios/contratos-en-especie.api';
import { usarLotesDelContrato } from './usar-lotes-del-contrato';

const lote = (parcelaId: string) => ({ parcelaId }) as LoteDeContrato;

describe('los lotes del contrato', () => {
  it('si fallan lo dice, y al volver a pedirlos los trae', async () => {
    let falla = true;
    const { lotes, estado, cargar } = usarLotesDelContrato(async () => {
      if (falla) throw new Error('sin señal');
      return [lote('l1')];
    });

    await cargar('c');
    expect([estado.value, lotes.value]).toEqual(['fallo', []]);

    falla = false;
    const otraVez = cargar('c');
    expect(estado.value).toBe('cargando');
    await otraVez;
    expect([estado.value, lotes.value]).toEqual(['listo', [lote('l1')]]);
  });

  it('una respuesta atrasada de otro contrato no pisa la del último', async () => {
    let soltar: (lotes: LoteDeContrato[]) => void = () => undefined;
    const { lotes, cargar } = usarLotesDelContrato((id) =>
      id === 'viejo' ? new Promise((resolver) => (soltar = resolver)) : Promise.resolve([lote('nuevo')]),
    );

    const atrasada = cargar('viejo');
    await cargar('nuevo');
    soltar([lote('viejo')]);
    await atrasada;

    expect(lotes.value).toEqual([lote('nuevo')]);
  });
});
