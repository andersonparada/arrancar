/**
 * CU-10 (octava revisión): lo que viaja entre bodegas sale en «En tránsito interno» del balance de producción y sigue
 * valiendo en la existencia estimada; sin el alcance total de bodegas, el tránsito y la diferencia salen vacíos.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { aprobarAjuste, registrarAjuste } from './soporte/escenario-de-ajustes.js';
import { crearBodega } from './soporte/escenario-de-kardex.js';
import {
  armarEscenarioDeMargen,
  gastar,
  nuevoCaso,
  rentabilidad,
  vender,
  type CasoDeMargen,
  type EscenarioDeMargen,
} from './soporte/escenario-de-margen-tras-cierre.js';
import { anularTraslado, fijarTransito, recibir, trasladar } from './soporte/escenario-de-traslados.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-10T18:00:00Z') });
afterAll(() => vi.useRealTimers());

const entorno = usarEntornoApi();
let x: EscenarioDeMargen;
let destino = '';
let soloOrigen: ClienteApi;

interface Lote {
  caso: CasoDeMargen;
  articuloId: string;
  loteId: string;
}

/** Un ciclo con 50 cosechadas a un lote de la bodega de origen. */
async function cosechado(): Promise<Lote> {
  const caso = await nuevoCaso(x);
  await gastar(x, caso, { monto: '1000' });
  const articuloId = caso.articulos[0]!;
  const cosecha = await x.propietario.post('/api/cultivos/cosechas', {
    ...{ cicloId: caso.cicloId, fecha: '2026-09-15', bodegaId: x.bodegaId },
    renglones: [{ articuloId, cantidad: '50', metodoDeMedicion: 'bascula' }],
  });
  expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);
  return { caso, articuloId, loteId: cosecha.cuerpo.renglones[0].loteId as string };
}

/** Envía 20 del lote a la otra bodega el 1 de octubre; devuelve el documento de la salida. */
async function enviar({ articuloId, loteId }: Lote): Promise<string> {
  const enviado = await trasladar(x.propietario, {
    ...{ origen: x.bodegaId, destino, fecha: '2026-10-01' },
    renglones: [{ articuloId, loteId, cantidad: '20' }],
  });
  expect(enviado.estado, JSON.stringify(enviado.cuerpo)).toBe(201);
  return enviado.cuerpo.id as string;
}

async function recibirEl(documentoId: string, fecha = '2026-10-03'): Promise<void> {
  const recibido = await recibir(x.propietario, documentoId, { fecha });
  expect(recibido.estado, JSON.stringify(recibido.cuerpo)).toBeLessThan(300);
}

