import { beforeAll, describe, expect, it } from 'vitest';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import type { ReferenciasDeArticulo } from './inventarios.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_CICLOS,
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  cuerpoDeCiclo,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';
import { crearBodega, entrada } from './soporte/escenario-de-kardex.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const RUTA_COSECHAS = '/api/cultivos/cosechas';
const RUTA_PERDIDAS = '/api/cultivos/perdidas';
const BLOQUEAR = 'cultivos.carencia.bloquear_cosecha';
const entorno = usarEntornoApi();
let escenario: EscenarioDeSiembras;
let propietario: ClienteApi;
let referencias: ReferenciasDeArticulo;
let sinCostos: ClienteApi;
let sinBodegas: ClienteApi;
let sinBodegaDeInsumos: ClienteApi;
let bodegaDeInsumos = '';
let bodegaDeCosecha = '';
let maizId = '';
let contador = 0;

const idDe = async (cliente: ClienteApi) => (await cliente.get('/api/sesion')).cuerpo.usuario.id as string;

async function asignarBodegas(usuario: ClienteApi, bodegaIds: string[]): Promise<void> {
  const usuarioId = await idDe(usuario);
  const localidades = await propietario.put(`/api/empresas/localidades/accesos/${usuarioId}`, {
    localidadIds: [escenario.localidadId],
  });
  const bodegas = await propietario.put(`/api/inventarios/bodegas/accesos/${usuarioId}`, { bodegaIds });
  expect([localidades.estado, bodegas.estado]).toEqual([200, 200]);
}

async function usuarioDe(apellidos: string, permisos: string[]): Promise<ClienteApi> {
  return crearUsuarioConPermisos(entorno, escenario.cuenta, { nombres: `Alcance ${apellidos}`, apellidos, permisos });
}

/** Un ciclo con Q20.00 de un insumo con 15 días de carencia, aplicado el 2026-05-10 desde la bodega de insumos. */
async function cicloConInsumo(): Promise<string> {
  const parcelaId = await crearParcelaSembrable(escenario, { codigo: `AL-${(contador += 1)}`, uso: 'cultivo_anual' });
  const creado = await propietario.post(
    RUTA_DE_CICLOS,
    cuerpoDeCiclo(escenario, parcelaId, { codigo: `ALC-${contador}` }),
  );
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  const insumoId = await crearArticuloDe(escenario.cuenta, referencias, { tipoDeInventario: 'materia_prima' });
  await propietario.put(`/api/cultivos/datos-de-insumos/${insumoId}`, {
    ingredienteActivo: 'Glifosato',
    diasDeCarencia: 15,
    dosisPorHectarea: '2',
  });
  await entrada(propietario, {
    bodegaId: bodegaDeInsumos,
    fecha: '2026-03-01',
    renglones: [{ articuloId: insumoId, cantidad: '100', costoTotal: '200.00' }],
  });
  const rubro = await propietario.post('/api/cultivos/rubros', {
    nombre: `Rubro alcance ${contador}`,
    orden: 1,
    activo: true,
  });
  const aplicada = await propietario.post('/api/cultivos/aplicaciones', {
    cicloId: creado.cuerpo.id,
    fecha: '2026-05-10',
    bodegaId: bodegaDeInsumos,
    rubroId: rubro.cuerpo.id,
    renglones: [{ articuloId: insumoId, cantidad: '10' }],
  });
  expect(aplicada.estado, JSON.stringify(aplicada.cuerpo)).toBe(201);
  return creado.cuerpo.id as string;
}

const cuerpoDeCosecha = (cicloId: string, cambios: Record<string, unknown> = {}) => ({
  cicloId,
  fecha: '2026-09-15',
  bodegaId: bodegaDeCosecha,
  renglones: [{ articuloId: maizId, cantidad: '50', metodoDeMedicion: 'bascula' }],
  ...cambios,
});

