/**
 * CU-8, tercera revisión: los errores de la renta en porcentaje (al cerrar y al anular una cosecha) no dejan salir
 * montos ni valores a quien no tiene `cultivos.costos.ver`; con el permiso las cantidades siguen llegando.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CICLOS } from './soporte/escenario-de-ciclos.js';
import {
  RUTA_DE_ASIGNACIONES as RUTA,
  armarEscenarioDeAsignaciones,
  propietarioDe,
  type EscenarioDeAsignaciones,
} from './soporte/escenario-de-asignaciones.js';
import { crearBodega } from './soporte/escenario-de-kardex.js';
import { crearTerceroDePrueba } from './soporte/escenario-de-contratos.js';
import { cicloConContratoDe, cuerpoDeRentaDe } from './soporte/escenario-de-renta-en-especie.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const COSECHAS = '/api/cultivos/cosechas';
const PORCENTAJE = 'cultivos.renta_en_especie.porcentaje';
const PROHIBIDOS = ['montoCentavos', 'valorUnitario', 'valorDeCatalogo'];
const entorno = usarEntornoApi();
let e: EscenarioDeAsignaciones;
let articuloId = '';
let bodegaId = '';
let contraparteId = '';
let sinCostos: ClienteApi;

const propietario = () => propietarioDe(e);

async function fijar(valor: string): Promise<void> {
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.siembras.cuenta.empresaId });
  const respuesta = await entorno.soporte.put(`/api/configuracion/${PORCENTAJE}`, {
    nivel: 'empresa',
    valor,
    motivo: 'Prueba',
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(204);
}

const porcentaje = () =>
  cicloConContratoDe(e, contraparteId, {
    formaDeRenta: 'especie_porcentaje',
    periodicidad: 'por_cosecha',
    cantidadPorPeriodo: null,
    porcentajeDeCosecha: '20',
  });

const devengar = (contratoId: string, cicloId: string, cantidad: string) =>
  propietario().post(
    `${RUTA}/renta-en-especie`,
    cuerpoDeRentaDe(e, { contratoId, articuloId, cicloId }, { cantidad, valorUnitario: '2.00' }),
  );

async function cosechar(cicloId: string, cantidad: string): Promise<string> {
  const cosecha = await propietario().post(COSECHAS, {
    cicloId,
    fecha: '2026-05-20',
    bodegaId,
    renglones: [{ articuloId, cantidad, metodoDeMedicion: 'bascula' }],
  });
  expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);
  return cosecha.cuerpo.id as string;
}

/** Devengó 30 de una renta que sobre 100 cosechados solo admite 20, y luego el tope pasa a duro. */
async function cicloConExceso() {
  await fijar('estimado_mensual_con_ajuste');
  const { cicloId, contratoId } = await porcentaje();
  const cosechaId = await cosechar(cicloId, '100');
  expect((await devengar(contratoId, cicloId, '30')).estado).toBe(201);
  await fijar('a_la_cosecha');
  return { cicloId, contratoId, cosechaId };
}

const sinMontos = (cuerpo: unknown) => {
  const texto = JSON.stringify(cuerpo);
  for (const prohibido of PROHIBIDOS) expect(texto).not.toContain(prohibido);
};

beforeAll(async () => {
  e = await armarEscenarioDeAsignaciones(entorno, 'cierresinmontos');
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
  contraparteId = await crearTerceroDePrueba(propietario(), 'Dueño de la Tierra, S. A.');
  sinCostos = await crearUsuarioConPermisos(entorno, e.siembras.cuenta, {
    ...{ nombres: 'Sinmontos', apellidos: 'Errores' },
    permisos: [
      'cultivos.ciclos.ver',
      'cultivos.ciclos.cerrar',
      'cultivos.cosechas.ver',
      'cultivos.cosechas.anular',
      'parcelas.contratos.ver',
    ],
  });
  const usuarioId = (await sinCostos.get('/api/sesion')).cuerpo.usuario.id as string;
  await propietario().put(`/api/empresas/localidades/accesos/${usuarioId}`, { localidadIds: [e.siembras.localidadId] });
  await propietario().put(`/api/inventarios/bodegas/accesos/${usuarioId}`, { bodegaIds: [bodegaId] });
});

afterAll(async () => {
  await entorno.soporte.delete(`/api/configuracion/${PORCENTAJE}?nivel=empresa&motivo=Limpieza`);
});

describe('errores de la renta sin montos', () => {
  it('cerrar con la renta pasada de la cosecha no muestra montos sin costos.ver', async () => {
    const { cicloId } = await cicloConExceso();

    const rechazo = await sinCostos.post(`${RUTA_DE_CICLOS}/${cicloId}/cerrar`, {});

    expect(rechazo.cuerpo.error?.codigo, JSON.stringify(rechazo.cuerpo)).toBe('renta_excede_la_cosecha_al_cerrar');
    expect(rechazo.cuerpo.error.detalles).toMatchObject({ porcentaje: '20.00', tope: '20.0000', devengado: '30.0000' });
    sinMontos(rechazo.cuerpo);
  });

  it('anular la cosecha con renta devengada no muestra montos sin costos.ver, pero sí las cantidades', async () => {
    const { cosechaId } = await cicloConExceso();

    const rechazo = await sinCostos.post(`${COSECHAS}/${cosechaId}/anular`, { motivo: 'Error de báscula' });

    expect(rechazo.cuerpo.error?.codigo, JSON.stringify(rechazo.cuerpo)).toBe('cosecha_con_renta_devengada');
    expect(rechazo.cuerpo.error.detalles.devengos).toEqual([
      { asignacionId: expect.any(String), mes: expect.any(String), cantidad: '30.0000' },
    ]);
    sinMontos(rechazo.cuerpo);
  });

  it('con costos.ver el cuerpo trae las mismas cantidades', async () => {
    const { cicloId } = await cicloConExceso();

    const rechazo = await propietario().post(`${RUTA_DE_CICLOS}/${cicloId}/cerrar`, {});

    expect(rechazo.cuerpo.error?.codigo, JSON.stringify(rechazo.cuerpo)).toBe('renta_excede_la_cosecha_al_cerrar');
    expect(rechazo.cuerpo.error.detalles).toMatchObject({ tope: '20.0000', devengado: '30.0000' });
  });
});