async function balance(lote: Lote, { hasta = '2026-12-31', cliente = x.propietario } = {}) {
  const respuesta = await cliente.get(`/api/cultivos/reportes/balance-de-produccion?desde=2026-01-01&hasta=${hasta}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  const fila = respuesta.cuerpo.filas.find((f: { ciclo: string }) => f.ciclo === lote.caso.codigo);
  return { fila, notas: respuesta.cuerpo.notas as string[] };
}

const cifras = (existencia: string, enTransito: string | null, diferencia: string | null = '0.0000') => ({
  existencia,
  enTransito,
  diferencia,
});

async function usuarioDeOrigen(): Promise<ClienteApi> {
  const cliente = await crearUsuarioConPermisos(entorno, x.siembras.cuenta, {
    ...{ nombres: 'Solo', apellidos: 'Origen' },
    permisos: ['cultivos.reportes.ver', 'cultivos.costos.ver'],
  });
  const id = (await cliente.get('/api/sesion')).cuerpo.usuario.id as string;
  const respuestas = [
    await x.propietario.put(`/api/empresas/localidades/accesos/${id}`, { localidadIds: [x.siembras.localidadId] }),
    await x.propietario.put(`/api/inventarios/bodegas/accesos/${id}`, { bodegaIds: [x.bodegaId] }),
  ];
  expect(respuestas.map((r) => r.estado)).toEqual([200, 200]);
  return cliente;
}

beforeAll(async () => {
  x = await armarEscenarioDeMargen(entorno, 'Traslados del balance');
  destino = await crearBodega(x.propietario);
  soloOrigen = await usuarioDeOrigen();
  await fijarTransito(entorno, { cuenta: x.ventas.cuenta } as never, true);
});

/** Otra persona: quien registra un ajuste no lo aprueba. */
async function quienAprueba(): Promise<ClienteApi> {
  const cliente = await crearUsuarioConPermisos(entorno, x.siembras.cuenta, {
    ...{ nombres: 'Quien', apellidos: 'Aprueba' },
    permisos: ['inventarios.ajustes.ver', 'inventarios.ajustes.aprobar', 'inventarios.bodegas.ver-todas'],
  });
  return cliente;
}

describe('el balance de producción con traslados', () => {
  it('recibido hasta «hasta»: todo en existencia', async () => {
    const lote = await cosechado();
    await recibirEl(await enviar(lote));

    expect((await balance(lote)).fila).toMatchObject(cifras('50.0000', '0.0000'));
  });

  it('sin recibir, o recibido después de «hasta»: 30 en existencia y 20 en tránsito', async () => {
    const lote = await cosechado();
    const salida = await enviar(lote);

    expect((await balance(lote)).fila).toMatchObject(cifras('30.0000', '20.0000'));
    await recibirEl(salida, '2026-10-20');
    expect((await balance(lote, { hasta: '2026-10-10' })).fila).toMatchObject(cifras('30.0000', '20.0000'));
    expect((await balance(lote)).fila).toMatchObject(cifras('50.0000', '0.0000'));
  });

  it('recibido y con 5 vendidas en el destino: 45 y sin diferencia', async () => {
    const lote = await cosechado();
    await recibirEl(await enviar(lote));
    const origen = x.bodegaId;
    x.bodegaId = destino;
    await vender(x, { ...lote, cantidad: '5', ingreso: '500.00' });
    x.bodegaId = origen;

    expect((await balance(lote)).fila).toMatchObject({ ...cifras('45.0000', '0.0000'), vendido: '5.0000' });
  });

  it('recibido con un faltante de 2: sale en «Otras salidas»', async () => {
    const lote = await cosechado();
    await recibirEl(await enviar(lote));
    const ajuste = await registrarAjuste(x.propietario, {
      ...{ bodegaId: destino, fecha: '2026-10-20' },
      lineas: [{ articuloId: lote.articuloId, loteId: lote.loteId, cantidad: '-2' }],
    });
    expect(ajuste.estado, JSON.stringify(ajuste.cuerpo)).toBe(201);
    const aprobado = await aprobarAjuste(await quienAprueba(), ajuste.cuerpo.id as string);
    expect(aprobado.estado, JSON.stringify(aprobado.cuerpo)).toBeLessThan(300);

    expect((await balance(lote)).fila).toMatchObject({ ...cifras('48.0000', '0.0000'), otrasSalidas: '2.0000' });
  });

  it('el traslado en tránsito anulado no deja nada en camino', async () => {
    const lote = await cosechado();
    const salida = await enviar(lote);
    const anulado = await anularTraslado(x.propietario, salida);
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBeLessThan(300);

    expect((await balance(lote)).fila).toMatchObject(cifras('50.0000', '0.0000'));
  });

  it('quien solo ve el origen recibe 30, sin tránsito ni diferencia, con su leyenda', async () => {
    const lote = await cosechado();
    await recibirEl(await enviar(lote));

    const { fila, notas } = await balance(lote, { cliente: soloOrigen });

    expect(fila).toMatchObject(cifras('30.0000', null, null));
    expect(notas).toContain(
      'No se calcula: usted no ve todas las bodegas por donde pasó la cosecha. Lo trasladado a una bodega que usted no ve no aparece en «Existencia».',
    );
    expect((await balance(lote)).notas.join(' ')).not.toContain('No se calcula');
  });

  it('con el tránsito apagado después de enviar, lo pendiente sigue en camino', async () => {
    const lote = await cosechado();
    await enviar(lote);
    await fijarTransito(entorno, { cuenta: x.ventas.cuenta } as never, false);

    expect((await balance(lote)).fila).toMatchObject(cifras('30.0000', '20.0000'));
    await fijarTransito(entorno, { cuenta: x.ventas.cuenta } as never, true);
  });
});

describe('la existencia al precio de referencia', () => {
  const estimado = async (lote: Lote, cliente?: ClienteApi) => {
    const reportado = await rentabilidad(x, { cliente });
    return {
      valor: reportado.filas.find((f) => f.ciclo === lote.caso.codigo)!.existenciaEstimada,
      notas: reportado.notas,
    };
  };

  it('vale lo mismo antes, durante y después del traslado; sin ver todas las bodegas, solo lo visible', async () => {
    const lote = await cosechado();
    const antes = await estimado(lote);
    const salida = await enviar(lote);
    const durante = await estimado(lote);
    await recibirEl(salida);
    const despues = await estimado(lote);

    expect([antes.valor, durante.valor, despues.valor]).toEqual(['5000.00', '5000.00', '5000.00']);
    expect(antes.notas).not.toContain('No incluye lo que viaja entre bodegas.');
    const parcial = await estimado(lote, soloOrigen);
    expect(parcial.valor).toBe('3000.00');
    expect(parcial.notas).toContain('No incluye lo que viaja entre bodegas.');
  });
});