async function bloquearCosecha(valor: boolean): Promise<void> {
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: escenario.cuenta.empresaId });
  const cambio = await entorno.soporte.put(`/api/configuracion/${BLOQUEAR}`, { nivel: 'empresa', valor });
  expect(cambio.estado).toBe(204);
}

beforeAll(async () => {
  escenario = await armarEscenarioDeSiembras(entorno, 'propietarioalcancecosecha');
  propietario = escenario.cuenta.propietario;
  referencias = await crearReferencias(propietario);
  bodegaDeInsumos = await crearBodega(propietario);
  bodegaDeCosecha = await crearBodega(propietario);
  maizId = await crearArticuloDe(escenario.cuenta, referencias, {
    tipoDeInventario: 'producto_terminado',
    manejaLotes: true,
  });
  const productos = await propietario.put(`/api/cultivos/cultivos/${escenario.anualId}/productos`, {
    productos: [{ articuloId: maizId, papel: 'principal', cuentaEnProduccion: true }],
  });
  expect(productos.estado, JSON.stringify(productos.cuerpo)).toBe(200);
  const base = ['ver', 'crear'].flatMap((a) => [`cultivos.cosechas.${a}`, `cultivos.perdidas.${a}`]);
  sinCostos = await usuarioDe('Sincostos', [...base, 'cultivos.ciclos.ver']);
  sinBodegas = await usuarioDe('Sinbodegas', [...base, 'cultivos.ciclos.ver', 'cultivos.costos.ver']);
  sinBodegaDeInsumos = await usuarioDe('Sininsumos', [...base, 'cultivos.ciclos.ver']);
  await asignarBodegas(sinCostos, [bodegaDeInsumos, bodegaDeCosecha]);
  await asignarBodegas(sinBodegas, []);
  await asignarBodegas(sinBodegaDeInsumos, [bodegaDeCosecha]);
});

describe('cosechas y pérdidas sin cultivos.costos.ver', () => {
  it('la cosecha llega sin dinero', async () => {
    const cicloId = await cicloConInsumo();

    const creada = await sinCostos.post(RUTA_COSECHAS, cuerpoDeCosecha(cicloId));

    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    expect(creada.cuerpo.costoTotal).toBeNull();
    expect(creada.cuerpo.renglones[0]).toMatchObject({ costo: null, costoUnitarioProvisional: null });
    const ficha = await sinCostos.get(`${RUTA_COSECHAS}/${creada.cuerpo.id}`);
    expect(ficha.cuerpo.costoTotal).toBeNull();
    expect((await propietario.get(`${RUTA_COSECHAS}/${creada.cuerpo.id}`)).cuerpo.costoTotal).toBe('20.00');
  });

  it('la pérdida llega sin monto, rechaza el monto escrito y no revela el saldo', async () => {
    const cicloId = await cicloConInsumo();
    const parcelas = [{ parcelaId: await parcelaDe(cicloId), superficieM2: '100' }];
    const cuerpo = { cicloId, fecha: '2026-09-15', causa: 'granizo', parcelas, soporte: 'acta_notarial' };

    const conPorcentaje = await sinCostos.post(RUTA_PERDIDAS, { ...cuerpo, porcentaje: '25' });
    const conMonto = await sinCostos.post(RUTA_PERDIDAS, { ...cuerpo, porcentaje: null, monto: '1.00' });
    await propietario.post(RUTA_PERDIDAS, { ...cuerpo, porcentaje: '100' });
    const demasiado = await sinCostos.post(RUTA_PERDIDAS, { ...cuerpo, porcentaje: '50' });
    const delPropietario = await propietario.post(RUTA_PERDIDAS, { ...cuerpo, porcentaje: '50' });

    expect(conPorcentaje.estado, JSON.stringify(conPorcentaje.cuerpo)).toBe(201);
    expect(conPorcentaje.cuerpo.monto).toBeNull();
    expect(conMonto.cuerpo.error.codigo).toBe('monto_sin_permiso');
    expect(demasiado.cuerpo.error.codigo).toBe('perdida_mayor_que_saldo');
    expect(demasiado.cuerpo.error.detalles ?? null).toBeNull();
    expect(JSON.stringify(delPropietario.cuerpo.error.detalles)).toContain('saldo');
  });
});

