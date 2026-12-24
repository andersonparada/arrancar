/** SOP-1 en Bancos: soporte configura la cuenta y sus catálogos, pero no mueve dinero ni cambia lo ya cargado. */
import { beforeAll, describe, expect, it } from 'vitest';
import { empresaConInicio, RUTA_DE_APERTURA } from './soporte/apertura-por-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearCuentaSinSaldo } from './soporte/escenarios-de-apertura.js';
import { conceptoGeneral, saldoDe } from './soporte/escenarios-de-bancos.js';
import type { CuentaDePrueba } from './soporte/escenarios.js';
import { cuentaConChequera } from './soporte/ordenes-de-bancos.js';
import { cuerpos, prepararResolucion, solicitar } from './soporte/resolver-solicitudes.js';
import { esperarNoOpera, filasDe, soporteEn } from './soporte/soporte-no-opera.js';

const entorno = usarEntornoApi();
const HOY = '2026-03-02';

const saldoGlobal = (cuentaBancariaId: string, monto: string) => ({
  cuentaBancariaId,
  tipo: 'credito',
  fecha: '2025-10-01',
  monto,
  referencia: null,
  observaciones: null,
});

describe('soporte en las operaciones de Bancos', () => {
  let cuenta: CuentaDePrueba;
  let cuentaBancariaId: string;
  let chequeraId: string;

  beforeAll(async () => {
    cuenta = await empresaConInicio(entorno, { nombre: 'Sop bancos', usuario: 'propietariosopbancos' });
    ({ cuentaBancariaId, chequeraId } = await cuentaConChequera(cuenta.propietario, 'De soporte', '5000.00'));
  });

  it('no registra una nota de débito; el propietario envía lo mismo y pasa', async () => {
    const nota = {
      cuentaBancariaId,
      tipo: 'debito',
      fecha: HOY,
      monto: '250.00',
      referencia: 'ND-1',
      beneficiario: null,
      observaciones: null,
      conceptoId: await conceptoGeneral(cuenta.propietario),
    };
    const soporte = await soporteEn(entorno, cuenta.empresaId);

    esperarNoOpera(await soporte.post('/api/bancos/notas', nota));
    expect(await saldoDe(cuenta.propietario, cuentaBancariaId)).toBe('5000.00');
    expect((await cuenta.propietario.post('/api/bancos/notas', nota)).estado).toBe(201);
    expect(await saldoDe(cuenta.propietario, cuentaBancariaId)).toBe('4750.00');
  });

  it('no edita la cuenta ni inactiva la chequera, pero deja lista la impresión', async () => {
    const ruta = `/api/bancos/cuentas-bancarias/${cuentaBancariaId}`;
    const actual = (await cuenta.propietario.get(ruta)).cuerpo;
    const cambio = {
      nombre: actual.nombre,
      bancoId: actual.bancoId,
      numero: '999-1',
      tipo: actual.tipo,
      observaciones: null,
      activo: true,
    };
    const soporte = await soporteEn(entorno, cuenta.empresaId);
    const chequera = `/api/bancos/chequeras/${chequeraId}`;

    esperarNoOpera(await soporte.put(ruta, cambio));
    esperarNoOpera(await soporte.post(`${chequera}/inactivar`));
    const formato = await soporte.patch(`${chequera}/formato`, {
      formatoDeChequeId: null,
      plantillaDeCheque: 'cheque_suelto',
    });
    const { huella } = (await soporte.get(`${chequera}/prueba`)).cuerpo;
    const probada = await soporte.post(`${chequera}/probado`, { huella });
    const adoptada = await soporte.post(`${chequera}/adoptar`);

    expect([formato.estado, probada.estado], JSON.stringify(probada.cuerpo)).toEqual([200, 200]);
    expect(adoptada.cuerpo.error?.codigo).not.toBe('superacceso_no_opera');
    expect((await cuenta.propietario.get(ruta)).cuerpo.numero).toBe(actual.numero);
    expect((await cuenta.propietario.put(ruta, cambio)).cuerpo.numero).toBe('999-1');
    expect((await cuenta.propietario.post(`${chequera}/inactivar`)).estado).toBeLessThan(300);
  });

  it('carga un saldo inicial con la carga abierta; cerrada, ni por las rutas heredadas', async () => {
    const conSaldo = await crearCuentaSinSaldo(cuenta.propietario);
    const nueva = await crearCuentaSinSaldo(cuenta.propietario);
    const creado = await cuenta.propietario.post(RUTA_DE_APERTURA, saldoGlobal(conSaldo, '5000.00'));
    const soporte = await soporteEn(entorno, cuenta.empresaId);
    const abierta = await soporte.put(`${RUTA_DE_APERTURA}/${nueva}`, { saldoSegunEstadoDeCuenta: '5000.00' });
    expect(abierta.estado, JSON.stringify(abierta.cuerpo)).toBeLessThan(300);
    const otra = await crearCuentaSinSaldo(cuenta.propietario);
    const cierre = await cuenta.propietario.post(`/api/empresas/${cuenta.empresaId}/carga-inicial/cerrar`, {
      motivo: 'Prueba de soporte',
    });
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
    const antes = await filasDe(cuenta.empresaId, 'bancos.movimientos');
    const heredada = `${RUTA_DE_APERTURA}/global/${creado.cuerpo.id}`;

    esperarNoOpera(await soporte.post(RUTA_DE_APERTURA, saldoGlobal(otra, '50000.00')));
    esperarNoOpera(await soporte.put(heredada, saldoGlobal(conSaldo, '1.00')));
    esperarNoOpera(await soporte.delete(heredada, { motivo: 'Prueba' }));
    const cerrada = await soporte.put(`${RUTA_DE_APERTURA}/${otra}`, { saldoSegunEstadoDeCuenta: '1.00' });

    expect(cerrada.estado).toBeGreaterThanOrEqual(400);
    expect(cerrada.cuerpo.error.codigo).not.toBe('superacceso_no_opera');
    expect(await filasDe(cuenta.empresaId, 'bancos.movimientos')).toEqual(antes);
    expect(await saldoDe(cuenta.propietario, otra)).toBe('0.00');
    expect(await saldoDe(cuenta.propietario, conSaldo)).toBe('5000.00');
  });
});

describe('soporte y las solicitudes de pago', () => {
  it('no rechaza una solicitud; otra persona de la empresa sí', async () => {
    const e = await prepararResolucion(entorno, 'sopsol');
    const id = await solicitar(e, cuerpos(e).cheque({ monto: '250.00', beneficiario: 'De soporte' }));
    const ruta = `/api/bancos/solicitudes/${id}`;
    const soporte = await soporteEn(entorno, e.e.cuenta.empresaId);

    esperarNoOpera(await soporte.post(`${ruta}/rechazar`, { motivo: 'No corresponde' }));
    expect((await soporte.get(ruta)).cuerpo).toMatchObject({
      estado: 'solicitada',
      puedeRechazar: false,
      puedeCancelar: false,
    });

    const rechazo = await e.aprobador.post(`${ruta}/rechazar`, { motivo: 'No corresponde' });
    expect(rechazo.estado, JSON.stringify(rechazo.cuerpo)).toBeLessThan(300);
    expect((await e.aprobador.get(ruta)).cuerpo.estado).toBe('rechazada');
  });
});
