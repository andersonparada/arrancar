import { createPinia, setActivePinia } from 'pinia';
import { effectScope, ref } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiEjercicios, type CierreDelAnio, type RevisionDelAnio } from '../servicios/ejercicios.api';
import { apiPeriodos, type EstadoDeLosPeriodos } from '../servicios/periodos.api';
import { usarCierreDelAnio } from './usar-cierre-del-anio';

const PROPUESTO = 'No se registró el impuesto.';
let exigen: number[] = [];
let cerrados: number[] = [];

const revision = (ejercicio: number) =>
  ({
    ejercicio,
    faltantes: [],
    hallazgos: exigen.includes(ejercicio)
      ? [{ codigo: 'utilidad_sin_isr', nivel: 'pide_motivo', mensaje: 'x', motivoPropuesto: PROPUESTO }]
      : [],
    cifras: [],
    partidas: [],
    destino: null,
    tipoDePersona: null,
    enCapital: null,
    huella: `h${ejercicio}`,
    exigeMotivo: exigen.includes(ejercicio),
    puedeCerrar: true,
  }) as RevisionDelAnio;

const alcance = effectScope();

async function abrir(anio: number) {
  const ejercicio = ref(anio);
  const p = alcance.run(() => usarCierreDelAnio(ejercicio))!;
  await vi.waitFor(() => expect(p.cargando.value).toBe(false));
  return { ejercicio, p };
}

async function irA(pantalla: Awaited<ReturnType<typeof abrir>>, anio: number) {
  pantalla.ejercicio.value = anio;
  await vi.waitFor(() => expect(pantalla.p.revision.value?.ejercicio).toBe(anio));
}

beforeEach(() => {
  setActivePinia(createPinia());
  [exigen, cerrados] = [[2027], []];
  vi.spyOn(usarSesion(), 'puede').mockReturnValue(true);
  vi.spyOn(usarAvisos(), 'confirmar').mockResolvedValue(true);
  vi.spyOn(usarAvisos(), 'exito').mockImplementation(() => undefined);
  vi.spyOn(apiPeriodos, 'estado').mockResolvedValue({ periodos: [] } as unknown as EstadoDeLosPeriodos);
  vi.spyOn(apiEjercicios, 'cierre').mockImplementation(
    async (ejercicio) => ({ ejercicio, cerrado: cerrados.includes(ejercicio) }) as CierreDelAnio,
  );
  vi.spyOn(apiEjercicios, 'revisar').mockImplementation(async (ejercicio) => revision(ejercicio));
});

afterEach(() => vi.restoreAllMocks());

describe('una revisión que llega tarde', () => {
  it('no queda bajo el título de otro año', async () => {
    let soltar: () => void = () => undefined;
    vi.spyOn(apiEjercicios, 'revisar').mockImplementation(async (anio) => {
      if (anio === 2027) await new Promise<void>((resolver) => (soltar = resolver));
      return revision(anio);
    });
    const ejercicio = ref(2027);
    const p = alcance.run(() => usarCierreDelAnio(ejercicio))!;
    await vi.waitFor(() => expect(apiEjercicios.revisar).toHaveBeenCalledWith(2027));
    await irA({ ejercicio, p }, 2026);

    soltar();
    await new Promise((resolver) => setTimeout(resolver));

    expect(p.revision.value?.ejercicio).toBe(2026);
    expect(p.cargando.value).toBe(false);
  });
});

describe('el motivo del cierre del año', () => {
  it('no pasa de un año a otro: cada año propone el suyo o ninguno', async () => {
    const pantalla = await abrir(2027);
    expect(pantalla.p.motivo.value).toBe(PROPUESTO);
    await irA(pantalla, 2026);
    expect(pantalla.p.motivo.value).toBe('');
    pantalla.p.motivo.value = 'escrito en 2026';
    await irA(pantalla, 2027);
    expect(pantalla.p.motivo.value).toBe(PROPUESTO);
  });

  it('si al volver a revisar ya no se pide, no se manda', async () => {
    const cerrar = vi.spyOn(apiEjercicios, 'cerrar').mockResolvedValue({});
    const { p } = await abrir(2027);
    exigen = [];
    await p.cargar();
    await p.cerrar();
    expect(cerrar).toHaveBeenCalledWith(2027, { huella: 'h2027' });
  });

  it('se manda cuando la revisión lo pide y se limpia al cerrar', async () => {
    const cerrar = vi.spyOn(apiEjercicios, 'cerrar').mockImplementation(async () => cerrados.push(2027));
    const { p } = await abrir(2027);
    await p.cerrar();
    expect(cerrar).toHaveBeenCalledWith(2027, { huella: 'h2027', motivo: PROPUESTO });
    expect(p.motivo.value).toBe('');
  });

  it('al reabrir no reaparece el texto de antes', async () => {
    vi.spyOn(apiEjercicios, 'reabrir').mockResolvedValue({ reversasEnAjustes: [] });
    const { p } = await abrir(2027);
    p.motivo.value = 'texto viejo';
    p.reapertura.pedir();
    p.reapertura.motivo.value = 'corregir';
    await p.reapertura.guardar();
    expect(p.motivo.value).toBe(PROPUESTO);
  });
});
