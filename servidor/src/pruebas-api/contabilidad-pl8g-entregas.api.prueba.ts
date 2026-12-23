/**
 * PL-8g: las partidas de las entregas de anticipos (§37.23). Desde un retiro salen del efectivo para planilla, que queda en
 * cero al liquidar; sin Bancos salen de la caja y la anulación por error las reversa.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { crearCuentaDeDetalle, fijarElInicioDeLaEmpresa, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { cuentaConChequera, operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';
import { RUTA_DE_RETIROS, fijarTopeDeRetiros, fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import { prepararPlanilla } from './planilla-planillas.soporte.js';

const entorno = usarEntornoApi();

const ok = (respuesta: { estado: number; cuerpo: unknown }) =>
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);

async function conContabilidad(usuario: string, modulos: string[]) {
  const cuenta = await darDeAltaCuenta(entorno, {
    nombre: usuario,
    usuario,
    modulos: ['terceros', 'planilla', 'contabilidad', ...modulos],
  });
  const escenario = await prepararPlanilla(cuenta);
  await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
    clave: 'planilla.anticipos.separacion_de_funciones',
    valor: 'avisar',
  });
  await fijarElInicioDeLaEmpresa(cuenta, '2026-01-01');
  ok(
    await cuenta.propietario.put('/api/contabilidad/inicio', {
      fecha: '2026-01-01',
      caso: 'desde_la_carga',
      mascara: '9.9.99.99',
    }),
  );
  ok(
    await cuenta.propietario.post('/api/contabilidad/cuentas', {
      codigo: '1',
      nombre: 'Activo',
      esDeDetalle: false,
      naturaleza: 'deudora',
      tipo: 'balance',
    }),
  );
  return { cuenta, escenario };
}

async function enlazada(cuenta: CuentaDePrueba, datos: { rol: string; codigo: string; llave?: string }) {
  const { rol, codigo, llave = null } = datos;
  const id = await crearCuentaDeDetalle(cuenta.propietario, { codigo, nombre: `${rol} ${codigo}` });
  ok(await cuenta.propietario.put(`/api/contabilidad/enlaces/${rol}`, { llave, cuentaId: id }));
  return id;
}

describe('un anticipo entregado desde un retiro', () => {
  let cuenta: CuentaDePrueba;
  let trabajadorId: string;
  let efectivo: string;
  let porCobrar: string;
  let chequeraId: string;

  beforeAll(async () => {
    const preparada = await conContabilidad('entregasconretiro', ['bancos']);
    cuenta = preparada.cuenta;
    trabajadorId = preparada.escenario.trabajadorId;
    await fijarTopeDeRetiros(entorno, cuenta.empresaId, 'sin_tope');
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
      clave: 'planilla.retiros.separacion_de_funciones',
      valor: 'avisar',
    });
    const chequera = await cuentaConChequera(cuenta.propietario, 'Retiros contables', '50000.00');
    chequeraId = chequera.chequeraId;
    await enlazada(cuenta, { rol: 'cuenta_bancaria', codigo: '1.1', llave: chequera.cuentaBancariaId });
    efectivo = await enlazada(cuenta, { rol: 'efectivo_para_planilla', codigo: '1.2' });
    porCobrar = await enlazada(cuenta, { rol: 'cuentas_por_cobrar_a_empleados', codigo: '1.3' });
  });

  it('sale del efectivo para planilla, que queda en cero al liquidar el retiro', async () => {
    const retiro = await cuenta.propietario.post(RUTA_DE_RETIROS, {
      forma: 'cheque',
      chequeraId,
      monto: '1000.00',
      custodioUsuarioId: (await operadorDeLaCuenta(cuenta)).usuarioId,
    });
    ok(retiro);
    const registrado = await cuenta.propietario.post('/api/planilla/anticipos', { trabajadorId, monto: '300.00' });
    ok(registrado);
    const ruta = `${RUTA_DE_RETIROS}/${retiro.cuerpo.id}/anticipos`;
    ok(await cuenta.propietario.post(ruta, { descuentoId: registrado.cuerpo.descuento.id }));

    ok(await cuenta.propietario.post(`${ruta}/${registrado.cuerpo.descuento.id}/entregar`, { constancia: 'firma' }));

    expect(await saldoDeLaCuenta(porCobrar)).toBe(30_000);
    expect(await saldoDeLaCuenta(efectivo)).toBe(70_000);
    ok(
      await cuenta.propietario.post(`${RUTA_DE_RETIROS}/${retiro.cuerpo.id}/liquidar`, {
        devuelto: '700.00',
        faltante: '0.00',
      }),
    );
    expect(await saldoDeLaCuenta(efectivo)).toBe(0);
  });
});

describe('un anticipo sin Bancos registrado por error', () => {
  it('la reversa devuelve la caja y la cuenta por cobrar a cero', async () => {
    const { cuenta, escenario } = await conContabilidad('entregasporerror', []);
    const caja = await enlazada(cuenta, { rol: 'caja_general_de_planilla', codigo: '1.1' });
    const porCobrar = await enlazada(cuenta, { rol: 'cuentas_por_cobrar_a_empleados', codigo: '1.2' });
    const entregado = await cuenta.propietario.post('/api/planilla/anticipos', {
      trabajadorId: escenario.trabajadorId,
      monto: '300.00',
      forma: 'efectivo_sin_banco',
      pagador: 'Caja de la finca',
      constancia: 'firma',
    });
    ok(entregado);
    expect(await saldoDeLaCuenta(porCobrar)).toBe(30_000);

    ok(
      await cuenta.propietario.post(`/api/planilla/descuentos/${entregado.cuerpo.descuento.id}/anular`, {
        motivo: 'Se registró por equivocación',
        causa: 'registro_por_error',
        dineroDeLaCaja: 'no_salio',
      }),
    );

    expect(await saldoDeLaCuenta(porCobrar)).toBe(0);
    expect(await saldoDeLaCuenta(caja)).toBe(0);
  });
});
