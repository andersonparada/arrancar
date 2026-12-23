/**
 * Activos fijos contabiliza (CT-11): los costos van a «construcciones en curso», ponerlo en uso los pasa a la cuenta de su
 * clase, y el cierre de depreciación del mes (y su reapertura) deja y cancela su partida. Los enlaces por clase salen de
 * las llaves que Activos fijos ofrece.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import {
  crearCuentaDeDetalle,
  fijarElInicioDeLaEmpresa,
  saldoDeLaCuenta,
  enlazarCostosManuales,
} from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { claseDe, datosDeActivo } from './soporte/escenario-de-activos.js';
import { consultar, HOY } from './soporte/escenario-de-documentos.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/activos-fijos/activos';
const DEPRECIACION = '/api/activos-fijos/depreciacion';
/** El primer día del mes de hoy: así el primer mes de depreciación por cerrar es el de hoy. */
const INICIO = `${HOY.slice(0, 7)}-01`;
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let vehiculosId: string;
const cuentas = {} as Record<'construcciones' | 'activo' | 'puente' | 'acumulada' | 'gasto' | 'manuales', string>;

const enlazar = async (rol: string, llave: string | null, cuentaId: string) => {
  const respuesta = await cuenta.propietario.put(`/api/contabilidad/enlaces/${rol}`, { llave, cuentaId });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
};

/** Un activo en construcción con un costo manual de `monto` fechado hoy. */
async function activoConCosto(monto: string): Promise<string> {
  const creado = await cuenta.propietario.post(RUTA, datosDeActivo(vehiculosId, { fechaDeAdquisicion: HOY }));
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  const id = creado.cuerpo.id as string;
  const costo = await cuenta.propietario.post(`${RUTA}/${id}/costos`, {
    contrapartida: 'compra_sin_factura',
    claseDeCosto: 'adquisicion',
    fecha: HOY,
    monto,
    documentoDeSoporte: 'Escritura 15',
  });
  expect(costo.estado, JSON.stringify(costo.cuerpo)).toBe(201);
  return id;
}

const ponerEnUso = (id: string) => cuenta.propietario.post(`${RUTA}/${id}/poner-en-uso`, { fechaDeInicioDeUso: HOY });

const partidasDeDepreciacion = async (): Promise<number> => {
  const [fila] = await consultar<{ total: string }>(
    `select count(*)::text as total from contabilidad.partidas
      where origen_modulo = 'activos-fijos.cierres' and estado = 'contabilizada'`,
  );
  return Number(fila!.total);
};

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Hechos de activos',
    usuario: 'hechosactivos',
    modulos: ['terceros', 'libro-de-compras', 'activos-fijos', 'contabilidad'],
  });
  const cliente = cuenta.propietario;
  await fijarElInicioDeLaEmpresa(cuenta, INICIO);
  const inicio = await cliente.put('/api/contabilidad/inicio', {
    fecha: INICIO,
    caso: 'desde_la_carga',
    mascara: '9.9.99.99',
  });
  expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
  const padre = { esDeDetalle: false, naturaleza: 'deudora' };
  await cliente.post('/api/contabilidad/cuentas', { codigo: '1', nombre: 'Activo', ...padre, tipo: 'balance' });
  await cliente.post('/api/contabilidad/cuentas', { codigo: '2', nombre: 'Gastos', ...padre, tipo: 'resultados' });
  cuentas.construcciones = await crearCuentaDeDetalle(cliente, { codigo: '1.1', nombre: 'Construcciones en curso' });
  cuentas.activo = await crearCuentaDeDetalle(cliente, { codigo: '1.2', nombre: 'Vehículos' });
  cuentas.puente = await crearCuentaDeDetalle(cliente, {
    codigo: '1.3',
    nombre: 'Puente de compras de activos',
    rubro: 'otros_activos',
  });
  cuentas.acumulada = await crearCuentaDeDetalle(cliente, { codigo: '1.4', nombre: 'Depreciación acumulada' });
  cuentas.gasto = await crearCuentaDeDetalle(cliente, { codigo: '2.1', nombre: 'Depreciación', resultados: true });
  vehiculosId = await claseDe(cuenta, 'Vehículos');
  await enlazar('construcciones_en_curso', null, cuentas.construcciones);
  await enlazar('activo_fijo', vehiculosId, cuentas.activo);
  await enlazar('puente_compras_de_activos', null, cuentas.puente);
  cuentas.manuales = await enlazarCostosManuales(cliente);
  await enlazar('depreciacion_acumulada', vehiculosId, cuentas.acumulada);
  await enlazar('gasto_de_depreciacion', vehiculosId, cuentas.gasto);
});

describe('costos, puesta en uso y depreciación', () => {
  let activoId: string;

  it('un costo manual va de la cuenta de su procedencia a «construcciones en curso»', async () => {
    activoId = await activoConCosto('250000.00');

    expect(await saldoDeLaCuenta(cuentas.construcciones)).toBe(25_000_000);
    expect(await saldoDeLaCuenta(cuentas.manuales)).toBe(-25_000_000);
    expect(await saldoDeLaCuenta(cuentas.puente)).toBe(0);
    expect(await saldoDeLaCuenta(cuentas.activo)).toBe(0);
  });

  it('ponerlo en uso pasa el costo a la cuenta de su clase', async () => {
    const respuesta = await ponerEnUso(activoId);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);

    expect(await saldoDeLaCuenta(cuentas.construcciones)).toBe(0);
    expect(await saldoDeLaCuenta(cuentas.activo)).toBe(25_000_000);
  });

  it('cerrar el mes de depreciación asienta el gasto contra la acumulada; reabrirlo cancela la partida', async () => {
    const periodo = `${HOY.slice(0, 7)}-01`;
    const cierre = await cuenta.propietario.post(`${DEPRECIACION}/${periodo}/cerrar`, {});
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);

    expect(await partidasDeDepreciacion()).toBe(1);
    const gasto = await saldoDeLaCuenta(cuentas.gasto);
    expect(gasto).toBeGreaterThan(0);
    expect(await saldoDeLaCuenta(cuentas.acumulada)).toBe(-gasto);

    const reabierto = await cuenta.propietario.post(`${DEPRECIACION}/${periodo}/reabrir`, { motivo: 'Falta un costo' });
    expect(reabierto.estado, JSON.stringify(reabierto.cuerpo)).toBe(200);
    expect(await partidasDeDepreciacion()).toBe(0);
    expect(await saldoDeLaCuenta(cuentas.gasto)).toBe(0);
  });

  it('quitar de uso devuelve el costo a «construcciones en curso»', async () => {
    const otro = await activoConCosto('1000.00');
    await ponerEnUso(otro);
    expect(await saldoDeLaCuenta(cuentas.activo)).toBe(25_100_000);

    const respuesta = await cuenta.propietario.post(`${RUTA}/${otro}/quitar-de-uso`);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);

    expect(await saldoDeLaCuenta(cuentas.activo)).toBe(25_000_000);
    expect(await saldoDeLaCuenta(cuentas.construcciones)).toBe(100_000);
  });
});
