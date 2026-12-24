/**
 * DEMO-6j (2O3): un pago fechado en un mes ya cerrado mueve Proveedores y Bancos en otra fecha; las Cuadraturas lo
 * muestran como asentado después en las dos cuentas y no como diferencia.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { crearCuentaDeDetalle, fijarElInicioDeLaEmpresa } from './soporte/contabilidad-de-modulos.js';
import { EscenarioDePagos } from './soporte/cuentas-por-pagar-pagar.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cerrarMes } from './soporte/escenario-de-cierre-mensual.js';
import { enlazarRol, iniciarContabilidad, MODULOS_DE_HECHOS } from './soporte/escenario-de-hechos-api.js';

const entorno = usarEntornoApi();
let e: EscenarioDePagos;

function exigir<T>(respuesta: { estado: number; cuerpo: T }, estado = 200): T {
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);
  return respuesta.cuerpo;
}

beforeAll(async () => {
  e = await EscenarioDePagos.conModulos({
    entorno,
    usuario: 'conciliadopagos',
    fiscal: {},
    modulos: MODULOS_DE_HECHOS,
  });
  const { escenario } = e.mundo;
  await fijarElInicioDeLaEmpresa(escenario.cuenta, '2026-01-01');
  await iniciarContabilidad(escenario);
  const banco = await crearCuentaDeDetalle(e.propietario(), { codigo: '1.4', nombre: 'Banco' });
  await enlazarRol(escenario, { rol: 'cuenta_bancaria', llave: e.cuentaBancariaId, cuentaId: banco });
});

describe('un pago con fecha de un mes cerrado', () => {
  it('cuadra Proveedores y el banco contando lo asentado después', async () => {
    const proveedor = await e.mundo.unProveedor();
    const libroId = await e.mundo.documentos.registrar({
      ...{ proveedorId: proveedor.proveedorId, nitEmisor: proveedor.nitEmisor },
      ...{ fechaEmision: '2026-01-10', fechaRecepcion: '2026-01-10' },
    });
    const cargo = await e.autorizar((await e.mundo.documentos.fila(libroId))!.id);
    const contrasena = await e.contrasena(proveedor, [cargo]);
    exigir(await cerrarMes(e.propietario(), 1, { motivo: 'Cierre de enero' }));
    const aplicaciones = [{ contrasenaId: contrasena, cargoId: cargo, monto: '500.00' }];
    exigir(await e.pagar(e.nota(proveedor.proveedorId, aplicaciones, { fecha: '2026-01-20' })), 201);

    const cuadratura = exigir(await e.propietario().get('/api/contabilidad/reportes/cuadraturas?corte=2026-01-31')) as {
      comparadas: Array<{ cuenta: string; mayor: string; conciliatorias: string; sinExplicar: string }>;
      conciliado: { documentos: number; monto: string };
    };

    const de = (nombre: string) => cuadratura.comparadas.find(({ cuenta }) => cuenta === nombre);
    expect(de('1.1 Proveedores')).toMatchObject({ conciliatorias: '500.00', sinExplicar: '0.00' });
    // El saldo inicial de la cuenta de la prueba no tiene partida de apertura: eso sí queda sin explicar.
    expect(de('1.4 Banco')).toMatchObject({ mayor: '0.00', conciliatorias: '-500.00', sinExplicar: '-1000.00' });
    expect(cuadratura.conciliado).toEqual({ documentos: 1, monto: '500.00' });
  });
});
