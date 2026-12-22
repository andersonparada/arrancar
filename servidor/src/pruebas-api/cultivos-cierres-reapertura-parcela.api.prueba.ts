/**
 * CU-8, tercera revisión: reabrir un ciclo anual con la parcela ya ocupada. Se mide con las fechas reales (de la siembra
 * a la fecha del cierre revertido): con traslape permitido reabre con aviso y rechaza hechos posteriores a la nueva
 * siembra; con el área doble se rechaza; y con `rechazar` no se reabre si hay otro ocupante posterior.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CICLOS, crearParcelaSembrable, cuerpoDeCiclo } from './soporte/escenario-de-ciclos.js';
import {
  armarEscenarioDeAsignaciones,
  propietarioDe,
  type EscenarioDeAsignaciones,
} from './soporte/escenario-de-asignaciones.js';
import { crearBodega } from './soporte/escenario-de-kardex.js';

const COSECHAS = '/api/cultivos/cosechas';
const REABRIR = 'cultivos.cierre.reabrir_con_parcela_ocupada';
const entorno = usarEntornoApi();
let e: EscenarioDeAsignaciones;
let articuloId = '';
let bodegaId = '';
let contador = 0;

const propietario = () => propietarioDe(e);

/** Un ciclo anual de `manzanas` en la parcela, sembrado en la fecha planeada. */
async function sembrar(parcelaId: string, entrada: { desde: string; manzanas: string; codigo?: string }) {
  contador += 1;
  const codigo = entrada.codigo ?? `RP-${contador}`;
  const creado = await propietario().post(
    RUTA_DE_CICLOS,
    cuerpoDeCiclo(e.siembras, parcelaId, {
      ...{ codigo, fechaDeSiembraPlaneada: entrada.desde },
      parcelas: [{ parcelaId, cantidad: entrada.manzanas, unidad: 'manzana' }],
    }),
  );
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return { id: creado.cuerpo.id as string, codigo };
}

const cosechar = (cicloId: string, fecha: string) =>
  propietario().post(COSECHAS, {
    ...{ cicloId, fecha, bodegaId },
    renglones: [{ articuloId, cantidad: '100', metodoDeMedicion: 'bascula' }],
  });

/** Un ciclo cosechado y cerrado el 31 de octubre; la parcela queda para que otro ciclo la ocupe. */
async function cicloCerrado(manzanas: string) {
  const parcelaId = await crearParcelaSembrable(e.siembras, { codigo: `PRP-${(contador += 1)}`, uso: 'cultivo_anual' });
  const ciclo = await sembrar(parcelaId, { desde: '2026-05-01', manzanas });
  expect((await cosechar(ciclo.id, '2026-08-20')).estado).toBe(201);
  const cierre = await propietario().post(`${RUTA_DE_CICLOS}/${ciclo.id}/cerrar`, { fecha: '2026-10-31' });
  expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
  return { ...ciclo, parcelaId };
}

const reabrir = (cicloId: string) => propietario().post(`${RUTA_DE_CICLOS}/${cicloId}/reabrir`, { motivo: 'Corregir' });

async function fijar(valor: string): Promise<void> {
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.siembras.cuenta.empresaId });
  const respuesta = await entorno.soporte.put(`/api/configuracion/${REABRIR}`, {
    nivel: 'empresa',
    valor,
    motivo: 'Prueba',
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(204);
}

beforeAll(async () => {
  e = await armarEscenarioDeAsignaciones(entorno, 'reaperturaparcela');
  const referencias = await crearReferencias(propietario());
  bodegaId = await crearBodega(propietario());
  articuloId = await crearArticuloDe(e.siembras.cuenta, referencias, {
    tipoDeInventario: 'producto_terminado',
    manejaLotes: true,
  });
  const productos = await propietario().put(`/api/cultivos/cultivos/${e.siembras.anualId}/productos`, {
    productos: [{ articuloId, papel: 'principal', cuentaEnProduccion: true, precioDeReferencia: '2.00' }],
  });
  expect(productos.estado, JSON.stringify(productos.cuerpo)).toBe(200);
});

afterAll(async () => {
  await entorno.soporte.delete(`/api/configuracion/${REABRIR}?nivel=empresa&motivo=Limpieza`);
});

describe('reabrir un ciclo anual con la parcela ocupada', () => {
  it('con traslape permitido reabre con aviso y rechaza los hechos posteriores a la nueva siembra', async () => {
    const viejo = await cicloCerrado('0.5');
    const nuevo = await sembrar(viejo.parcelaId, { desde: '2026-09-01', manzanas: '0.4' });

    const reapertura = await reabrir(viejo.id);
    const tarde = await cosechar(viejo.id, '2026-10-05');
    const temprano = await cosechar(viejo.id, '2026-08-25');

    expect(reapertura.estado, JSON.stringify(reapertura.cuerpo)).toBe(200);
    expect(reapertura.cuerpo.avisos).toEqual([
      expect.objectContaining({ codigo: 'parcela_con_otro_ocupante', mensaje: expect.stringContaining(nuevo.codigo) }),
    ]);
    expect(tarde.estado).toBe(422);
    expect(tarde.cuerpo.error.codigo, JSON.stringify(tarde.cuerpo)).toBe('hecho_posterior_a_la_nueva_siembra');
    expect(temprano.estado, JSON.stringify(temprano.cuerpo)).toBe(201);
  });

  it('con el área doble se rechaza con la lista de lo que ocupa la parcela y el ciclo sigue cerrado', async () => {
    const viejo = await cicloCerrado('0.8');
    const nuevo = await sembrar(viejo.parcelaId, { desde: '2026-09-01', manzanas: '0.8' });

    const rechazo = await reabrir(viejo.id);

    expect(rechazo.estado).toBe(422);
    expect(rechazo.cuerpo.error.codigo, JSON.stringify(rechazo.cuerpo)).toBe('parcela_ocupada_al_reabrir');
    expect(rechazo.cuerpo.error.detalles.ocupantes).toEqual([expect.objectContaining({ codigo: nuevo.codigo })]);
    expect((await propietario().get(`${RUTA_DE_CICLOS}/${viejo.id}`)).cuerpo.estado).toBe('cerrado');
  });

  it('con rechazar no se reabre si hay otro ciclo posterior, y con por_fechas_reales sí', async () => {
    const viejo = await cicloCerrado('0.5');
    await sembrar(viejo.parcelaId, { desde: '2026-11-15', manzanas: '0.5' });
    await fijar('rechazar');

    const rechazo = await reabrir(viejo.id);
    await fijar('por_fechas_reales');
    const permitido = await reabrir(viejo.id);

    expect(rechazo.estado).toBe(422);
    expect(rechazo.cuerpo.error.codigo, JSON.stringify(rechazo.cuerpo)).toBe('reapertura_con_parcela_ocupada');
    expect(permitido.estado, JSON.stringify(permitido.cuerpo)).toBe(200);
    expect(permitido.cuerpo.avisos).toEqual([]);
  });
});
