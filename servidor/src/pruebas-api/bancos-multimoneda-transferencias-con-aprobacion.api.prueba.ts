/**
 * MM-B2: una transferencia entre monedas distintas que pide aprobación no se puede solicitar (la solicitud no guarda lo
 * que entra al destino): se rechaza con un error claro; entre cuentas de la misma moneda sigue el camino de siempre.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NIVELES_DE_PRUEBA, SIN_APROBACIONES, fijarAprobaciones } from './soporte/aprobaciones-de-bancos.js';
import { BancosEnDolares, HOY } from './soporte/bancos-en-dolares.js';
import { usarEntornoApi } from './soporte/entorno-api.js';

const entorno = usarEntornoApi();
let e: BancosEnDolares;

beforeAll(async () => {
  e = await BancosEnDolares.preparar(entorno, 'bmta');
  await fijarAprobaciones(entorno, e.con.empresaId, {
    ...SIN_APROBACIONES,
    transferencias: true,
    niveles: NIVELES_DE_PRUEBA,
  });
});

afterAll(() => e?.limpiar());

const cuerpo = (origen: string, destino: string, cambios: Record<string, unknown> = {}) => ({
  cuentaOrigenId: origen,
  cuentaDestinoId: destino,
  fecha: HOY,
  monto: '300.00',
  referencia: null,
  observaciones: null,
  ...cambios,
});

describe('transferencias entre monedas con aprobación', () => {
  it('registrar pide aprobación y solicitarla entre monedas distintas se rechaza con un error claro', async () => {
    const dolares = await e.cuentaConDolares();
    const quetzales = await e.cuentaEn('GTQ');

    const directa = await e.propietario.post(
      '/api/bancos/transferencias',
      cuerpo(dolares.id, quetzales.id, { montoDestino: '2250.00' }),
    );
    expect(directa.estado).toBe(409);
    expect(directa.cuerpo.error.codigo).toBe('requiere_aprobacion');

    const solicitada = await e.propietario.post('/api/bancos/solicitudes', {
      ...cuerpo(dolares.id, quetzales.id),
      tipo: 'transferencia',
    });
    expect(solicitada.estado, JSON.stringify(solicitada.cuerpo)).toBe(422);
    expect(solicitada.cuerpo.error.codigo).toBe('transferencia_entre_monedas_no_se_solicita');
  });

  it('entre cuentas de la misma moneda se solicita normalmente', async () => {
    const una = await e.cuentaEn('GTQ');
    const otra = await e.cuentaEn('GTQ');

    const solicitada = await e.propietario.post('/api/bancos/solicitudes', {
      ...cuerpo(una.id, otra.id),
      tipo: 'transferencia',
    });

    expect(solicitada.estado, JSON.stringify(solicitada.cuerpo)).toBe(201);
  });
});
