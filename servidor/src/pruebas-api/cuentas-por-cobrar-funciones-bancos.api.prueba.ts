import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  cambio,
  DE_FABRICA,
  fijar,
  leerFila,
  MODULOS_DE_VENTAS_SIN_BANCOS,
  RUTA_DE_FUNCIONES,
} from './soporte/cuentas-por-cobrar-funciones.js';
import {
  CAJAS,
  cajaConTurno,
  MOVIMIENTOS,
  TURNOS,
  armarEscenarioDeCaja,
  type EscenarioDeCaja,
} from './soporte/escenario-de-caja.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { crearImagenPng } from './soporte/imagenes.js';

const entorno = usarEntornoApi();
const modulo = (cuenta: CuentaDePrueba, clave: string) => `/api/plataforma/cuentas/${cuenta.cuentaId}/modulos/${clave}`;

let sinBancos: CuentaDePrueba;
let conBancos: CuentaDePrueba;
let ajena: CuentaDePrueba;

beforeAll(async () => {
  const alta = (nombre: string, usuario: string, modulos: string[]) =>
    darDeAltaCuenta(entorno, { nombre, usuario, modulos });
  sinBancos = await alta('Caja sin bancos', 'cajasinbancos', MODULOS_DE_VENTAS_SIN_BANCOS);
  conBancos = await alta('Caja con bancos', 'cajaconbancos', [...MODULOS_DE_VENTAS_SIN_BANCOS, 'bancos']);
  ajena = await alta('Otra con caja', 'otraconcaja', [...MODULOS_DE_VENTAS_SIN_BANCOS, 'bancos']);
});

describe('encender la caja exige Bancos', () => {
  it('sin Bancos se rechaza con su código y la fila no cambia', async () => {
    const respuesta = await sinBancos.propietario.put(RUTA_DE_FUNCIONES, cambio({ caja: true }));

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('caja_sin_bancos');
    expect(await leerFila(sinBancos.empresaId)).toMatchObject({ caja: false });
  });

  it('sin Bancos siguen sirviendo fiar y la cartera, y apagar la cartera con el crédito', async () => {
    const apagadas = await sinBancos.propietario.put(RUTA_DE_FUNCIONES, cambio({ credito: false, cartera: false }));
    const encendidas = await sinBancos.propietario.put(RUTA_DE_FUNCIONES, cambio());

    expect(apagadas.estado).toBe(200);
    expect(encendidas.cuerpo).toEqual(DE_FABRICA);
  });

  it('una vez activo Bancos se enciende', async () => {
    await entorno.soporte.put(modulo(sinBancos, 'bancos'));

    const respuesta = await sinBancos.propietario.put(RUTA_DE_FUNCIONES, cambio({ caja: true }));

    expect(respuesta.estado).toBe(200);
    expect(await leerFila(sinBancos.empresaId)).toMatchObject({ caja: true });
    await fijar(sinBancos.empresaId, 'caja = false');
  });
});

describe('encender el control de existencias exige Inventarios', () => {
  it('sin Inventarios se rechaza con su código y la fila no cambia; al activarlo se enciende', async () => {
    await fijar(sinBancos.empresaId, 'control_de_existencias = false');
    const encender = () => sinBancos.propietario.put(RUTA_DE_FUNCIONES, cambio());

    const rechazado = await encender();

    expect(rechazado.estado).toBe(422);
    expect(rechazado.cuerpo.error.codigo).toBe('existencias_sin_inventarios');
    expect(await leerFila(sinBancos.empresaId)).toMatchObject({ control_de_existencias: false });

    await entorno.soporte.put(modulo(sinBancos, 'inventarios'));
    expect((await encender()).estado).toBe(200);
    expect(await leerFila(sinBancos.empresaId)).toMatchObject({ control_de_existencias: true });
  });
});

