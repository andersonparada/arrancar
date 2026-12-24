import { createPinia, setActivePinia } from 'pinia';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';
import SaldoTranscrito from './SaldoTranscrito.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { avisar, montarCampo, teclear, type CampoFalso } from '@/modulos/core/componentes/campo.soporte';
import { primerNumeroMalEscrito } from '@/modulos/core/utilidades/numeros-mal-escritos';
import type { Conciliacion } from '../../servicios/conciliaciones.api';

const conciliacion = {
  estado: 'en_proceso',
  saldoEstadoDeCuenta: null,
  saldoQueDebeMostrarElEstadoDeCuenta: '1250.50',
} as Conciliacion;

beforeAll(() => vi.stubGlobal('document', { activeElement: null }));
afterAll(() => vi.unstubAllGlobals());

describe('saldo transcrito del estado de cuenta', () => {
  it.each(['1250,50', '1,5', '10,00.5'])('«%s» se explica bajo el campo y no deja enviar', async (escrito) => {
    setActivePinia(createPinia());
    usarSesion().puede = () => true;
    const [campo] = montarCampo({ render: () => h(SaldoTranscrito, { conciliacion }) });
    avisar(campo!, 'focus');
    teclear(campo!, escrito);
    await nextTick();
    avisar(campo!, 'blur');
    await nextTick();
    expect(primerNumeroMalEscrito()).toMatch(/Saldo final que muestra el banco.*la coma solo separa miles/);
    teclear(campo!, '1,250.50');
    await nextTick();
    expect(primerNumeroMalEscrito()).toBeNull();
  });

  it('el aviso se quita en cuanto se corrige, sin salir del campo', async () => {
    setActivePinia(createPinia());
    usarSesion().puede = () => true;
    const formularios: CampoFalso[] = [];
    const [campo] = montarCampo({ render: () => h(SaldoTranscrito, { conciliacion }) }, formularios);
    teclear(campo!, '100.555');
    for (const oyente of formularios[0]!.oyentes.submit ?? []) oyente({ preventDefault: () => undefined });
    await nextTick();
    expect(campo!.invalido).toBe(true);
    avisar(campo!, 'focus');
    teclear(campo!, '100.55');
    await nextTick();
    expect(campo!.invalido).toBe(false);
  });
});
