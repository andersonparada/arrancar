/**
 * «Me llegó» (ME-LLEGO, §7 y caso 21): la bonificación de un insumo ya aplicado a una siembra llega al costo del ciclo
 * si está abierto y a variación si ya cerró; deshacerla lo devuelve.
 */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { crearArticuloDe } from './cultivos.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { haceDias, HOY } from './soporte/escenario-de-documentos.js';
import { bien } from './soporte/escenario-de-ligas.js';
import { anotar, PERMISOS_POR_FACTURAR, RUTA_POR_FACTURAR } from './soporte/escenario-de-por-facturar.js';
import { armarRecalculosContables } from './soporte/escenario-de-recalculos-contables.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let e: Awaited<ReturnType<typeof armarRecalculosContables>>;
/** Quien da de baja no es quien anotó. */
let otraPersona: ClienteApi;
let porFacturar = '';

async function enlazarPorFacturar(): Promise<string> {
  const mayor = { codigo: '3', nombre: 'Pasivo', esDeDetalle: false, naturaleza: 'acreedora', tipo: 'balance' };
  await bien(e.propietario.post('/api/contabilidad/cuentas', mayor));
  const cuenta = await bien(
    e.propietario.post('/api/contabilidad/cuentas', {
      ...{ ...mayor, codigo: '3.1', nombre: 'Mercadería por facturar', esDeDetalle: true },
      ...{ rubro: 'proveedores', claseDeFlujo: 'operacion' },
    }),
  );
  await e.enlace('mercaderia_recibida_por_facturar', cuenta.id as string);
  return cuenta.id as string;
}

beforeAll(async () => {
  e = await armarRecalculosContables(entorno, 'porfacturarcultivos');
  porFacturar = await enlazarPorFacturar();
  const permisos = [...PERMISOS_POR_FACTURAR, 'inventarios.bodegas.ver', 'inventarios.bodegas.ver-todas'];
  otraPersona = await crearUsuarioConPermisos(entorno, e.h.e.cuenta, {
    nombres: 'Contadora',
    apellidos: 'Revisa',
    permisos: [...permisos, 'inventarios.costos.ver'],
  });
});

/** Llegan 40 a Q250.00 (el proveedor no tiene régimen anotado: el precio es el costo) y 30 se aplican al ciclo. */
async function insumoAplicado() {
  const { cicloId } = await e.nuevoCiclo();
  const articuloId = await crearArticuloDe(e.h.e.cuenta, e.h.e.referencias, { tipoDeInventario: 'materia_prima' });
  const renglones = [{ articuloId, cantidad: '40', monto: '10000.00' }];
  const entrada = await anotar(e.h.e, renglones, { fecha: haceDias(20) });
  await e.aplicar(cicloId, articuloId, { cantidad: '30' });
  return { cicloId, entrada };
}

/** Materia prima, «en proceso», variación y lo por facturar: lo que cambió cada una, en centavos. */
async function cambios(trabajo: () => Promise<unknown>): Promise<number[]> {
  const antes = await saldoDeLaCuenta(porFacturar);
  const deLasCuentas = await e.cambios(trabajo);
  return [...deLasCuentas, (await saldoDeLaCuenta(porFacturar)) - antes];
}

const bonificar = (entrada: Record<string, any>) =>
  bien(
    otraPersona.post(`${RUTA_POR_FACTURAR}/${entrada.id}/bajas`, {
      claveDeIdempotencia: randomUUID(),
      ...{ fecha: HOY, claseDeBaja: 'bonificacion', motivo: 'Bonificado', soporte: 'Correo del vendedor' },
      renglones: [{ movimientoDeEntradaId: entrada.porFacturar[0].movimientoId, cantidad: '10' }],
    }),
  );

async function deshacer(entradaId: string): Promise<void> {
  const ficha = await bien(e.propietario.get(`${RUTA_POR_FACTURAR}/${entradaId}`));
  const ruta = `${RUTA_POR_FACTURAR}/bajas/${ficha.bajas[0].bajaId}/anular`;
  await bien(otraPersona.post(ruta, { motivo: 'Sí la cobran' }));
}

describe('la bonificación de un insumo ya aplicado a una siembra', () => {
  it('con el ciclo abierto baja su costo, y deshacerla lo devuelve', async () => {
    const { cicloId, entrada } = await insumoAplicado();

    expect(await cambios(() => bonificar(entrada))).toEqual([-62_500, -187_500, 0, 250_000]);
    expect(await e.auxiliar(cicloId)).toBe(562_500);

    expect(await cambios(() => deshacer(entrada.id))).toEqual([62_500, 187_500, 0, -250_000]);
    expect(await e.auxiliar(cicloId)).toBe(750_000);
    expect(await e.h.hechosConError()).toEqual([]);
  });

  it('con el ciclo cerrado queda en variación y el ciclo no cambia', async () => {
    const { cicloId, entrada } = await insumoAplicado();
    await e.cerrar(cicloId);
    const antes = await e.auxiliar(cicloId);

    expect(await cambios(() => bonificar(entrada))).toEqual([-62_500, 0, -187_500, 250_000]);
    expect(await cambios(() => deshacer(entrada.id))).toEqual([62_500, 0, 187_500, -250_000]);
    expect(await e.auxiliar(cicloId)).toBe(antes);
    expect(await e.h.hechosConError()).toEqual([]);
  });
});
