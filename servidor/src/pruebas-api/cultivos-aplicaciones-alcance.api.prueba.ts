import { beforeAll, describe, expect, it } from 'vitest';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import { CostoRecalculado } from '../modulos/inventarios/dominio/eventos.js';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import type { ReferenciasDeArticulo } from './inventarios.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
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

const RUTA = '/api/cultivos/aplicaciones';
const entorno = usarEntornoApi();
let escenario: EscenarioDeSiembras;
let propietario: ClienteApi;
let referencias: ReferenciasDeArticulo;
let campo: ClienteApi;
let sinBodega: ClienteApi;
let comprador: ClienteApi;
let bodegaId = '';
let rubroId = '';
let cicloId = '';
let articuloId = '';

const idDe = async (cliente: ClienteApi) => (await cliente.get('/api/sesion')).cuerpo.usuario.id as string;

const permisosDeCampo = ['ver', 'crear', 'anular'].map((a) => `cultivos.aplicaciones.${a}`);

async function asignar(usuario: ClienteApi, { localidad, bodega }: { localidad: boolean; bodega: boolean }) {
  const usuarioId = await idDe(usuario);
  const localidades = await propietario.put(`/api/empresas/localidades/accesos/${usuarioId}`, {
    localidadIds: localidad ? [escenario.localidadId] : [],
  });
  const bodegas = await propietario.put(`/api/inventarios/bodegas/accesos/${usuarioId}`, {
    bodegaIds: bodega ? [bodegaId] : [],
  });
  expect([localidades.estado, bodegas.estado]).toEqual([200, 200]);
}

beforeAll(async () => {
  escenario = await armarEscenarioDeSiembras(entorno, 'propietarioalcanceaplic');
  propietario = escenario.cuenta.propietario;
  referencias = await crearReferencias(propietario);
  bodegaId = await crearBodega(propietario);
  rubroId = (await propietario.post('/api/cultivos/rubros', { nombre: 'Fitosanitario', orden: 1, activo: true })).cuerpo
    .id as string;
  articuloId = await crearArticuloDe(escenario.cuenta, referencias, { tipoDeInventario: 'materia_prima' });
  expect(
    (
      await entrada(propietario, {
        bodegaId,
        fecha: '2026-03-01',
        renglones: [{ articuloId, cantidad: '100', costoTotal: '200.00' }],
      })
    ).estado,
  ).toBe(201);
  const parcelaId = await crearParcelaSembrable(escenario, { codigo: 'ALP-1', uso: 'cultivo_anual' });
  cicloId = (await propietario.post(RUTA_DE_CICLOS, cuerpoDeCiclo(escenario, parcelaId, { codigo: 'ALP-C1' }))).cuerpo
    .id as string;
  campo = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
    nombres: 'Encargado',
    apellidos: 'Decampo',
    permisos: [...permisosDeCampo, 'cultivos.ciclos.ver'],
  });
  sinBodega = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
    nombres: 'Sin',
    apellidos: 'Bodega',
    permisos: [
      'cultivos.aplicaciones.ver',
      'cultivos.aplicaciones.crear',
      'cultivos.ciclos.ver',
      'cultivos.costos.ver',
    ],
  });
  comprador = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
    nombres: 'Comprador',
    apellidos: 'Deinsumos',
    permisos: ['inventarios.entradas.crear', 'inventarios.articulos.ver'],
  });
  await asignar(campo, { localidad: true, bodega: true });
  await asignar(sinBodega, { localidad: true, bodega: false });
  await asignar(comprador, { localidad: false, bodega: true });
});

const cuerpoDeAplicacion = (cambios: Record<string, unknown> = {}) => ({
  cicloId,
  fecha: '2026-05-10',
  bodegaId,
  rubroId,
  renglones: [{ articuloId, cantidad: '10' }],
  ...cambios,
});

