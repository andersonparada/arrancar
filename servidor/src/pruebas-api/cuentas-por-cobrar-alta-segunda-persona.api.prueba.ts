/**
 * Finca ALTA-3: lo que la hoja de alta le pide a la segunda persona con acceso total, recién creada: autorizar la
 * anulación de la venta de prueba y explicar como «Saldo inicial» el efectivo que contó la dueña.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  anularSinCaja,
  contado,
  guardadoAl,
  prepararGuardado,
  type EscenarioDeGuardado,
} from './soporte/escenario-de-dinero-guardado.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { CONTRASENA_DE_PRUEBA } from './soporte/escenarios.js';
import { partesDeLaVenta } from './ventas-vcj8.soporte.js';
import { P } from './ventas-y-cobros.soporte.js';

const CONTEOS = `/api/${P}/conteos-de-valores`;
const HOY = '2026-12-05';
const entorno = usarEntornoApi();
let e: EscenarioDeGuardado;

beforeAll(async () => {
  e = await prepararGuardado(entorno, { nombre: 'AltaDos', modulos: ['terceros', 'cuentas-por-cobrar'], desde: HOY });
  await comoPropietario('insert into core.usuario_permisos (cuenta_id, usuario_id, permiso) values ($1, $2, $3)', [
    ...[e.cuenta.cuentaId, e.autoriza.id, `${P}.ajustes-de-conteo.crear`],
  ]);
});

afterAll(() => {
  vi.useRealTimers();
});

describe('alta de la finca con dos personas con acceso total', () => {
  it('la dueña no anula sola la venta de prueba; la autoriza la segunda persona', async () => {
    const venta = await contado(e, 50);
    const partes = await partesDeLaVenta(venta.id, { devueltoCon: 'efectivo' });

    const sola = await e.dueno.post(`/api/${P}/autorizaciones`, {
      ...{ cajaId: e.cajaDirectaId, accion: 'anular_venta' },
      ...{ usuario: e.usuarioDelDueno, contrasena: CONTRASENA_DE_PRUEBA },
      anulacionDeVenta: {
        ...{ ventaId: venta.id, motivo: 'Prueba del alta', mercaderia: null },
        devolucion: { recibio: 'Cliente', partes },
      },
    });
    expect(sola.cuerpo.error.codigo).toBe('autoanulacion_no_permitida');

    await anularSinCaja(e, { venta, devueltoCon: 'efectivo' });
    expect((await guardadoAl(e, HOY)).efectivo).toBe('0.00');
  });

  it('la dueña cuenta y no puede explicar la diferencia; la segunda persona la explica como saldo inicial', async () => {
    const conteo = await e.dueno.post(CONTEOS, { efectivo: '600.00' });
    const ajustes = `${CONTEOS}/${conteo.cuerpo.id}/ajustes`;

    const inicial = { tipo: 'saldo_inicial', motivo: 'Lo que había al empezar' };

    const deQuienConto = await e.dueno.post(ajustes, inicial);
    expect(deQuienConto.cuerpo.error.codigo).toBe('quien_conto_no_ajusta');

    const deLaSegunda = await e.autoriza.cliente.post(ajustes, inicial);
    expect(deLaSegunda.estado, JSON.stringify(deLaSegunda.cuerpo)).toBe(201);
    expect((await guardadoAl(e, HOY)).efectivo).toBe('600.00');
  });
});
