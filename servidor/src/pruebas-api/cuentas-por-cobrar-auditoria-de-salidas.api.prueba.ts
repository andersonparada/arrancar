/** CIERRE-2: la auditoría de Ventas no dice el detalle de una salida a quien no puede ver las salidas. */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { contado, prepararGuardado, type EscenarioDeGuardado } from './soporte/escenario-de-dinero-guardado.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { P } from './ventas-y-cobros.soporte.js';

const HOY = '2026-12-05';
/** La auditoría fecha con el reloj de la base, que no se congela: se pide alrededor del día real. */
const dia = (dias: number) => new Date(Date.now() + dias * 86_400_000).toISOString().slice(0, 10);
const PERIODO = `desde=${dia(-2)}&hasta=${dia(2)}`;
const SALIDAS = `/api/${P}/salidas-de-valores`;
const entorno = usarEntornoApi();
let e: EscenarioDeGuardado;

beforeAll(async () => {
  e = await prepararGuardado(entorno, {
    nombre: 'AuditoriaDeSalidas',
    modulos: ['terceros', 'cuentas-por-cobrar'],
    desde: HOY,
  });
  await contado(e, 500);
  const salida = await e.dueno.post(SALIDAS, {
    destino: 'dueno',
    entregadoA: 'Ana',
    motivo: 'Retiro',
    efectivo: '100.00',
  });
  expect(salida.estado, JSON.stringify(salida.cuerpo)).toBe(201);
  const anulada = await e.dueno.post(`${SALIDAS}/${salida.cuerpo.id}/anular`, { motivo: 'No salió' });
  expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
});

afterAll(() => {
  vi.useRealTimers();
});

const lector = (nombres: string, permisos: string[]) =>
  crearUsuarioConPermisos(entorno, e.cuenta, {
    nombres,
    apellidos: 'Auditora',
    permisos: ['auditoria.ver', 'cajas.ver', 'cajas.ver-todas', ...permisos].map((permiso) => `${P}.${permiso}`),
  });

async function anulacionVista(cliente: ClienteApi) {
  const hoja = await cliente.get(`/api/${P}/reportes/auditoria?${PERIODO}`);
  expect(hoja.estado, JSON.stringify(hoja.cuerpo)).toBe(200);
  const filas: Record<string, unknown>[] = hoja.cuerpo.secciones[0].filas;
  return filas.find((fila) => fila.recurso === 'salidas-de-valores' && fila.accion === 'anular');
}

describe('las salidas del dinero guardado en la auditoría de Ventas', () => {
  it('sale sin su detalle, y con él para quien sí puede ver las salidas', async () => {
    // El límite de inicios de sesión empezó a contar con la hora real: los lectores entran dos minutos después de ella.
    vi.useRealTimers();
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 120_000 });
    const sinVer = await lector('Lucia', []);
    const viendo = await lector('Marta', ['salidas-de-valores.ver']);

    expect(await anulacionVista(sinVer)).toMatchObject({ detalle: null });
    expect((await anulacionVista(viendo))?.detalle).toBeTruthy();
  });
});
