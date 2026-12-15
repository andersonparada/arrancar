/**
 * El presupuesto al dividir un ciclo (CU-6dc, §22.3, respuesta del representante del 2026-12-14): el origen siempre se
 * rebaja, el nuevo recibe lo rebajado si se pide, de todos los meses, y deshacer lo devuelve.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import {
  RUTA_DE_ASIGNACIONES,
  armarEscenarioDeAsignaciones,
  cuerpoDeAsignacion,
  propietarioDe,
  registrarFactura,
  type EscenarioDeAsignaciones,
} from './soporte/escenario-de-asignaciones.js';
import { RUTA_DE_CICLOS, crearParcelaSembrable, cuerpoDeCiclo } from './soporte/escenario-de-ciclos.js';

const RUTA = '/api/cultivos/divisiones';
const entorno = usarEntornoApi();
let e: EscenarioDeAsignaciones;
let contador = 0;

const propietario = () => propietarioDe(e);

beforeAll(async () => {
  instalarDestinoFalso();
  e = await armarEscenarioDeAsignaciones(entorno, 'divpresupuesto');
});

/** Un ciclo de 4,000 m², en curso, con Q100.00 de costo (para poder dividirlo). */
async function fincaNueva() {
  contador += 1;
  const localidadId = await crearLocalidadDePrueba(propietario(), `DVP-${contador}`);
  const escenario = { ...e.siembras, localidadId };
  const parcelaId = await crearParcelaSembrable(escenario, { codigo: `DP-${contador}`, uso: 'cultivo_anual' });
  const ciclo = await propietario().post(
    RUTA_DE_CICLOS,
    cuerpoDeCiclo(escenario, parcelaId, {
      codigo: `DVP-C${contador}`,
      fechaDeSiembraPlaneada: '2026-02-01',
      parcelas: [{ parcelaId, cantidad: '4000', unidad: 'm2' }],
    }),
  );
  expect(ciclo.estado, JSON.stringify(ciclo.cuerpo)).toBe(201);
  const cicloId = ciclo.cuerpo.id as string;
  const { lineaId } = await registrarFactura(e, { fechaEmision: '2026-03-10', fechaRecepcion: '2026-03-10' });
  const cuerpo = cuerpoDeAsignacion(e, { origen: 'linea_de_compra', origenId: lineaId, monto: '100', cicloId });
  expect((await propietario().post(RUTA_DE_ASIGNACIONES, cuerpo)).estado).toBe(201);
  return { parcelaId, cicloId };
}

const cuerpoDeDivision = (parcelaId: string, cambios: Record<string, unknown> = {}) => ({
  fecha: '2026-07-01',
  codigo: `DVP-N${(contador += 1)}`,
  nombre: 'Milpa para silo',
  parcelas: [{ parcelaId, cantidad: '1000', unidad: 'm2' }],
  ...cambios,
});

const dividir = (cicloId: string, cuerpo: Record<string, unknown>) =>
  propietario().post(`${RUTA_DE_CICLOS}/${cicloId}/dividir`, cuerpo);

describe('el presupuesto al dividir', () => {
  const presupuestoDe = async (cicloId: string) =>
    (
      (await propietario().get(`${RUTA_DE_CICLOS}/${cicloId}/presupuesto`)).cuerpo as Array<{
        mes: string;
        monto: string;
      }>
    ).map((r) => [r.mes, r.monto]);

  const conPresupuesto = async () => {
    const finca = await fincaNueva();
    const renglon = (mes: string) => ({ rubroId: e.rubroId, concepto: 'Abono', mes, monto: '100.00' });
    for (const mes of ['2026-06-01', '2026-07-01', '2026-09-01'])
      expect((await propietario().post(`${RUTA_DE_CICLOS}/${finca.cicloId}/presupuesto`, renglon(mes))).estado).toBe(
        201,
      );
    return finca;
  };

  it('con la bandera el origen se rebaja y el nuevo recibe lo rebajado de todos los meses, en una sola solicitud', async () => {
    const { parcelaId, cicloId } = await conPresupuesto();

    const respuesta = await dividir(cicloId, cuerpoDeDivision(parcelaId, { copiarPresupuesto: true }));

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(await presupuestoDe(respuesta.cuerpo.cicloNuevoId)).toEqual([
      ['2026-06-01', '25.00'],
      ['2026-07-01', '25.00'],
      ['2026-09-01', '25.00'],
    ]);
    expect(await presupuestoDe(cicloId)).toEqual([
      ['2026-06-01', '75.00'],
      ['2026-07-01', '75.00'],
      ['2026-09-01', '75.00'],
    ]);
  });

  it('con la bandera apagada el origen igual se rebaja y el nuevo nace sin presupuesto', async () => {
    const { parcelaId, cicloId } = await conPresupuesto();

    const respuesta = await dividir(cicloId, cuerpoDeDivision(parcelaId, { copiarPresupuesto: false }));

    expect(await presupuestoDe(respuesta.cuerpo.cicloNuevoId)).toEqual([]);
    expect(await presupuestoDe(cicloId)).toHaveLength(3);
    expect((await presupuestoDe(cicloId))[0]).toEqual(['2026-06-01', '75.00']);
  });

  it('deshacer devuelve al origen lo rebajado, también si se editó o se borró el renglón', async () => {
    const { parcelaId, cicloId } = await conPresupuesto();
    const respuesta = await dividir(cicloId, cuerpoDeDivision(parcelaId, { copiarPresupuesto: true }));
    const [primero, segundo] = (await propietario().get(`${RUTA_DE_CICLOS}/${cicloId}/presupuesto`)).cuerpo;
    expect(
      (
        await propietario().put(`${RUTA_DE_CICLOS}/${cicloId}/presupuesto/${primero.id}`, {
          ...primero,
          monto: '90.00',
        })
      ).estado,
    ).toBe(200);
    expect((await propietario().delete(`${RUTA_DE_CICLOS}/${cicloId}/presupuesto/${segundo.id}`)).estado).toBe(204);

    const anulada = await propietario().post(`${RUTA}/${respuesta.cuerpo.id}/anular`, { motivo: 'Me equivoqué' });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(await presupuestoDe(cicloId)).toEqual([
      ['2026-06-01', '115.00'],
      ['2026-07-01', '25.00'],
      ['2026-09-01', '100.00'],
    ]);
  });

  it('la auditoría de dividir trae el presupuesto del origen como estaba', async () => {
    const { parcelaId, cicloId } = await conPresupuesto();
    const respuesta = await dividir(cicloId, cuerpoDeDivision(parcelaId, {}));

    const [dividida] = await comoPropietario<{ anterior: { presupuesto: unknown[] } }>(
      `select anterior from core.auditoria where registro_id = $1 and accion = 'dividir'`,
      [respuesta.cuerpo.id],
    );
    expect(dividida!.anterior.presupuesto).toHaveLength(3);
  });
});
