/**
 * CU-6e, paso 1: la política del costo tardío se fija al dividir y la fecha del hecho de cada fila del auxiliar
 * (`diseno-cultivos.md` §22.3 y el diseño de datos de CU-6e).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import {
  RUTA_DE_ASIGNACIONES,
  armarEscenarioDeAsignaciones,
  propietarioDe,
  type EscenarioDeAsignaciones,
} from './soporte/escenario-de-asignaciones.js';
import {
  FECHA_DEL_COSTO,
  VARIABLE_DE_POLITICA,
  ayudantesDeDivision,
  fijarPoliticaDeCostoTardio,
} from './soporte/escenario-de-costo-tardio.js';

const entorno = usarEntornoApi();
let e: EscenarioDeAsignaciones;
let ayudantes: ReturnType<typeof ayudantesDeDivision>;

beforeAll(async () => {
  instalarDestinoFalso();
  e = await armarEscenarioDeAsignaciones(entorno, 'divpolitica');
  ayudantes = ayudantesDeDivision(e);
});

describe('la política del costo tardío', () => {
  it('cambiarla exige motivo y se fija en cada división nueva sin cambiar las anteriores', async () => {
    const empresaId = e.siembras.cuenta.empresaId;
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId });
    const sinMotivo = await entorno.soporte.put(`/api/configuracion/${VARIABLE_DE_POLITICA}`, {
      nivel: 'empresa',
      valor: 'al_origen',
    });
    expect(sinMotivo.estado).toBe(400);
    const primero = await ayudantes.cicloConCosto();
    const segundo = await ayudantes.cicloConCosto();
    const alInicio = await ayudantes.dividir(primero);

    await fijarPoliticaDeCostoTardio(entorno, empresaId, 'al_origen');
    const despues = await ayudantes.dividir(segundo);
    await entorno.soporte.delete(`/api/configuracion/${VARIABLE_DE_POLITICA}?nivel=empresa&motivo=Prueba`);

    expect(alInicio.politicaDeCostoTardio).toBe('repartir');
    expect(despues.politicaDeCostoTardio).toBe('al_origen');
    const ficha = await propietarioDe(e).get(`/api/cultivos/divisiones/${alInicio.id}`);
    expect(ficha.cuerpo.politicaDeCostoTardio).toBe('repartir');
  });
});

describe('la fecha del hecho de las filas del auxiliar', () => {
  it('una reversa lleva la fecha del hecho de su original y no la del día en que se anula', async () => {
    const { cicloId } = await ayudantes.cicloSinCosto();
    const asignada = await ayudantes.asignar(cicloId, '40');
    expect(asignada.estado, JSON.stringify(asignada.cuerpo)).toBe(201);
    const anulada = await propietarioDe(e).post(`${RUTA_DE_ASIGNACIONES}/${asignada.cuerpo.id}/anular`, {
      motivo: 'Error',
    });
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);

    const filas = await ayudantes.filasDe(cicloId);

    const original = filas.find((fila) => !fila.esReversa);
    const reversa = filas.find((fila) => fila.esReversa);
    expect(original).toMatchObject({ fecha: FECHA_DEL_COSTO, fechaDelHecho: FECHA_DEL_COSTO });
    expect(reversa?.fechaDelHecho).toBe(FECHA_DEL_COSTO);
    expect((reversa?.fecha ?? '') > FECHA_DEL_COSTO).toBe(true);
  });
});
