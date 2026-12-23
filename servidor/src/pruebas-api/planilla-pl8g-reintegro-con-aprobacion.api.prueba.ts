/**
 * PL-8g (§37.29, 2): pagar un reintegro «por pagar» con la aprobación de Bancos. Decide la fecha del pago, no la del
 * registro, y a quien no lo registró no se le bloquea: se le avisa.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { SIN_APROBACIONES, fijarAprobaciones } from './soporte/aprobaciones-de-bancos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import type { CuentaDePrueba } from './soporte/escenarios.js';
import { RUTA_DE_DESCUENTOS as RUTA } from './planilla-descuentos.soporte.js';
import { prepararReintegrosPorPagar } from './planilla-pl8g-reintegros.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let pagador: ClienteApi;
let cuentaBancariaId: string;
let prestamo: string;

const aprobaciones = (notas: boolean) =>
  fijarAprobaciones(entorno, cuenta.empresaId, {
    ...SIN_APROBACIONES,
    ...(notas && { notas_de_debito: true, niveles: [{ desde: '250.00', aprobadores: 1 }] }),
  });
const DIA = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guatemala' });
const ayer = () => DIA.format(new Date(Date.now() - 86_400_000));

beforeAll(async () => {
  ({ cuenta, cuentaBancariaId, pagador, prestamo } = await prepararReintegrosPorPagar(entorno));
});

afterAll(() => aprobaciones(false));

async function porPagar(monto: string): Promise<string> {
  const respuesta = await cuenta.propietario.post(`${RUTA}/${prestamo}/reintegros`, {
    monto,
    motivo: 'Se descontó de más en la planilla',
    forma: 'por_banco',
    fecha: ayer(),
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
}
const pagar = (quien: ClienteApi, reintegroId: string) =>
  quien.post(`${RUTA}/${prestamo}/reintegros/${reintegroId}/pagar`, { forma: 'transferencia', cuentaBancariaId });

describe('pagar un reintegro con la aprobación de Bancos', () => {
  it('cuenta lo pagado hoy a la misma persona: quien lo registró ayer no lo paga y otra sí, con aviso', async () => {
    const grande = await porPagar('200.00');
    const chico = await porPagar('100.00');
    await aprobaciones(true);
    const primero = await pagar(pagador, chico);
    expect(primero.estado, JSON.stringify(primero.cuerpo)).toBe(200);
    expect(primero.cuerpo.advertencias).toEqual([]);

    const rechazado = await pagar(cuenta.propietario, grande);
    const pagado = await pagar(pagador, grande);

    expect(rechazado.cuerpo.error.codigo).toBe('reintegro_requiere_aprobacion_en_bancos');
    expect(pagado.estado, JSON.stringify(pagado.cuerpo)).toBe(200);
    expect(pagado.cuerpo.advertencias).toContainEqual(
      expect.objectContaining({ codigo: 'requiere_aprobacion_en_bancos' }),
    );
  });
});
