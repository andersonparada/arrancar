import { effectScope, nextTick, ref } from 'vue';
import { describe, expect, it, vi } from 'vitest';
import type { InicioContable } from '../servicios/inicio.api';

const cargaCerrada = vi.hoisted(() => ({ valor: false }));

vi.mock('@/modulos/core/almacenes/sesion', () => ({
  usarSesion: () => ({ empresa: { id: 'e1' }, puede: () => true }),
}));
vi.mock('@/modulos/core/almacenes/avisos', () => ({ usarAvisos: () => ({}) }));
vi.mock('../servicios/enlaces.api', () => ({ apiEnlaces: { listar: async () => [] } }));
vi.mock('../servicios/inicio.api', () => ({
  apiInicio: {
    cargaInicialCerrada: async () => cargaCerrada.valor,
    vistaPrevia: async () => null,
  },
}));

import { usarAperturas } from './usar-aperturas';

async function armarComposable(cerrada: boolean) {
  cargaCerrada.valor = cerrada;
  const inicio = ref({ fecha: '2026-02-01', iniciadaEn: null } as InicioContable);
  const alcance = effectScope();
  const resultado = alcance.run(() =>
    usarAperturas({ fecha: () => '2026-02-01', motivo: ref('') }, inicio, async () => {}),
  )!;
  await vi.waitFor(() => expect(resultado.esperaLaCarga.value).toBe(!cerrada));
  await nextTick();
  return resultado;
}

describe('usarAperturas', () => {
  it('con la carga inicial abierta no ofrece armar y explica la espera', async () => {
    const r = await armarComposable(false);
    expect(r.puedeArmar.value).toBe(false);
    expect(r.esperaLaCarga.value).toBe(true);
  });

  it('con la carga inicial cerrada ofrece armar', async () => {
    const r = await armarComposable(true);
    expect(r.puedeArmar.value).toBe(true);
    expect(r.esperaLaCarga.value).toBe(false);
  });
});
