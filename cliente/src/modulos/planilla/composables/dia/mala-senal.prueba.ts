import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { computed, effectScope, nextTick, ref } from 'vue';
import { createPinia, setActivePinia } from 'pinia';
import { clienteHttp } from '@/modulos/core/servicios/cliente-http';
import { apiDiasDeCuadrilla, LIMITE_DE_APOYO_MS, LIMITE_DEL_DIA_MS } from '../../servicios/dias-de-cuadrilla.api';
import * as edicion from './edicion-del-dia';
import { CORTE, pantallaDePrueba } from './pantalla-de-prueba.soporte';
import { porId } from './reglas-del-dia';
import { usarBorradorDelDia } from './usar-borrador-del-dia';

let ambito = effectScope();

beforeEach(() => {
  setActivePinia(createPinia());
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  ambito = effectScope();
});
afterEach(() => {
  ambito.stop();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('con mala señal', () => {
  it('el día, la corrección, el borrador y los parecidos tienen límite de tiempo', () => {
    const crear = vi.spyOn(clienteHttp, 'crear').mockResolvedValue({});
    const reemplazar = vi.spyOn(clienteHttp, 'reemplazar').mockResolvedValue({});
    const consulta = { cuadrillaId: 'c', localidadId: 'f', fecha: '2027-01-12' };

    void apiDiasDeCuadrilla.guardar({} as never);
    void apiDiasDeCuadrilla.corregir('d', {} as never);
    void apiDiasDeCuadrilla.guardarBorrador(consulta, {} as never);
    void apiDiasDeCuadrilla.posiblesDuplicados([]);

    const limites = [...crear.mock.calls, ...reemplazar.mock.calls].map((llamada) => llamada[2]?.limiteMs);
    expect(limites).toEqual([LIMITE_DEL_DIA_MS, LIMITE_DE_APOYO_MS, LIMITE_DEL_DIA_MS, LIMITE_DE_APOYO_MS]);
  });

  it('un borrador que no contesta no detiene el guardado del día', async () => {
    vi.useFakeTimers();
    vi.spyOn(apiDiasDeCuadrilla, 'guardarBorrador').mockImplementation(() => new Promise(() => undefined));
    const estado = {
      pantalla: ref(null as ReturnType<typeof pantallaDePrueba> | null),
      dia: ref(edicion.diaVacio()),
      formas: computed(() => porId([CORTE])),
    };
    const borrador = ambito.run(() => usarBorradorDelDia(estado))!;
    estado.dia.value = edicion.diaPropuesto(pantallaDePrueba());
    estado.pantalla.value = pantallaDePrueba();
    await nextTick();
    estado.dia.value.tarjetas[0]!.dondeTexto = 'Lote 9';
    let listo = false;

    void borrador.apagar().then(() => (listo = true));
    await vi.advanceTimersByTimeAsync(LIMITE_DE_APOYO_MS);

    expect(listo).toBe(true);
  });
});
