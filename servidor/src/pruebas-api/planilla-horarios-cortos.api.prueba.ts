/**
 * SABADO-2: el horario corto de la empresa y de cada cuadrilla, por la API (`diseno-dia-de-la-cuadrilla.md` §6.4).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import * as dias from './planilla-dias.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';

const entorno = usarEntornoApi();
const RUTA = '/api/planilla/horarios-cortos';
const MOTIVO = 'Así se trabaja en la finca';

let de: dias.EscenarioDelDia;
let cuadrillaId: string;

const horario = (cambios: Record<string, unknown> = {}) => ({
  ...{ cuadrillaId: null, diaDeLaSemana: 6, modo: 'corto', horas: '4', vigenteDesde: '2026-01-01', motivo: MOTIVO },
  ...cambios,
});

beforeAll(async () => {
  de = await dias.prepararElDia(entorno, 'El horario corto', 'propietariohorariocorto');
  cuadrillaId = await dias.nuevaCuadrilla(de.cuenta, de.escenario);
}, 180_000);

describe('el horario corto', () => {
  it('se define para la empresa y para una cuadrilla, y se consulta lo que rige', async () => {
    const api = de.cuenta.propietario;
    const deLaEmpresa = await api.post(RUTA, horario());
    expect(deLaEmpresa.estado, JSON.stringify(deLaEmpresa.cuerpo)).toBe(201);
    const suyo = await api.post(RUTA, horario({ cuadrillaId, horas: '5' }));
    expect(suyo.estado, JSON.stringify(suyo.cuerpo)).toBe(201);

    const consulta = await api.get(`${RUTA}?cuadrillaId=${cuadrillaId}`);

    expect(consulta.cuerpo.rigen).toEqual([
      expect.objectContaining({ diaDeLaSemana: 6, modo: 'corto', horas: '5.00', deLaCuadrilla: true }),
    ]);
    expect(consulta.cuerpo.horarios).toHaveLength(2);
    await api.post(`${RUTA}/${suyo.cuerpo.id}/anular`, { motivo: 'Se escribió mal la hora' });
    const despues = await api.get(`${RUTA}?cuadrillaId=${cuadrillaId}`);
    expect(despues.cuerpo.rigen).toEqual([expect.objectContaining({ horas: '4.00', deLaCuadrilla: false })]);
  });

  it('pide motivo, no repite la fecha, deja auditoría y no se borra', async () => {
    const api = de.cuenta.propietario;

    expect((await api.post(RUTA, horario({ motivo: 'corto' }))).estado).toBe(400);
    expect((await api.post(RUTA, horario())).estado).toBe(409);
    const [auditoria] = await comoPropietario<{ cuantas: number }>(
      `select count(*)::int as cuantas from core.auditoria where recurso = 'planilla.horarios-cortos'`,
      [],
    );
    expect(auditoria!.cuantas).toBe(3);
    const [puede] = await comoPropietario<{ puede: boolean }>(
      `select has_table_privilege('arrancar_app', 'planilla.horarios_cortos', 'delete') as puede`,
      [],
    );
    expect(puede!.puede).toBe(false);
  });

  it('una cuadrilla con horario no se elimina y otra empresa no lo ve', async () => {
    const otra = await dias.nuevaCuadrilla(de.cuenta, de.escenario);
    await de.cuenta.propietario.post(RUTA, horario({ cuadrillaId: otra, diaDeLaSemana: 5 }));

    const borrado = await de.cuenta.propietario.delete(`/api/planilla/cuadrillas/${otra}`);
    const ajena = await dias.prepararElDia(entorno, 'La otra finca', 'propietariootrohorario');

    expect(borrado.cuerpo.error.mensaje).toBe('Esa cuadrilla tiene un horario corto: ciérrela en lugar de eliminarla.');
    expect((await ajena.cuenta.propietario.get(RUTA)).cuerpo.horarios).toEqual([]);
    expect((await ajena.cuenta.propietario.get(`${RUTA}?cuadrillaId=${otra}`)).estado).toBe(404);
  });
});
