import { beforeAll, describe, expect, it } from 'vitest';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_CICLOS,
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  cuerpoDeCiclo,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';
import { crearBodega } from './soporte/escenario-de-kardex.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const RUTA = '/api/cultivos/catalogos';
const entorno = usarEntornoApi();
let escenario: EscenarioDeSiembras;
let propietario: ClienteApi;
let pesador: ClienteApi;
let sinBodegas: ClienteApi;
let soloPerdidas: ClienteApi;
let bodegaDelPesador = '';
let bodegaAjena = '';
let cicloId = '';
let maizId = '';

const idDe = async (cliente: ClienteApi) => (await cliente.get('/api/sesion')).cuerpo.usuario.id as string;

async function usuarioDe(apellidos: string, permisos: string[], bodegaIds: string[]): Promise<ClienteApi> {
  const usuario = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
    nombres: `Bodegas ${apellidos}`,
    apellidos,
    permisos,
  });
  const usuarioId = await idDe(usuario);
  const localidades = await propietario.put(`/api/empresas/localidades/accesos/${usuarioId}`, {
    localidadIds: [escenario.localidadId],
  });
  const bodegas = await propietario.put(`/api/inventarios/bodegas/accesos/${usuarioId}`, { bodegaIds });
  expect([localidades.estado, bodegas.estado]).toEqual([200, 200]);
  return usuario;
}

beforeAll(async () => {
  escenario = await armarEscenarioDeSiembras(entorno, 'propietariobodegascosecha');
  propietario = escenario.cuenta.propietario;
  const referencias = await crearReferencias(propietario);
  maizId = await crearArticuloDe(escenario.cuenta, referencias, {
    tipoDeInventario: 'producto_terminado',
    manejaLotes: true,
  });
  const productos = await propietario.put(`/api/cultivos/cultivos/${escenario.anualId}/productos`, {
    productos: [{ articuloId: maizId, papel: 'principal', cuentaEnProduccion: true }],
  });
  expect(productos.estado, JSON.stringify(productos.cuerpo)).toBe(200);
  const parcelaId = await crearParcelaSembrable(escenario, { codigo: 'P-BOD', uso: 'cultivo_anual' });
  const creado = await propietario.post(RUTA_DE_CICLOS, cuerpoDeCiclo(escenario, parcelaId, { codigo: 'BOD-1' }));
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  cicloId = creado.cuerpo.id as string;
  const sembrado = await propietario.post(`${RUTA_DE_CICLOS}/${cicloId}/siembra`, { fecha: '2026-06-01' });
  expect(sembrado.estado, JSON.stringify(sembrado.cuerpo)).toBe(200);
  bodegaDelPesador = await crearBodega(propietario);
  bodegaAjena = await crearBodega(propietario);
  pesador = await usuarioDe('Pesador', ['cultivos.cosechas.crear'], [bodegaDelPesador]);
  sinBodegas = await usuarioDe('Sinbodega', ['cultivos.cosechas.crear'], []);
  soloPerdidas = await usuarioDe('Soloperdidas', ['cultivos.perdidas.crear'], [bodegaDelPesador]);
});

describe('bodegas para quien solo tiene cultivos.cosechas.crear (CU-P23)', () => {
  it('recibe solo las bodegas de su alcance, con id y nombre, y con ellas registra la cosecha', async () => {
    const catalogo = await pesador.get(RUTA);

    expect(catalogo.estado, JSON.stringify(catalogo.cuerpo)).toBe(200);
    expect(catalogo.cuerpo.bodegasParaCosechar).toEqual([{ id: bodegaDelPesador, nombre: expect.any(String) }]);
    expect(JSON.stringify(catalogo.cuerpo.bodegasParaCosechar)).not.toContain(bodegaAjena);
    const registrada = await pesador.post('/api/cultivos/cosechas', {
      cicloId,
      fecha: '2026-09-15',
      bodegaId: catalogo.cuerpo.bodegasParaCosechar[0].id,
      renglones: [{ articuloId: maizId, cantidad: '50', metodoDeMedicion: 'bascula' }],
    });
    expect(registrada.estado, JSON.stringify(registrada.cuerpo)).toBe(201);
  });

  it('propone la bodega de su última cosecha de ese ciclo y producto', async () => {
    const catalogo = await pesador.get(RUTA);

    expect(catalogo.cuerpo.ultimasBodegasDeCosecha).toEqual([
      { cicloId, articuloId: maizId, bodegaId: bodegaDelPesador },
    ]);
    expect((await sinBodegas.get(RUTA)).cuerpo.ultimasBodegasDeCosecha).toEqual([]);
  });

  it('sin bodegas en su alcance la lista llega vacía', async () => {
    const catalogo = await sinBodegas.get(RUTA);

    expect(catalogo.estado).toBe(200);
    expect(catalogo.cuerpo.bodegasParaCosechar).toEqual([]);
  });

  it('quien solo registra pérdidas no recibe bodegas', async () => {
    const catalogo = await soloPerdidas.get(RUTA);

    expect(catalogo.estado).toBe(200);
    expect(catalogo.cuerpo.bodegasParaCosechar).toEqual([]);
  });
});