describe('aplicaciones con alcance de localidad y de bodega', () => {
  let aplicacionId = '';

  it('el encargado con la localidad y la bodega registra, y sin costos.ver no ve el dinero', async () => {
    const creada = await campo.post(RUTA, cuerpoDeAplicacion());

    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    expect(creada.cuerpo).toMatchObject({ costoTotal: null, estado: 'vigente' });
    expect(creada.cuerpo.renglones[0]).toMatchObject({ cantidad: '10.0000', costo: null });
    aplicacionId = creada.cuerpo.id as string;
    expect((await campo.get(`${RUTA}/${aplicacionId}`)).cuerpo.costoTotal).toBeNull();
    expect((await propietario.get(`${RUTA}/${aplicacionId}`)).cuerpo.costoTotal).toBe('20.00');
  });

  it('quien ve la localidad pero no la bodega no ve la aplicación: lista y ficha (CU-P22)', async () => {
    const lista = (await sinBodega.get(RUTA)).cuerpo as Array<{ id: string }>;
    const ficha = await sinBodega.get(`${RUTA}/${aplicacionId}`);

    expect(lista.map((a) => a.id)).not.toContain(aplicacionId);
    expect(ficha.estado).toBe(404);
  });

  it('quien no ve la bodega no puede sacar de ella: Inventarios responde «no encontrado»', async () => {
    const intento = await sinBodega.post(RUTA, cuerpoDeAplicacion());
    const lista = (await sinBodega.get(`${RUTA}?cicloId=${cicloId}`)).cuerpo as unknown[];

    expect([intento.estado, lista.length]).toEqual([404, 0]);
  });

  it('el encargado de campo anula la suya con el permiso de anular', async () => {
    const anulada = await campo.post(`${RUTA}/${aplicacionId}/anular`, { motivo: 'Se registró en otro ciclo' });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(anulada.cuerpo.estado).toBe('anulada');
  });
});

/**
 * Lo que hará Inventarios cuando publique con el registro de eventos (CT-0a): el aviso llega dentro de la transacción de
 * quien causó el recálculo, aquí el comprador, que no ve la localidad del ciclo.
 */
async function recalcularComoElComprador(aplicacionId: string, diferenciaCentavos: number) {
  const { unidadDeTrabajo, publicadorDeEventos } = dependenciasCompartidas();
  const [fila] = await comoPropietario<{ movimiento_id: string; documento_id: string }>(
    `select r.movimiento_id, m.documento_id from cultivos.renglones_de_aplicacion r
       join inventarios.movimientos m on m.id = r.movimiento_id where r.aplicacion_id = $1`,
    [aplicacionId],
  );
  const contexto = {
    cuentaId: escenario.cuenta.cuentaId,
    empresaId: escenario.cuenta.empresaId,
    usuarioId: await idDe(comprador),
  };
  const diferencias = [{ movimientoId: fila!.movimiento_id, documentoId: fila!.documento_id, diferenciaCentavos }];
  const evento = new CostoRecalculado({
    empresaId: contexto.empresaId,
    causa: 'registro_con_fecha_anterior',
    documentoId: null,
    diferencias,
    repartos: [],
  });
  await unidadDeTrabajo.ejecutar(contexto, () => publicadorDeEventos.publicar([evento]));
}

describe('recálculo de insumos sin la localidad del ciclo (S-1)', () => {
  it('lo que Inventarios recostea llega a la aplicación y al auxiliar aunque quien lo causó no vea el ciclo', async () => {
    const creada = await propietario.post(RUTA, cuerpoDeAplicacion());
    expect(creada.cuerpo.costoTotal).toBe('20.00');
    expect((await comprador.get(`${RUTA_DE_CICLOS}/${cicloId}`)).estado).toBe(403);

    await recalcularComoElComprador(creada.cuerpo.id, 2_000);
    await recalcularComoElComprador(creada.cuerpo.id, 2_000);

    const aplicacion = (await propietario.get(`${RUTA}/${creada.cuerpo.id}`)).cuerpo;
    const costos = (await propietario.get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo;
    expect(aplicacion.costoTotal).toBe('60.00');
    expect(costos.filas.filter((f: { origen: string }) => f.origen === 'recalculo_de_insumos')).toHaveLength(2);
    expect(costos.costoReal).toBe('60.00');
    const filas = await comoPropietario<{ tratamiento: string; diferencia: string }>(
      `select tratamiento, diferencia::text from cultivos.recalculos_de_insumos where aplicacion_id = $1`,
      [creada.cuerpo.id],
    );
    expect(filas).toEqual([
      { tratamiento: 'al_ciclo', diferencia: '20.00' },
      { tratamiento: 'al_ciclo', diferencia: '20.00' },
    ]);
  });

  it('anular una aplicación recalculada revierte lo que cargó el ciclo, costo de salida y recálculo', async () => {
    const lista = (await propietario.get(`${RUTA}?cicloId=${cicloId}&incluirAnuladas=false`)).cuerpo as Array<{
      id: string;
    }>;

    const anulada = await propietario.post(`${RUTA}/${lista[0]!.id}/anular`, { motivo: 'Prueba de recálculo' });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(Number((await propietario.get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo.costoReal)).toBe(0);
  });
});
