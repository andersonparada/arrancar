import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import type { GrupoDeLaGuia } from '../ayuda/juntar-pasos';
import { ESTADO_INICIAL_DE_LA_GUIA } from '../ayuda/estado-de-la-guia';
import { almacenEnMemoria, avanceDePrueba, resumenDePrueba } from './guia-de-inicio.soporte';

vi.mock('vue', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  onMounted: (alMontar: () => void) => alMontar(),
}));
vi.mock('../almacenes/avisos', () => ({ usarAvisos: () => ({ error: vi.fn() }) }));
const avance = vi.hoisted(() => vi.fn());
const obtenerSesion = vi.hoisted(() => vi.fn());
vi.mock('../servicios/puesta-en-marcha.api', () => ({ apiPuestaEnMarcha: { avance } }));
vi.mock('../servicios/sesion.api', () => ({ apiSesion: { obtener: obtenerSesion } }));

const { usarPrimerosPasos, repartirGrupos } = await import('./usar-primeros-pasos');
const { usarSesion } = await import('../almacenes/sesion');
const { usarGuiaDeInicio } = await import('../almacenes/guia-de-inicio');
const CLAVE = 'arrancar.guia.u1.e1';

async function abrir(resumen = resumenDePrueba()) {
  obtenerSesion.mockResolvedValue(resumen);
  await usarSesion().cargar();
  const guia = usarPrimerosPasos();
  await vi.waitFor(() => expect(guia).toBeDefined());
  await new Promise((r) => setTimeout(r, 0));
  return guia;
}

describe('usarPrimerosPasos', () => {
  let almacen: ReturnType<typeof almacenEnMemoria>;

  beforeEach(() => {
    almacen = almacenEnMemoria();
    vi.stubGlobal('localStorage', almacen);
    setActivePinia(createPinia());
    avance.mockReset().mockResolvedValue(avanceDePrueba);
  });

  it('con la guía encendida pide el avance y muestra el grupo', async () => {
    const guia = await abrir();
    expect(avance).toHaveBeenCalledTimes(1);
    expect(guia.grupos.value.map((g) => g.clave)).toEqual(['configurar-empresa']);
  });

  it('con mostrar_primeros_pasos en falso no pide el avance ni muestra la guía', async () => {
    const guia = await abrir(resumenDePrueba({ configuracion: { 'core.ayuda.mostrar_primeros_pasos': false } }));
    expect(avance).not.toHaveBeenCalled();
    expect(guia.grupos.value).toEqual([]);
  });

  it('sin pasos posibles (sin permisos) no pide el avance', async () => {
    const guia = await abrir(resumenDePrueba({ permisos: [] }));
    expect(avance).not.toHaveBeenCalled();
    expect(guia.grupos.value).toEqual([]);
  });

  it('con solo empresas.localidades.ver no pide el avance; con Roles más Localidades sí', async () => {
    const guia = await abrir(resumenDePrueba({ permisos: ['empresas.localidades.ver'] }));
    expect(avance).not.toHaveBeenCalled();
    expect(guia.grupos.value).toEqual([]);
    await abrir(resumenDePrueba({ permisos: ['empresas.localidades.ver', 'roles.ver', 'roles.crear'] }));
    expect(avance).toHaveBeenCalledTimes(1);
  });

  it('ocultar el grupo lo quita y lo guarda para este usuario y empresa', async () => {
    const guia = await abrir();
    guia.ocultar('configurar-empresa');
    expect(guia.grupos.value).toEqual([]);
    expect(JSON.parse(almacen.datos.get(CLAVE) ?? '{}').ocultos).toEqual(['configurar-empresa']);
  });

  it('un grupo que apareció después de ocultar solo se anuncia, y «Ver» lo muestra', async () => {
    almacen.datos.set(CLAVE, JSON.stringify({ ocultos: ['otro'], omitidos: [], conocidos: [] }));
    const guia = await abrir();
    expect(guia.grupos.value).toEqual([]);
    expect(guia.nombresDeNuevos.value).toEqual(['Configurar la empresa']);
    guia.verNuevos();
    expect(guia.nombresDeNuevos.value).toEqual([]);
    expect(guia.grupos.value).toHaveLength(1);
  });

  it('omitir y reanudar un paso se guardan', async () => {
    const guia = await abrir();
    guia.omitir('core.roles');
    expect(JSON.parse(almacen.datos.get(CLAVE) ?? '{}').omitidos).toEqual(['core.roles']);
    guia.reanudar('core.roles');
    expect(JSON.parse(almacen.datos.get(CLAVE) ?? '{}').omitidos).toEqual([]);
  });
});

describe('la guía ya cumplida', () => {
  const todoHecho = { pasos: avanceDePrueba.pasos.map((paso) => ({ ...paso, hecho: true })) };

  beforeEach(() => {
    vi.stubGlobal('localStorage', almacenEnMemoria());
    setActivePinia(createPinia());
    avance.mockReset().mockResolvedValue(todoHecho);
  });

  it('no sale en Inicio, ni anunciada como paso nuevo', async () => {
    const guia = await abrir();
    expect(guia.grupos.value).toEqual([]);
    expect(guia.nombresDeNuevos.value).toEqual([]);
  });

  it('«Guía de inicio» la muestra, y al salir de Inicio vuelve a esconderse', async () => {
    const guia = await abrir();
    usarGuiaDeInicio().abrir();
    expect(guia.grupos.value.map((g) => g.clave)).toEqual(['configurar-empresa']);
    guia.cerrar();
    expect(guia.grupos.value).toEqual([]);
  });

  it('con un paso pendiente sigue a la vista', async () => {
    avance.mockResolvedValue(avanceDePrueba);
    expect((await abrir()).grupos.value).toHaveLength(1);
  });
});

describe('repartirGrupos', () => {
  const grupo = (clave: string) => ({ clave }) as unknown as GrupoDeLaGuia;

  it('un grupo oculto desaparece y uno nuevo solo se anuncia', () => {
    const estado = { ocultos: ['a'], omitidos: [], conocidos: [] };
    const { visibles, nuevos } = repartirGrupos([grupo('a'), grupo('b')], estado);
    expect(visibles).toEqual([]);
    expect(nuevos).toEqual(['b']);
  });

  it('sin nada oculto, todos se ven', () => {
    const { visibles, nuevos } = repartirGrupos([grupo('a'), grupo('b')], ESTADO_INICIAL_DE_LA_GUIA);
    expect(visibles).toHaveLength(2);
    expect(nuevos).toEqual([]);
  });
});
