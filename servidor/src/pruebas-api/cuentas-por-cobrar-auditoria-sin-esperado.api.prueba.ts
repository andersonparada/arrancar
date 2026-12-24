/** DEMO-6g: la auditoría de Ventas no dice lo esperado de turnos y arqueos sin `arqueos.ver-esperado`. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { TURNOS, armarEscenarioDeCaja, cajaConTurno, type EscenarioDeCaja } from './soporte/escenario-de-caja.js';

const AUDITORIA = `/api/cuentas-por-cobrar/reportes/auditoria?desde=${HOY}&hasta=${HOY}`;

const entorno = usarEntornoApi();
let e: EscenarioDeCaja;
let lector: ClienteApi;

beforeAll(async () => {
  e = await armarEscenarioDeCaja(entorno, 'Auditoria ciega', 'propietarioauditoria');
  const { turnoId } = await cajaConTurno(e.ana, 'Caja auditada');
  const conteo = [{ denominacion: '100.00', cantidad: 1 }];
  await e.ana.post(`${TURNOS}/${turnoId}/arqueos`, { clase: 'de_cierre', conteo });
  expect((await e.ana.post(`${TURNOS}/${turnoId}/cerrar`)).estado).toBe(200);
  lector = await crearUsuarioConPermisos(entorno, e.cuenta, {
    nombres: 'Lucia',
    apellidos: 'Auditora',
    permisos: ['auditoria.ver', 'cajas.ver', 'cajas.ver-todas'].map((permiso) => `cuentas-por-cobrar.${permiso}`),
  });
});

const cierresDe = (cuerpo: { secciones: { filas: Record<string, unknown>[] }[] }) =>
  cuerpo.secciones[0]!.filas.filter((fila) => fila.recurso === 'turnos' && fila.accion === 'cerrar');

describe('lo esperado en la auditoría de Ventas', () => {
  it('el cierre del turno sale sin su detalle, y con él para quien sí lo ve', async () => {
    const sinVerlo = await lector.get(AUDITORIA);
    const viendolo = await e.cuenta.propietario.get(AUDITORIA);

    expect(sinVerlo.estado, JSON.stringify(sinVerlo.cuerpo)).toBe(200);
    expect(cierresDe(sinVerlo.cuerpo)).toEqual([expect.objectContaining({ detalle: null, motivo: null })]);
    expect(cierresDe(viendolo.cuerpo)[0]?.detalle, JSON.stringify(viendolo.cuerpo)).toContain('Esperado');
  });
});
