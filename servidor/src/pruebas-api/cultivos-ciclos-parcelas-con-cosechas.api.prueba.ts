/**
 * CU-10 (respuesta del 2026-12-21 a los hallazgos de la revisión): una parcela con cosechas, aunque estén anuladas, no sale
 * del ciclo al editarlo ni al dividirlo; se avisa con un error de negocio y no con el 500 de la llave a la parcela.
 */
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

const entorno = usarEntornoApi();
let e: EscenarioDeSiembras;
let propietario: ClienteApi;
let cicloId = '';
let primeraId = '';
let segundaId = '';
let cosechaId = '';

/** El cuerpo de edición: el de creación sin lo que no se puede cambiar, con las parcelas que se pidan. */
function edicionConParcelas(parcelaIds: string[]): Record<string, unknown> {
  const {
    codigo: _c,
    clase: _k,
    localidadId: _l,
    cultivoId: _u,
    plantacionId: _p,
    ...resto
  } = cuerpoDeCiclo(e, primeraId);
  return { ...resto, parcelas: parcelaIds.map((parcelaId) => ({ parcelaId, cantidad: '0.5', unidad: 'manzana' })) };
}

beforeAll(async () => {
  e = await armarEscenarioDeSiembras(entorno, 'parcelasconcosechas');
  propietario = e.cuenta.propietario;
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
  const referencias = await crearReferencias(propietario);
  const bodegaId = await crearBodega(propietario);
  const maizId = await crearArticuloDe(e.cuenta, referencias, {
    tipoDeInventario: 'producto_terminado',
    manejaLotes: true,
  });
  await propietario.put(`/api/cultivos/cultivos/${e.anualId}/productos`, {
    productos: [{ articuloId: maizId, papel: 'principal', cuentaEnProduccion: true }],
  });
  primeraId = await crearParcelaSembrable(e, { codigo: 'PCC-1', uso: 'cultivo_anual' });
  segundaId = await crearParcelaSembrable(e, { codigo: 'PCC-2', uso: 'cultivo_anual' });
  const cuerpo = cuerpoDeCiclo(e, primeraId, { codigo: 'PCC-CIC' });
  const parcelas = [primeraId, segundaId].map((parcelaId) => ({ parcelaId, cantidad: '0.5', unidad: 'manzana' }));
  cicloId = (await propietario.post(RUTA_DE_CICLOS, { ...cuerpo, parcelas })).cuerpo.id;
  const cosecha = await propietario.post('/api/cultivos/cosechas', {
    ...{ cicloId, fecha: '2026-09-01', bodegaId, parcelaId: segundaId },
    renglones: [{ articuloId: maizId, cantidad: '10', metodoDeMedicion: 'bascula' }],
  });
  expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);
  cosechaId = cosecha.cuerpo.id as string;
});

describe('quitar del ciclo una parcela con cosechas', () => {
  it('con la cosecha vigente, editar el ciclo sin esa parcela da un error de negocio', async () => {
    const editado = await propietario.put(`${RUTA_DE_CICLOS}/${cicloId}`, edicionConParcelas([primeraId]));

    expect(editado.estado).toBe(422);
    expect(editado.cuerpo.error.codigo).toBe('parcela_con_cosechas');
    expect(editado.cuerpo.error.mensaje).toMatch(
      /La parcela PCC-2 · .+ ya tiene cosechas en este ciclo, vigentes o anuladas, y no se puede quitar/,
    );
  });

  it('con la cosecha anulada tampoco: la historia no se desliga', async () => {
    const anulada = await propietario.post(`/api/cultivos/cosechas/${cosechaId}/anular`, { motivo: 'Se pesó mal' });
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);

    const editado = await propietario.put(`${RUTA_DE_CICLOS}/${cicloId}`, edicionConParcelas([primeraId]));

    expect(editado.estado).toBe(422);
    expect(editado.cuerpo.error.codigo).toBe('parcela_con_cosechas');
  });

  it('si el usuario no ve las cosechas (otra bodega), el mismo error y no el de la llave', async () => {
    const editor = await crearUsuarioConPermisos(entorno, e.cuenta, {
      ...{ nombres: 'Editor', apellidos: 'Parcial' },
      permisos: ['cultivos.ciclos.ver', 'cultivos.ciclos.editar', 'parcelas.parcelas.ver'],
    });
    const { id } = (await editor.get('/api/sesion')).cuerpo.usuario as { id: string };
    await propietario.put(`/api/empresas/localidades/accesos/${id}`, { localidadIds: [e.localidadId] });

    const editado = await editor.put(`${RUTA_DE_CICLOS}/${cicloId}`, edicionConParcelas([primeraId]));

    expect(editado.estado, JSON.stringify(editado.cuerpo)).toBe(422);
    expect(editado.cuerpo.error.codigo).toBe('parcela_con_cosechas');
    expect(editado.cuerpo.error.mensaje).toContain('que usted no ve');
  });

  it('una parcela sin cosechas sí sale, y la que las tiene se queda', async () => {
    const quitaLaPrimera = await propietario.put(`${RUTA_DE_CICLOS}/${cicloId}`, edicionConParcelas([segundaId]));

    expect(quitaLaPrimera.estado, JSON.stringify(quitaLaPrimera.cuerpo)).toBe(200);
  });
});
