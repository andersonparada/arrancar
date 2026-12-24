/**
 * Con el `ClienteHttp` y el enrutador de verdad: el 401 de un reintento saca al cajero a iniciar sesión, y al volver
 * el pago sin confirmar sigue ahí, con su clave.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { effectScope, nextTick } from 'vue';
import { createPinia, setActivePinia } from 'pinia';
import { resumenDePrueba } from '@/modulos/core/composables/guia-de-inicio.soporte';

/** Lo mínimo del navegador que usan el enrutador y sus guardias. */
function navegadorDePrueba() {
  const almacen = () => {
    const datos = new Map<string, string>();
    return {
      datos,
      getItem: (clave: string) => datos.get(clave) ?? null,
      setItem: (clave: string, valor: string) => void datos.set(clave, valor),
      removeItem: (clave: string) => void datos.delete(clave),
    };
  };
  const location = { pathname: '/', search: '', hash: '', host: 'x', protocol: 'http:' };
  const history = { state: null as unknown, length: 1, scrollRestoration: 'auto', go: () => {} } as Record<
    string,
    unknown
  >;
  history.pushState = history.replaceState = (estado: unknown) => void (history.state = estado);
  const oyentes = { addEventListener: () => {}, removeEventListener: () => {} };
  return { location, history, window: { location, history, ...oyentes }, oyentes, almacen };
}

const resumen = (usuarioId: string, empresaId: string) =>
  resumenDePrueba({
    usuario: { id: usuarioId, usuario: 'ana', nombre: 'Ana', esSuperacceso: false },
    empresa: { id: empresaId, nombre: 'Finca', cuentaId: 'c1', cuentaNombre: 'Cuenta' },
    modulosActivos: ['core', 'empresas', 'terceros', 'bancos', 'cuentas-por-cobrar'],
    permisos: ['cuentas-por-cobrar.pagos.recibir'],
    configuracion: { 'cuentas-por-cobrar.funciones.caja': true, 'cuentas-por-cobrar.funciones.cartera': true },
  });

const cargo = { id: 'f', clase: 'formal', documento: 'A-1', fecha: '2026-12-01', saldo: '100.00', vencido: false };
let sesionActual = resumen('u1', 'e1');
/** Qué pasa con cada envío del pago, en orden. */
const envios: Array<'sin_conexion' | 401 | 201> = [];
const enviados: string[] = [];

const respuesta = (estado: number, cuerpo: unknown) => new Response(JSON.stringify(cuerpo), { status: estado });

async function servidor(url: string, opciones: RequestInit): Promise<Response> {
  if (url.startsWith('/api/sesion')) return respuesta(200, sesionActual);
  if (opciones.method !== 'POST') {
    if (url.includes('/deuda') || url.includes('/clientes/')) {
      return respuesta(200, { clienteId: 'c', clienteNombre: 'Ana', saldo: '100.00', cargos: [cargo] });
    }
    return respuesta(200, []);
  }
  enviados.push(String(opciones.body));
  const resultado = envios.shift();
  if (resultado === 'sin_conexion') throw new TypeError('se cortó');
  if (resultado === 401) return respuesta(401, { error: { codigo: 'no_autenticado', mensaje: 'Sin sesión' } });
  return respuesta(201, { recibos: [], avisos: [] });
}

async function preparar() {
  const navegador = navegadorDePrueba();
  const pestana = navegador.almacen();
  vi.stubGlobal('window', navegador.window);
  vi.stubGlobal('location', navegador.location);
  vi.stubGlobal('history', navegador.history);
  vi.stubGlobal('localStorage', navegador.almacen());
  vi.stubGlobal('sessionStorage', pestana);
  vi.stubGlobal('fetch', servidor);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  setActivePinia(createPinia());
  const { enrutador } = await import('@/enrutador');
  vi.stubGlobal('document', { title: '', ...navegador.oyentes });
  const { usarSesion } = await import('@/modulos/core/almacenes/sesion');
  const { usarAvisos } = await import('@/modulos/core/almacenes/avisos');
  const { usarCobroEnCaja } = await import('./usar-cobro-en-caja');
  vi.spyOn(usarAvisos(), 'confirmar').mockResolvedValue(true);
  return { enrutador, pestana, sesion: usarSesion(), usarCobroEnCaja };
}

