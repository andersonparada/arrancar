import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h, ref } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { usarSesion } from '../../almacenes/sesion';
import CampoDeNivel from '../../componentes/configuracion/CampoDeNivel.vue';
import type { VariableConfiguracion } from '../../servicios/configuracion.api';
import { usarCambiosDeConfiguracion } from './usar-cambios-de-configuracion';

const variable: VariableConfiguracion = {
  clave: 'bancos.aprobaciones.cheques',
  descripcion: 'Cheques',
  niveles: ['empresa'],
  control: { tipo: 'si_no' },
  auditada: true,
  efectivo: true,
  origen: 'empresa',
  predeterminado: false,
  valores: { empresa: true },
};

const esperar = () => new Promise((resolver) => setTimeout(resolver, 0));

describe('usarCambiosDeConfiguracion mientras guarda', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('un segundo clic no envía nada hasta que la pantalla muestra el valor nuevo', async () => {
    let mostrar!: () => void;
    const recargar = vi.fn(() => new Promise<void>((resolver) => (mostrar = resolver)));
    const api = { establecer: vi.fn(() => Promise.resolve()), restablecer: vi.fn(() => Promise.resolve()) };
    usarSesion().cargar = vi.fn(() => Promise.resolve());
    const { guardando, guardar, restablecer } = usarCambiosDeConfiguracion(ref({}), recargar, api as never);

    const primero = guardar(variable, 'empresa');
    await guardar(variable, 'empresa');
    await esperar();
    await restablecer(variable, 'empresa');

    expect(guardando.value).toBe(true);
    expect(api.establecer).toHaveBeenCalledTimes(1);
    expect(api.restablecer).not.toHaveBeenCalled();
    mostrar();
    await primero;
    expect(guardando.value).toBe(false);
  });

  it('si el servidor rechaza, se puede volver a intentar', async () => {
    const api = { establecer: vi.fn(() => Promise.reject(new Error('No'))), restablecer: vi.fn() };
    const { guardando, guardar } = usarCambiosDeConfiguracion(ref({}), vi.fn(), api as never);

    await guardar(variable, 'empresa');

    expect(guardando.value).toBe(false);
  });
});

describe('los botones de un nivel', () => {
  const botones = async (ocupado: boolean) => {
    const props = { variable, nivel: 'empresa' as const, modelValue: false, ocupado };
    const html = await renderToString(createSSRApp({ render: () => h(CampoDeNivel, props) }).use(createPinia()));
    const deAccion = html.match(/<button[^>]*aria-label="(?:Guardar|Quitar)[^>]*>/g) ?? [];
    return deAccion.map((boton) => / disabled[ =>]/.test(boton));
  };

  it('guardar y volver a heredar quedan bloqueados mientras se guarda', async () => {
    expect(await botones(true)).toEqual([true, true]);
    expect(await botones(false)).toEqual([false, false]);
  });
});
