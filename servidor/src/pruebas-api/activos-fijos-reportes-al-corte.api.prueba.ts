/**
 * Reportes de Activos fijos al corte: lo hecho después del corte (una división en el mes abierto, un activo puesto en
 * uso después) no cambia lo que el corte dice.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { claseDe, crearUbicaciones, datosDeActivo } from './soporte/escenario-de-activos.js';
import { ACTIVOS, cerrarMes, dividir, grupoEnUso } from './soporte/escenario-de-divisiones.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const REPORTES = '/api/activos-fijos/reportes';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let vehiculosId: string;
let sillasId: string;
let obraId: string;

const reporte = (nombre: string, consulta = '') => cuenta.propietario.get(`${REPORTES}/${nombre}${consulta}`);

/** Un activo con costo, todavía sin uso: una obra en construcción en septiembre. */
async function obraEnConstruccion(): Promise<string> {
  const creado = await cuenta.propietario.post(
    ACTIVOS,
    datosDeActivo(vehiculosId, { descripcion: 'Bodega nueva', fechaDeAdquisicion: '2026-09-01' }),
  );
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  const id = creado.cuerpo.id as string;
  const costo = {
    contrapartida: 'compra_sin_factura',
    claseDeCosto: 'adquisicion',
    fecha: '2026-09-05',
    monto: '90000.00',
    documentoDeSoporte: 'Factura 9',
  };
  expect((await cuenta.propietario.post(`${ACTIVOS}/${id}/costos`, costo)).estado).toBe(201);
  return id;
}

const ponerEnUso = (id: string) =>
  cuenta.propietario.post(`${ACTIVOS}/${id}/poner-en-uso`, {
    fechaDeInicioDeUso: '2026-10-10',
    porcentajeFiscal: '20.00',
    vidaUtilContableMeses: 60,
    valorResidual: '0.00',
  });

beforeAll(async () => {
  const modulos = ['terceros', 'libro-de-compras', 'activos-fijos'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Reportes al corte', usuario: 'propietarioalcorte', modulos });
  await crearUbicaciones(cuenta);
  vehiculosId = await claseDe(cuenta, 'Vehículos');
  sillasId = await grupoEnUso(cuenta, vehiculosId, { cantidad: 50, monto: '5000.00' });
  obraId = await obraEnConstruccion();
  await cerrarMes(cuenta, '2026-09-01');
  expect((await ponerEnUso(obraId)).estado).toBe(200);
  await cerrarMes(cuenta, '2026-10-01');
});

describe('una obra puesta en uso después del corte', () => {
  it('con el corte en septiembre sigue en construcción y con el de octubre ya no', async () => {
    const septiembre = await reporte('obras-en-construccion', '?corte=2026-09-01');
    const octubre = await reporte('obras-en-construccion', '?corte=2026-10-01');

    expect(septiembre.estado, JSON.stringify(septiembre.cuerpo)).toBe(200);
    expect(septiembre.cuerpo.filas.map((f: { descripcion: string }) => f.descripcion)).toEqual(['Bodega nueva']);
    expect(octubre.cuerpo.filas).toEqual([]);
  });
});

describe('una división hecha en el mes abierto', () => {
  beforeAll(async () => {
    const division = await dividir(cuenta, sillasId, { cantidad: 20, fecha: '2026-11-10' });
    expect(division.estado, JSON.stringify(division.cuerpo)).toBe(201);
  });

  it('no cambia las cifras del último mes cerrado: el origen conserva sus 50 sillas y no sale el activo nuevo', async () => {
    const registro = await reporte('registro-de-activos');

    expect(registro.cuerpo.corte).toBe('2026-10-01');
    const sillas = registro.cuerpo.filas.filter((f: { descripcion: string }) => f.descripcion === 'Silla apilable');
    expect(sillas).toHaveLength(1);
    expect(sillas[0]).toMatchObject({ costo: '5000.00', depreciacionAcumuladaContable: '166.66' });
    expect(registro.cuerpo.total.costo).toBe('95000.00');
  });
});
