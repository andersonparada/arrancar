/** Liquidar un retiro contabiliza la devolución en la cuenta bancaria del depósito, con su auxiliar (sin enlace general). */
import { beforeAll, describe, expect, it } from 'vitest';
import { retiroConCheque, registrarRetiro, RUTA_DE_RETIROS } from './soporte/cuentas-por-pagar-retiros.js';
import { EscenarioDePagos } from './soporte/cuentas-por-pagar-pagar.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar, haceDias } from './soporte/escenario-de-documentos.js';
import {
  enlazarRol,
  iniciarContabilidad,
  MODULOS_DE_HECHOS,
  RUTA_DE_PARTIDAS,
} from './soporte/escenario-de-hechos-api.js';

const entorno = usarEntornoApi();
let e: EscenarioDePagos;

const crearCuenta = async (codigo: string, nombre: string) => {
  const respuesta = await e.propietario().post('/api/contabilidad/cuentas', {
    codigo,
    nombre,
    esDeDetalle: true,
    naturaleza: 'deudora',
    tipo: 'balance',
    rubro: 'efectivo',
    claseDeFlujo: 'efectivo',
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
};

beforeAll(async () => {
  e = await EscenarioDePagos.conModulos({ entorno, usuario: 'hechosretiros', fiscal: {}, modulos: MODULOS_DE_HECHOS });
  const { escenario } = e.mundo;
  await iniciarContabilidad(escenario, haceDias(30));
  const banco = await crearCuenta('1.4', 'Banco de pagos');
  const efectivo = await crearCuenta('1.5', 'Efectivo para pagos');
  await enlazarRol(escenario, { rol: 'cuenta_bancaria', llave: e.cuentaBancariaId, cuentaId: banco });
  await enlazarRol(escenario, { rol: 'efectivo_para_pagos', llave: null, cuentaId: efectivo });
});

describe('liquidar un retiro de efectivo', () => {
  it('la devolución entra a la cuenta bancaria del depósito, con su auxiliar', async () => {
    const retiro = await registrarRetiro(e.propietario(), retiroConCheque(e, '500.00'));

    const liquidado = await e.propietario().post(`${RUTA_DE_RETIROS}/${retiro.id}/liquidar`, {
      devuelto: '500.00',
      faltante: '0.00',
    });
    expect(liquidado.estado, JSON.stringify(liquidado.cuerpo)).toBe(200);

    const lista = await e
      .propietario()
      .get(
        `${RUTA_DE_PARTIDAS}?origenModulo=cuentas-por-pagar.liquidaciones-de-retiros&origenDocumentoId=${retiro.id}`,
      );
    expect(lista.cuerpo.elementos).toHaveLength(1);
    const [debe] = await consultar<{ cuenta_bancaria_id: string | null }>(
      'select cuenta_bancaria_id from contabilidad.lineas_de_partida where partida_id = $1 and debe > 0',
      [lista.cuerpo.elementos[0].id],
    );
    expect(debe!.cuenta_bancaria_id).toBe(e.cuentaBancariaId);
  });
});
