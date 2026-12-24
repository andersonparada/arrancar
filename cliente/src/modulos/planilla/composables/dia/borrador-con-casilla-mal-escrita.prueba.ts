import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { computed, effectScope, nextTick, ref } from 'vue';
import { createPinia, setActivePinia } from 'pinia';
import { usarErrorDeNumero } from '@/modulos/core/composables/usar-numero-escrito';
import { apiDiasDeCuadrilla } from '../../servicios/dias-de-cuadrilla.api';
import type { ContenidoDelDia } from '../../servicios/dias-de-cuadrilla.tipos';
import * as edicion from './edicion-del-dia';
import { errorDeLaCasilla } from './numeros-del-dia';
import { CORTE, pantallaDePrueba } from './pantalla-de-prueba.soporte';
import { porId } from './reglas-del-dia';
import { usarBorradorDelDia } from './usar-borrador-del-dia';

let ambito = effectScope();
const enviado = vi.fn((_url: string, _peticion: RequestInit) =>
  Promise.resolve(new Response(JSON.stringify({ guardadoEn: '2027-01-12T15:00:00Z' }))),
);

beforeEach(() => {
  setActivePinia(createPinia());
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.stubGlobal('fetch', enviado);
  enviado.mockClear();
  ambito = effectScope();
});
afterEach(() => {
  ambito.stop();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** El día abierto, con la casilla de una persona mal escrita a la vista y lo de otra bien. */
async function diaConUnaCasillaMalEscrita(cifra: string) {
  const estado = {
    pantalla: ref(null as ReturnType<typeof pantallaDePrueba> | null),
    dia: ref(edicion.diaVacio()),
    formas: computed(() => porId([CORTE])),
  };
  const borrador = ambito.run(() => usarBorradorDelDia(estado))!;
  estado.dia.value = edicion.diaPropuesto(pantallaDePrueba());
  estado.pantalla.value = pantallaDePrueba();
  await nextTick();
  const [mala, buena] = estado.dia.value.personas;
  mala!.horasExtra = cifra;
  buena!.horasExtra = '2';
  ambito.run(() =>
    usarErrorDeNumero(
      () => cifra,
      () => 'Horas extra',
      errorDeLaCasilla,
    ),
  );
  return { borrador, mala: mala!.ref, buena: buena!.ref };
}

describe('el borrador con una casilla mal escrita', () => {
  it.each(['0', '-5', '1.234', '1,5'])('con «%s» se envía: esa cifra vacía y lo demás completo', async (cifra) => {
    const { borrador, mala, buena } = await diaConUnaCasillaMalEscrita(cifra);

    await expect(borrador.guardarAhora()).resolves.toBe(true);

    expect(borrador.sinGuardar.value).toBe(false);
    const [, peticion] = enviado.mock.calls[0]!;
    const { contenido } = JSON.parse(peticion.body as string) as { contenido: ContenidoDelDia };
    const horas = new Map(contenido.personas.map((p) => [p.ref, p.horasExtra]));
    expect([horas.get(mala), horas.get(buena)]).toEqual([null, '2']);
  });

  it('guardar el día sigue impedido', async () => {
    await diaConUnaCasillaMalEscrita('-5');

    await expect(apiDiasDeCuadrilla.guardar({} as never)).rejects.toMatchObject({ codigo: 'numero_mal_escrito' });
    expect(enviado).not.toHaveBeenCalled();
  });
});