let entorno: Awaited<ReturnType<typeof preparar>>;

/** Entra a la pantalla como lo haría quien acaba de iniciar sesión. */
async function abrir(usuarioId = 'u1', empresaId = 'e1') {
  sesionActual = resumen(usuarioId, empresaId);
  await entorno.sesion.cargar();
  await entorno.enrutador.push('/cuentas-por-cobrar/cobro-en-caja');
  const ambito = effectScope();
  const pantalla = ambito.run(() => entorno.usarCobroEnCaja())!;
  return { pantalla, cerrar: () => ambito.stop() };
}

async function escribirElPago(pantalla: Awaited<ReturnType<typeof abrir>>['pantalla']) {
  pantalla.opciones.datos.value = {
    turnos: [{ turnoId: 't', cajaId: 'k', caja: 'Caja 1', numero: 1 }],
    medios: [{ id: 'm', nombre: 'Efectivo', medio: 'efectivo', pideReferencia: false }],
    claseSugerida: null,
  };
  await nextTick();
  pantalla.elegirCliente({ id: 'c', nombre: 'Ana', identificador: null });
  await vi.waitFor(() => expect(pantalla.deuda.deuda.value).not.toBeNull());
  pantalla.edicion.value.monto = '60';
  pantalla.repartir();
}

describe('un 401 en el reintento de un pago sin respuesta', () => {
  beforeAll(async () => void (entorno = await preparar()), 60_000);
  afterAll(() => vi.unstubAllGlobals());

  it('saca a iniciar sesión, y al volver se reintenta con la misma clave', async () => {
    const primera = await abrir();
    await escribirElPago(primera.pantalla);
    envios.push('sin_conexion', 401);
    await primera.pantalla.registrar();
    await primera.pantalla.registrar();
    await vi.waitFor(() => expect(entorno.enrutador.currentRoute.value.name).toBe('iniciar-sesion'));
    primera.cerrar();

    for (const [usuario, empresa] of [['u2', 'e1'] as const, ['u1', 'e2'] as const]) {
      const ajena = await abrir(usuario, empresa);
      expect(ajena.pantalla.sinConfirmar.value).toBeNull();
      ajena.cerrar();
    }

    const segunda = await abrir();
    expect(segunda.pantalla.sinConfirmar.value).not.toBeNull();
    expect(segunda.pantalla.edicion.value).toMatchObject({ clienteId: 'c', monto: '60', aplicado: { f: '60.00' } });
    envios.push(201);
    await segunda.pantalla.registrar();
    expect(enviados).toHaveLength(3);
    expect(enviados[2]).toBe(enviados[0]);
    expect(segunda.pantalla.resultado.value).not.toBeNull();
    expect(entorno.pestana.datos.size).toBe(0);
    segunda.cerrar();
  });

  it('descartarlo o un rechazo en el primer envío no dejan nada guardado', async () => {
    const primera = await abrir();
    await escribirElPago(primera.pantalla);
    envios.push('sin_conexion');
    await primera.pantalla.registrar();
    expect(entorno.pestana.datos.size).toBe(1);
    await primera.pantalla.descartar();
    expect(entorno.pestana.datos.size).toBe(0);
    await escribirElPago(primera.pantalla);
    envios.push(401);
    await primera.pantalla.registrar();
    expect(entorno.pestana.datos.size).toBe(0);
    await vi.waitFor(() => expect(entorno.enrutador.currentRoute.value.name).toBe('iniciar-sesion'));
    primera.cerrar();
  });
});