async function parcelaDe(cicloId: string): Promise<string> {
  const ciclo = await propietario.get(`${RUTA_DE_CICLOS}/${cicloId}`);
  return ciclo.cuerpo.parcelas[0].parcelaId as string;
}

describe('cosechas con alcance de bodega (CU-P22)', () => {
  it('quien no ve la bodega no ve la cosecha: lista y ficha', async () => {
    const cicloId = await cicloConInsumo();
    const creada = await propietario.post(RUTA_COSECHAS, cuerpoDeCosecha(cicloId));
    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);

    const lista = (await sinBodegas.get(`${RUTA_COSECHAS}?cicloId=${cicloId}`)).cuerpo as unknown[];
    const ficha = await sinBodegas.get(`${RUTA_COSECHAS}/${creada.cuerpo.id}`);
    const conBodega = (await sinCostos.get(`${RUTA_COSECHAS}?cicloId=${cicloId}`)).cuerpo as unknown[];

    expect(lista).toEqual([]);
    expect(ficha.estado).toBe(404);
    expect(conBodega).toHaveLength(1);
  });
});

describe('carencia para quien no ve la bodega de los insumos', () => {
  it('con el bloqueo encendido no puede cosechar antes de que pase la carencia', async () => {
    const cicloId = await cicloConInsumo();
    await bloquearCosecha(true);

    const intento = await sinBodegaDeInsumos.post(RUTA_COSECHAS, cuerpoDeCosecha(cicloId, { fecha: '2026-05-12' }));
    const despues = await sinBodegaDeInsumos.post(RUTA_COSECHAS, cuerpoDeCosecha(cicloId, { fecha: '2026-05-26' }));
    await bloquearCosecha(false);

    expect(intento.cuerpo.error.codigo).toBe('cosecha_antes_de_la_carencia');
    expect(despues.estado, JSON.stringify(despues.cuerpo)).toBe(201);
  });

  it('con el bloqueo apagado la cosecha lleva el aviso de carencia', async () => {
    const cicloId = await cicloConInsumo();

    const creada = await sinBodegaDeInsumos.post(RUTA_COSECHAS, cuerpoDeCosecha(cicloId, { fecha: '2026-05-12' }));

    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    expect(creada.cuerpo.avisos.map((a: { codigo: string }) => a.codigo)).toContain('carencia');
  });
});

describe('costo provisional para quien no ve las bodegas de las cosechas anteriores', () => {
  it('sale igual que para el propietario', async () => {
    const otraBodega = await crearBodega(propietario);
    const soloOtra = await usuarioDe('Solootra', [
      ...['ver', 'crear'].map((a) => `cultivos.cosechas.${a}`),
      'cultivos.ciclos.ver',
      'cultivos.costos.ver',
    ]);
    await asignarBodegas(soloOtra, [otraBodega]);
    const costoDeLaSegunda = async (quien: ClienteApi): Promise<string> => {
      const cicloId = await cicloConInsumo();
      const primera = await propietario.post(RUTA_COSECHAS, cuerpoDeCosecha(cicloId));
      expect(primera.estado, JSON.stringify(primera.cuerpo)).toBe(201);
      const segunda = await quien.post(RUTA_COSECHAS, cuerpoDeCosecha(cicloId, { bodegaId: otraBodega }));
      expect(segunda.estado, JSON.stringify(segunda.cuerpo)).toBe(201);
      return segunda.cuerpo.costoTotal as string;
    };

    const delPropietario = await costoDeLaSegunda(propietario);
    const delLimitado = await costoDeLaSegunda(soloOtra);

    expect(delLimitado).toBe(delPropietario);
  });
});
