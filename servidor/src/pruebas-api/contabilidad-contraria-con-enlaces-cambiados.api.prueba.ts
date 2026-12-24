/** CT-ORI-m: lo que quita una compra recogida usa las cuentas de la apertura, aunque los enlaces hayan cambiado. */
import { beforeAll, describe, expect, it } from 'vitest';
import { crearCuentaDeDetalle, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import {
  armar,
  comprar,
  enlazar,
  exigir,
  prepararPuente,
  type EmpresaDePuente,
} from './soporte/escenario-de-puente-de-activos.js';

const entorno = usarEntornoApi();
let p: EmpresaDePuente;
let compra: { documentoId: string };

beforeAll(async () => {
  instalarDestinoFalso();
  p = await prepararPuente(entorno, 'contrariaenlaces');
  compra = await comprar(p);
  exigir(await armar(p));
});

describe('anular una compra recogida con los enlaces cambiados después de armar', () => {
  it('la puente sale de la cuenta que usó la apertura', async () => {
    const { propietario } = p.e.cuenta;
    const mayor = { codigo: '3', nombre: 'Otras', tipo: 'balance', esDeDetalle: false, naturaleza: 'deudora' };
    exigir(await propietario.post('/api/contabilidad/cuentas', mayor), 201);
    const puente = await crearCuentaDeDetalle(propietario, {
      ...{ codigo: '3.1', nombre: 'Puente nuevo', rubro: 'otros_activos' },
    });
    await enlazar(p, 'puente_compras_de_activos', { cuentaId: puente });
    const cuentas = [p.cuentas.puente, puente];
    const antes = await Promise.all(cuentas.map(saldoDeLaCuenta));

    exigir(
      await propietario.post(`/api/libro-de-compras/documentos/${compra.documentoId}/anular`, {
        causa: 'fel_anulada_por_el_emisor',
        motivo: 'Anulada por el emisor',
      }),
    );

    const despues = await Promise.all(cuentas.map(saldoDeLaCuenta));
    expect(despues.map((saldo, i) => saldo - antes[i]!)).toEqual([-1_000_000, 0]);
  });
});
