/**
 * La plantación en producción se contabiliza una sola vez (CU-CT-b, respuesta del 2026-12-22): la partida la hace Cultivos y
 * Activos fijos no asienta la puesta en uso de un activo con módulo de origen; el de una obra propia sí.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { crearCuentaDeDetalle, saldoDeLaCuenta, enlazarCostosManuales } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { claseDe, datosDeActivo } from './soporte/escenario-de-activos.js';
import { armarProduccionContable } from './soporte/escenario-de-produccion-contable.js';

const entorno = usarEntornoApi();
type Produccion = Awaited<ReturnType<typeof armarProduccionContable>>;
let e: Produccion['e'];
let propietario: Produccion['propietario'];
let cuentas: Produccion['cuentas'];
let bodegaId: Produccion['bodegaId'];
let insumoId: Produccion['insumoId'];
let enlazar: Produccion['enlazar'];
let hechosConErrorDeActivos: Produccion['hechosConErrorDeActivos'];
let plantacionConCosto: Produccion['plantacionConCosto'];

beforeAll(async () => {
  ({ e, propietario, cuentas, bodegaId, insumoId, enlazar, hechosConErrorDeActivos, plantacionConCosto } =
    await armarProduccionContable(entorno, 'hechosobras'));
});

/** Las diferencias de la cuadratura de hoy entre el auxiliar y el mayor, de las cuentas pedidas. */
async function diferenciasDe(...cuentaIds: string[]) {
  const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Guatemala' });
  const respuesta = await propietario.get(`/api/contabilidad/reportes/cuadraturas?corte=${hoy}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  const diferencias = respuesta.cuerpo.diferencias as Array<{ cuentaId: string; diferencia: string }>;
  return diferencias.filter(({ cuentaId }) => cuentaIds.includes(cuentaId));
}

/** Una obra propia en construcción, de la clase Vehículos. */
async function obraPropia(): Promise<string> {
  const claseId = await claseDe(e.cuenta, 'Vehículos');
  const creado = await propietario.post('/api/activos-fijos/activos', datosDeActivo(claseId));
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return creado.cuerpo.id as string;
}

describe('plantación en producción con obras propias', () => {
  let construcciones = '';

  beforeAll(async () => {
    construcciones = await crearCuentaDeDetalle(propietario, { codigo: '1.6', nombre: 'Construcciones en curso' });
    const puente = await crearCuentaDeDetalle(propietario, {
      codigo: '1.7',
      nombre: 'Puente de activos',
      rubro: 'otros_activos',
    });
    await enlazar('construcciones_en_curso', construcciones);
    await enlazar('puente_compras_de_activos', puente);
    await enlazarCostosManuales(propietario);
  });

  it('con «construcciones en curso» de otra obra no la toca, y el mayor cuadra con Activos fijos', async () => {
    const otraObra = await obraPropia();
    const costo = await propietario.post(`/api/activos-fijos/activos/${otraObra}/costos`, {
      ...{
        contrapartida: 'compra_sin_factura',
        claseDeCosto: 'adquisicion',
        fecha: '2026-09-01',
        monto: '4000.00',
        documentoDeSoporte: 'Factura 9',
      },
    });
    expect(costo.estado, JSON.stringify(costo.cuerpo)).toBe(201);
    const ruta = await plantacionConCosto('PL-OT');
    const estado = async () => ({
      construcciones: await saldoDeLaCuenta(construcciones),
      activo: await saldoDeLaCuenta(cuentas.activo),
      formacion: await saldoDeLaCuenta(cuentas.formacion),
    });
    const antes = await estado();
    expect(antes.construcciones).toBe(400_000);

    expect((await propietario.post(`${ruta}/iniciar-produccion`, { fecha: '2026-09-10' })).estado).toBe(200);

    expect(await estado()).toEqual({ ...antes, activo: antes.activo + 2_000, formacion: antes.formacion - 2_000 });
    expect(await diferenciasDe(cuentas.activo, construcciones)).toEqual([]);
    expect((await propietario.post(`${ruta}/anular-inicio`, { motivo: 'Se adelantó' })).estado).toBe(200);
    expect(await estado()).toEqual(antes);
    expect(await diferenciasDe(cuentas.activo, construcciones)).toEqual([]);
    expect(await hechosConErrorDeActivos()).toEqual([]);
  });

  it('una obra propia con salida de Inventarios conserva su partida al ponerla en uso', async () => {
    const obra = await obraPropia();
    const antes = [await saldoDeLaCuenta(construcciones), await saldoDeLaCuenta(cuentas.activo)];
    const salida = await propietario.post('/api/inventarios/salidas', {
      ...{ fecha: '2026-09-01', bodegaId, destino: 'obra_de_activo_fijo', conceptoDeGastoId: null },
      ...{ localidadId: null, departamentoId: null, activoFijoId: obra, usoDeLaObra: 'material_de_obra' },
      ...{ entregadoA: 'Pedro', observaciones: null },
      renglones: [{ articuloId: insumoId, cantidad: '10', loteId: null, unidadId: null, costoTotal: null }],
    });
    expect(salida.estado, JSON.stringify(salida.cuerpo)).toBe(201);
    expect(await saldoDeLaCuenta(construcciones)).toBe(antes[0]! + 2_000);

    const uso = await propietario.post(`/api/activos-fijos/activos/${obra}/poner-en-uso`, {
      fechaDeInicioDeUso: '2026-11-10',
    });

    expect(uso.estado, JSON.stringify(uso.cuerpo)).toBe(200);
    expect(await saldoDeLaCuenta(construcciones)).toBe(antes[0]);
    expect(await saldoDeLaCuenta(cuentas.activo)).toBe(antes[1]! + 2_000);
    expect(await hechosConErrorDeActivos()).toEqual([]);
  });
});
