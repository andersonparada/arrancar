import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { computed, effectScope, nextTick, ref } from 'vue';
import { createPinia, setActivePinia } from 'pinia';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { apiDiasDeCuadrilla } from '../../servicios/dias-de-cuadrilla.api';
import type { DiaGuardado } from '../../servicios/dias-de-cuadrilla.tipos';
import { diaGuardadoDePrueba } from './dia-guardado.soporte';
import { diaGuardadoEnEdicion } from './dia-guardado';
import * as edicion from './edicion-del-dia';
import { CORTE, pantallaDePrueba } from './pantalla-de-prueba.soporte';
import { porId } from './reglas-del-dia';
import { usarEnvioDelDia } from './usar-envio-del-dia';

const borrador = { apagar: () => Promise.resolve(), encender: () => undefined, darPorGuardado: () => undefined };
const alDia = () => new Promise((listo) => setTimeout(listo, 0));
const bien = { diaId: 'dia', version: 4, avisos: [] };
let ambito = effectScope();

beforeEach(() => {
  setActivePinia(createPinia());
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  ambito = effectScope();
});
afterEach(() => {
  ambito.stop();
  vi.restoreAllMocks();
});

async function abrir(guardado: DiaGuardado | null = null) {
  const pantalla = { ...pantallaDePrueba(), diaId: guardado?.id ?? null };
  const estado = {
    pantalla: ref(null as typeof pantalla | null),
    dia: ref(edicion.diaVacio()),
    formas: computed(() => porId([CORTE])),
    guardado: ref(guardado),
  };
  const envio = ambito.run(() => usarEnvioDelDia(estado, borrador))!;
  estado.dia.value = guardado ? diaGuardadoEnEdicion(pantalla, guardado) : edicion.diaPropuesto(pantalla);
  estado.pantalla.value = pantalla;
  await alDia();
  return { estado, envio };
}

describe('el reintento', () => {
  it('lleva la misma clave, sin duplicar; si se cambia algo, una nueva', async () => {
    const guardar = vi
      .spyOn(apiDiasDeCuadrilla, 'guardar')
      .mockRejectedValue(new ErrorApi(0, { codigo: 'sin_conexion', mensaje: 'Sin conexión' }));
    const { estado, envio } = await abrir();

    await envio.guardar();
    expect(envio.fallo.value?.tipo).toBe('reintentar');
    await envio.guardar();
    estado.dia.value.tarjetas[0]!.dondeTexto = 'Lote 9';
    await nextTick();
    await envio.guardar();

    const claves = guardar.mock.calls.map(([dia]) => dia.claveDeIdempotencia);
    expect(claves[0]).toBe(claves[1]);
    expect(claves[2]).not.toBe(claves[0]);
  });

  it('al guardar, la semana marca el día', async () => {
    vi.spyOn(apiDiasDeCuadrilla, 'guardar').mockResolvedValue(bien);
    const { estado, envio } = await abrir();

    await envio.guardar();

    expect(estado.pantalla.value!.semana.at(-1)).toEqual({ fecha: '2027-01-12', diaId: 'dia' });
    expect(envio.fallo.value).toBeNull();
  });
});

describe('corregir un día', () => {
  it('manda la versión y, cuando el servidor lo pide, el motivo', async () => {
    const corregir = vi
      .spyOn(apiDiasDeCuadrilla, 'corregir')
      .mockRejectedValueOnce(
        new ErrorApi(409, { codigo: 'motivo_de_correccion_requerido', mensaje: 'Escriba por qué.' }),
      );
    corregir.mockResolvedValue(bien);
    const { envio } = await abrir(diaGuardadoDePrueba());

    await envio.guardar();
    expect(envio.pideMotivo.value).toBe(true);
    expect(envio.impide.value).toContain('motivo');
    envio.motivo.value = 'La cuenta estaba mal';
    await envio.guardar();

    expect(corregir).toHaveBeenLastCalledWith(
      'dia',
      expect.objectContaining({ version: 3, motivo: 'La cuenta estaba mal' }),
    );
    expect(corregir.mock.calls[1]![1]).not.toHaveProperty('cuadrillaId');
    expect(envio.resultado.value?.correccion).toBe(true);
  });
});
