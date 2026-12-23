/**
 * El retiro de efectivo cuyo cheque el banco ya pagó (QA-R2), sin pagos, con pagos y liquidado: Bancos lo dice con su
 * propia liga, no ofrece anular y aquí y allá se rechaza como cobrado.
 */

import { beforeAll, describe, expect, it } from 'vitest';
import { conciliarElMovimiento } from './soporte/caja-chica-reposiciones.js';
import { EscenarioDePagos } from './soporte/cuentas-por-pagar-pagar.js';
import {
  chequeDelRetiro,
  registrarRetiro,
  retiroConCheque,
  RUTA_DE_RETIROS,
  sembrarPagoDelRetiro,
} from './soporte/cuentas-por-pagar-retiros.js';
import { usarEntornoApi } from './soporte/entorno-api.js';

const entorno = usarEntornoApi();
let e: EscenarioDePagos;

beforeAll(async () => {
  e = await EscenarioDePagos.preparar(entorno, 'cxpretiroscob');
});

const anular = (id: string) => e.propietario().post(`${RUTA_DE_RETIROS}/${id}/anular`, { motivo: 'Error' });

const anularElCheque = async (retiroId: string) =>
  e.propietario().post(`/api/bancos/cheques/${await chequeDelRetiro(retiroId)}/anular`, { motivo: 'Desde Bancos' });

describe('el retiro que el banco ya pagó (QA-R2)', () => {
  const cobrado = async (con: 'sin_pagos' | 'con_pagos' | 'liquidado') => {
    const retiro = await registrarRetiro(e.propietario(), retiroConCheque(e, '100.00'));
    if (con === 'con_pagos')
      await sembrarPagoDelRetiro(retiro.id, (await e.proveedorConCargo()).cargo, { monto: '40.00' });
    if (con === 'liquidado') {
      const cuerpo = { devuelto: '100.00', faltante: '0.00' };
      expect((await e.propietario().post(`${RUTA_DE_RETIROS}/${retiro.id}/liquidar`, cuerpo)).estado).toBe(200);
    }
    await conciliarElMovimiento(retiro.movimiento.id);
    return retiro;
  };

  it.each([
    ['sin_pagos', 'retiro_cobrado', 'Deposite el efectivo que sobre'],
    ['con_pagos', 'retiro_cobrado', 'Deposite el efectivo que sobre'],
    ['liquidado', 'retiro_cobrado_liquidado', 'reabra el retiro'],
  ] as const)('%s: la liga lo dice y aquí y en Bancos se rechaza como cobrado', async (con, caso, salida) => {
    const retiro = await cobrado(con);
    const chequeId = await chequeDelRetiro(retiro.id);
    const { cuerpo } = await e.propietario().get('/api/bancos/cheques');

    expect((cuerpo as Array<{ id: string }>).find((cheque) => cheque.id === chequeId)).toMatchObject({
      puedeAnular: false,
      ligas: [{ modulo: 'cuentas-por-pagar', clase: 'origen', situacion: 'cobrado', caso, documentos: [] }],
    });
    for (const respuesta of [await anular(retiro.id), await anularElCheque(retiro.id)]) {
      expect(respuesta.cuerpo.error.codigo, JSON.stringify(respuesta.cuerpo)).toBe('retiro_cobrado');
      expect(respuesta.cuerpo.error.mensaje).toContain(salida);
    }
  });
});
