/** QA-R: Bancos no ofrece eliminar ni reclasificar un egreso con costos asignados, con Cultivos encendido o apagado. */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_ASIGNACIONES as RUTA,
  armarEscenarioDeAsignaciones,
  cuerpoDeAsignacion,
  nuevoCicloDe,
  propietarioDe,
  registrarEgreso,
  type EscenarioDeAsignaciones,
} from './soporte/escenario-de-asignaciones.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';

const entorno = usarEntornoApi();
let e: EscenarioDeAsignaciones;

beforeAll(async () => {
  instalarDestinoFalso();
  e = await armarEscenarioDeAsignaciones(entorno, 'asignabancos');
});

afterAll(() => vi.restoreAllMocks());

const nota = async (id: string) => (await propietarioDe(e).get(`/api/bancos/notas/${id}`)).cuerpo;

describe('un egreso con costos asignados', () => {
  it('no ofrece eliminar ni reclasificar, tampoco con Cultivos apagado; otro egreso sí', async () => {
    const libre = await registrarEgreso(e, '100.00');
    const id = await registrarEgreso(e, '200.00');
    const cicloId = await nuevoCicloDe(e);
    const asignada = await propietarioDe(e).post(
      RUTA,
      cuerpoDeAsignacion(e, { origen: 'movimiento_bancario', origenId: id, cicloId, monto: '50.00' }),
    );
    expect(asignada.estado, JSON.stringify(asignada.cuerpo)).toBe(201);
    const sinLasDos = { puedeEliminar: false, puedeReclasificar: false };

    expect(await nota(id)).toMatchObject(sinLasDos);
    expect(await nota(libre)).toMatchObject({ puedeEliminar: true, puedeReclasificar: true });

    const url = `/api/plataforma/cuentas/${e.siembras.cuenta.cuentaId}/modulos/cultivos`;
    expect((await entorno.soporte.delete(url)).estado).toBeLessThan(300);
    try {
      expect(await nota(id)).toMatchObject(sinLasDos);
    } finally {
      await entorno.soporte.put(url);
    }
  });
});