describe('Bancos no se desactiva con la caja encendida', () => {
  it('se rechaza con modulo_en_uso mientras alguna empresa de la cuenta la use, y luego se puede', async () => {
    await conBancos.propietario.put(RUTA_DE_FUNCIONES, cambio({ caja: true }));

    const rechazado = await entorno.soporte.delete(modulo(conBancos, 'bancos'));

    expect(rechazado.estado).toBe(422);
    expect(rechazado.cuerpo.error.codigo).toBe('modulo_en_uso');
    expect(rechazado.cuerpo.error.mensaje).toContain('1 empresa(s)');

    await fijar(conBancos.empresaId, 'caja = false');
    const aceptado = await entorno.soporte.delete(modulo(conBancos, 'bancos'));
    expect(aceptado.estado).toBe(200);
  });

  it('la caja de otra cuenta no estorba', async () => {
    await ajena.propietario.put(RUTA_DE_FUNCIONES, cambio({ caja: true }));

    const respuesta = await entorno.soporte.delete(modulo(sinBancos, 'bancos'));

    expect(respuesta.estado).toBe(200);
    expect((await leerFila(ajena.empresaId)).caja).toBe(true);
  });
});

describe('el depósito de caja con Bancos activo no lo confirma una segunda persona', () => {
  let e: EscenarioDeCaja;

  beforeAll(async () => {
    e = await armarEscenarioDeCaja(entorno, 'Depósito con bancos', 'depositoconbancos');
  });

  const datosDeDeposito = async (cajero: ClienteApi, turnoId: string) => {
    const boleta = (await cajero.subirImagen('POST', `${MOVIMIENTOS}/comprobantes`, await crearImagenPng(80, 60)))
      .cuerpo.archivoId;
    const datos = { turnoId, tipo: 'deposito', medioId: e.efectivo, monto: '10.00', descripcion: 'Al banco' };
    return { ...datos, fotoArchivoId: boleta };
  };

  const depositar = async (cajero: ClienteApi, turnoId: string) =>
    (await cajero.post(MOVIMIENTOS, await datosDeDeposito(cajero, turnoId))).cuerpo.id as string;

  it('con Bancos se rechaza su confirmación, pero sí se puede rechazar el depósito', async () => {
    const { turnoId } = await cajaConTurno(e.ana, 'Caja con Bancos', '100.00');
    await entorno.soporte.put(modulo(e.cuenta, 'bancos'));
    const deposito = await depositar(e.ana, turnoId);

    const confirmado = await e.encargado.post(`${MOVIMIENTOS}/${deposito}/confirmar`, {});
    const rechazado = await e.encargado.post(`${MOVIMIENTOS}/${deposito}/rechazar`);

    expect(confirmado.estado).toBe(422);
    expect(confirmado.cuerpo.error.codigo).toBe('deposito_se_confirma_en_bancos');
    expect(rechazado.cuerpo.confirmacion).toBe('rechazado');
  });

  it('sin Bancos (caja encendida desde antes de la decisión) sigue confirmándolo otra persona', async () => {
    const { turnoId } = await cajaConTurno(e.beto, 'Caja sin Bancos', '100.00');
    await fijar(e.cuenta.empresaId, 'caja = false');
    await entorno.soporte.delete(modulo(e.cuenta, 'bancos'));
    await fijar(e.cuenta.empresaId, 'caja = true');
    const deposito = await depositar(e.beto, turnoId);

    const confirmado = await e.encargado.post(`${MOVIMIENTOS}/${deposito}/confirmar`, {});

    expect(confirmado.cuerpo).toMatchObject({ confirmacion: 'confirmado' });
  });

  it('sin la caja encendida (cuenta nueva sin Bancos) no abre turno, no deposita ni confirma', async () => {
    const { turnoId } = await cajaConTurno(e.ana, 'Caja de antes', '100.00');
    const previo = await depositar(e.ana, turnoId);
    const caja = await e.beto.post(CAJAS, { nombre: 'Sin caja', localidadId: null, bodegaId: null, activa: true });
    await fijar(e.cuenta.empresaId, 'caja = false');

    const turno = await e.beto.post(TURNOS, { cajaId: caja.cuerpo.id, fondoInicial: '100.00' });
    const depositado = await e.ana.post(MOVIMIENTOS, await datosDeDeposito(e.ana, turnoId));
    const confirmado = await e.encargado.post(`${MOVIMIENTOS}/${previo}/confirmar`, {});

    expect([turno.estado, turno.cuerpo.error.codigo]).toEqual([422, 'caja_no_disponible']);
    expect([depositado.estado, depositado.cuerpo.error.codigo]).toEqual([422, 'caja_no_disponible']);
    expect([confirmado.estado, confirmado.cuerpo.error.codigo]).toEqual([422, 'caja_no_disponible']);
    await fijar(e.cuenta.empresaId, 'caja = true');
  });
});
