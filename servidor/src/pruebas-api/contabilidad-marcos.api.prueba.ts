import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar } from './soporte/escenario-de-documentos.js';
import {
  RUTA_DE_ESTADOS,
  RUTA_DE_MARCOS,
  prepararEscenarioDeEstados,
  type EscenarioDeEstados,
} from './soporte/escenario-de-estados-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let escenario: EscenarioDeEstados;

const propietario = () => escenario.cuenta.propietario;
const rotuloDelBalance = async (corte: string) =>
  (await propietario().get(`${RUTA_DE_ESTADOS}/balance-general?corte=${corte}`)).cuerpo.rotulo;

beforeAll(async () => {
  escenario = await prepararEscenarioDeEstados(entorno, 'marcoscontables');
});

describe('marcos contables por API', () => {
  it('al iniciar la contabilidad el marco del ejercicio queda fijado con el de la instalación de ese momento', async () => {
    const lista = await propietario().get(RUTA_DE_MARCOS);

    expect(lista.estado).toBe(200);
    expect(lista.cuerpo).toMatchObject({
      marcos: [{ desdeEjercicio: 2026, marco: 'niif_pymes', edicion: '2015' }],
      marcoPorOmision: 'niif_pymes',
    });
  });

  it('con partidas en el ejercicio no se puede fijar el marco', async () => {
    const respuesta = await propietario().put(`${RUTA_DE_MARCOS}/2026`, { marco: 'base_fiscal' });

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('marco_con_partidas_en_el_ejercicio');
  });

  it('fija el marco de un ejercicio sin partidas con la edición que le toca y rotula los estados desde entonces', async () => {
    const creado = await propietario().put(`${RUTA_DE_MARCOS}/2027`, { marco: 'niif_pymes' });

    expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(200);
    expect(creado.cuerpo).toMatchObject({ desdeEjercicio: 2027, marco: 'niif_pymes', edicion: '2025' });
    expect(await rotuloDelBalance('2026-12-31')).toContain('edición 2015');
    expect(await rotuloDelBalance('2027-12-31')).toContain('tercera edición (2025)');
  });

  it('desde el ejercicio 2027 no acepta la edición 2015', async () => {
    const respuesta = await propietario().put(`${RUTA_DE_MARCOS}/2028`, { marco: 'niif_pymes', edicion: '2015' });

    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('marco_invalido');
  });

  it('cambiarlo deja la fila anterior en la auditoría y rotula como base fiscal', async () => {
    const cambiado = await propietario().put(`${RUTA_DE_MARCOS}/2027`, { marco: 'base_fiscal' });

    expect(cambiado.estado).toBe(200);
    expect(await rotuloDelBalance('2028-12-31')).toBe('Preparados sobre base fiscal');
    const auditoria = await consultar<{ accion: string; anterior: { marco: string; edicion: string } }>(
      `select accion, anterior from core.auditoria where recurso = 'contabilidad.marcos' and registro_id = $1`,
      [`${escenario.cuenta.empresaId}:2027`],
    );
    expect(auditoria).toHaveLength(1);
    expect(auditoria[0]).toMatchObject({ accion: 'corregir', anterior: { marco: 'niif_pymes', edicion: '2025' } });
  });

  it('la lista trae el rótulo de cada marco', async () => {
    const lista = await propietario().get(RUTA_DE_MARCOS);

    expect(lista.cuerpo.marcos).toMatchObject([
      { desdeEjercicio: 2026, marco: 'niif_pymes', edicion: '2015' },
      { desdeEjercicio: 2027, marco: 'base_fiscal', edicion: null, rotulo: 'Preparados sobre base fiscal' },
    ]);
  });

  it('la base fiscal no lleva edición', async () => {
    const respuesta = await propietario().put(`${RUTA_DE_MARCOS}/2030`, { marco: 'base_fiscal', edicion: '2015' });

    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('marco_invalido');
  });

  it('ver pide inicio.ver y cambiar pide inicio.editar', async () => {
    const lector = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
      nombres: 'Solo',
      apellidos: 'Marcos',
      permisos: ['contabilidad.inicio.ver'],
    });

    expect((await lector.get(RUTA_DE_MARCOS)).estado).toBe(200);
    expect((await lector.put(`${RUTA_DE_MARCOS}/2029`, { marco: 'niif_pymes' })).estado).toBe(403);
  });
});
