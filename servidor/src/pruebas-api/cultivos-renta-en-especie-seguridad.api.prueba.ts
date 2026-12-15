/**
 * Seguridad de la renta en especie (CU-5d): los permisos de la ruta, de costos y de contratos (S-2), el alcance por
 * localidad y el aislamiento entre empresas.
 */
import { beforeAll, describe, expect, it } from 'vitest';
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
import { crearTerceroDePrueba } from './soporte/escenario-de-contratos.js';
import { cicloConContratoDe, cuerpoDeRentaDe } from './soporte/escenario-de-renta-en-especie.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let e: EscenarioDeAsignaciones;
let ajena: EscenarioDeAsignaciones;
let articuloId = '';
let contraparteId = '';
let sinContratos: ClienteApi;
let sinCrear: ClienteApi;
let sinCostos: ClienteApi;
let sinLaLocalidad: ClienteApi;

const costosDe = async (cicloId: string) => (await propietarioDe(e).get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo;
const cicloConContrato = () => cicloConContratoDe(e, contraparteId);
const cuerpoDeRenta = (contratoId: string, destino: Record<string, unknown>) =>
  cuerpoDeRentaDe(e, { contratoId, articuloId, ...destino });

beforeAll(async () => {
  e = await armarEscenarioDeAsignaciones(entorno, 'rentaseguridad');
  ajena = await armarEscenarioDeAsignaciones(entorno, 'rentaajena');
  const referencias = await crearReferencias(propietarioDe(e));
  articuloId = await crearArticuloDe(e.siembras.cuenta, referencias, { tipoDeInventario: 'producto_terminado' });
  contraparteId = await crearTerceroDePrueba(propietarioDe(e), 'Dueño de la Tierra, S. A.');
  const crear = ['cultivos.asignaciones.ver', 'cultivos.asignaciones.crear'];
  const usuario = (nombres: string, permisos: string[]) =>
    crearUsuarioConPermisos(entorno, e.siembras.cuenta, { nombres, apellidos: 'Deprueba', permisos });
  sinContratos = await usuario('Rentasincontratos', [...crear, 'cultivos.costos.ver']);
  sinCrear = await usuario('Rentasincrear', [crear[0]!, 'cultivos.costos.ver', 'parcelas.contratos.ver']);
  sinCostos = await usuario('Rentasincostos', [...crear, 'parcelas.contratos.ver']);
  sinLaLocalidad = await usuario('Rentasinlocalidad', [...crear, 'cultivos.costos.ver', 'parcelas.contratos.ver']);
});

describe('seguridad de la renta en especie', () => {
  it('sin los permisos de la ruta, de costos o de contratos responde 403', async () => {
    const { cicloId, contratoId } = await cicloConContrato();
    const cuerpo = cuerpoDeRenta(contratoId, { cicloId });

    const respuestas = await Promise.all(
      [sinCrear, sinCostos, sinContratos].map((cliente) => cliente.post(`${RUTA}/renta-en-especie`, cuerpo)),
    );

    expect(respuestas.map((r) => r.estado)).toEqual([403, 403, 403]);
    expect(respuestas.map((r) => r.cuerpo.error.codigo)).toEqual([
      'sin_permiso',
      'sin_permiso_de_costos',
      'sin_permiso_del_origen',
    ]);
    expect((await costosDe(cicloId)).filas).toEqual([]);
  });

  it('un operador sin la localidad no devenga contra su ciclo ni su bolsa: no lo ve', async () => {
    const { cicloId, contratoId } = await cicloConContrato();
    const bolsa = cuerpoDeRenta(contratoId, { cicloId: null, localidadId: e.siembras.localidadId });

    const aCiclo = await sinLaLocalidad.post(`${RUTA}/renta-en-especie`, cuerpoDeRenta(contratoId, { cicloId }));
    const aLaBolsa = await sinLaLocalidad.post(`${RUTA}/renta-en-especie`, bolsa);

    expect([aCiclo.estado, aLaBolsa.estado]).toEqual([404, 404]);
    expect((await costosDe(cicloId)).filas).toEqual([]);
  });

  it('otra empresa no ve el contrato ni el ciclo de esta: 404', async () => {
    const { cicloId, contratoId } = await cicloConContrato();

    const ajeno = await propietarioDe(ajena).post(`${RUTA}/renta-en-especie`, {
      ...cuerpoDeRentaDe(ajena, { contratoId, articuloId, cicloId }),
    });

    expect(ajeno.estado).toBe(404);
    expect((await costosDe(cicloId)).filas).toEqual([]);
  });
});
