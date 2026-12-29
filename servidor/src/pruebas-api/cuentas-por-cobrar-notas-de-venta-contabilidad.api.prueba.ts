/** FEL-C12 con Contabilidad en marcha: la partida de la nota de débito y la de la rebaja. */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { MotorDePrueba } from './facturacion-fel-motor.soporte.js';
import { saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { iniciarContabilidadDeVentas } from './soporte/contabilidad-de-ventas.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_HECHOS } from './soporte/escenario-de-hechos-api.js';
import { trabajar } from './ventas-anular-certificada.soporte.js';
import { prepararConCertificador, venderCertificada } from './ventas-con-certificador.soporte.js';
import { notasDe } from './ventas-notas-de-venta.soporte.js';

const entorno = usarEntornoApi();
type Rol = 'clientes' | 'ingresos_por_ventas' | 'iva_debito_fiscal';
const ROLES: Rol[] = ['clientes', 'ingresos_por_ventas', 'iva_debito_fiscal'];
let cuentas: Record<Rol, string>;
let e: Awaited<ReturnType<typeof prepararConCertificador>>;
let motor: MotorDePrueba;
let ventaId: string;

const saldos = async () => {
  await e.cuenta.propietario.post(`${RUTA_DE_HECHOS}/reprocesar`, {});
  const leidos = {} as Record<Rol, number>;
  for (const rol of ROLES) leidos[rol] = await saldoDeLaCuenta(cuentas[rol]);
  return leidos;
};

async function pedirNota(clase: 'debito' | 'rebaja', monto: string) {
  const { conceptoSugeridoId } = (await e.cuenta.propietario.get(notasDe(ventaId))).cuerpo;
  const respuesta = await e.cuenta.propietario.post(notasDe(ventaId), {
    ...{ clase, monto, motivo: 'Ajuste', interes: false, conceptoDeIngresoId: conceptoSugeridoId },
    claveDeIdempotencia: randomUUID(),
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  await trabajar(motor);
}

beforeAll(async () => {
  motor = new MotorDePrueba();
  e = await prepararConCertificador(entorno, 'notascontables', ['contabilidad']);
  cuentas = await iniciarContabilidadDeVentas<Rol>(
    e.cuenta,
    ROLES.map((rol) => [rol, null]),
  );
  const venta = await venderCertificada(e, { clienteId: e.clienteId });
  expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
  ventaId = venta.cuerpo.id;
  await trabajar(motor);
});

describe('las notas de una venta certificada en la contabilidad', () => {
  it('la de débito carga Clientes contra Ventas e IVA; la rebaja hace lo contrario', async () => {
    const antes = await saldos();

    await pedirNota('debito', '56.00');
    const conDebito = await saldos();
    expect(conDebito).toEqual({
      clientes: antes.clientes + 5_600,
      ingresos_por_ventas: antes.ingresos_por_ventas - 5_000,
      iva_debito_fiscal: antes.iva_debito_fiscal - 600,
    });

    await pedirNota('rebaja', '112.00');
    expect(await saldos()).toEqual({
      clientes: conDebito.clientes - 11_200,
      ingresos_por_ventas: conDebito.ingresos_por_ventas + 10_000,
      iva_debito_fiscal: conDebito.iva_debito_fiscal + 1_200,
    });
  });
});
