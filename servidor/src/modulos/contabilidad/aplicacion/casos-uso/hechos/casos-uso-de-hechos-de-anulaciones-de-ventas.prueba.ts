import { beforeEach, describe, expect, it } from 'vitest';
import type { RolDeCuenta } from '../../../../core/contratos/contabilidad.contratos.js';
import { ProveedoresEnMemoria } from '../../../pruebas/dobles-de-hechos.js';
import { armarEscenarioDeHechos, eventoRegistrado, operador } from '../../../pruebas/escenario-de-hechos.soporte.js';
import { saldoDe } from '../../../pruebas/saldos-de-partidas.soporte.js';
import { ResolverHecho } from './resolver-hecho.js';

let e: Awaited<ReturnType<typeof armarEscenarioDeHechos>>;
let cuentas: Record<'caja' | 'clientes' | 'anticipos' | 'ingresos', string>;

beforeEach(async () => {
  e = await armarEscenarioDeHechos();
  e.dependencias.proveedores = new ProveedoresEnMemoria({}, { cliente: 'tercero-cliente' });
  const crear = async (codigo: string, nombre: string) => (await e.crearDetalle({ codigo, nombre })).id;
  cuentas = {
    caja: await crear('1.4', 'Caja de los turnos'),
    clientes: await crear('1.6', 'Clientes'),
    anticipos: await crear('1.8', 'Anticipos de clientes'),
    ingresos: await crear('1.9', 'Ventas'),
  };
});

const enlazar = (...roles: Array<[RolDeCuenta, keyof typeof cuentas]>) => {
  for (const [rol, cuenta] of roles) e.enlaces.enlazar(rol, cuentas[cuenta]);
};

const saldos = () => Object.values(cuentas).map((cuenta) => saldoDe(e, cuenta));

const cobrado = (cambios: object = {}) =>
  eventoRegistrado('cuentas-por-cobrar.cobro_registrado', {
    ...{ cobroId: 'recibo', clienteId: 'cliente', forma: 'caja', fecha: '2026-05-04', montoCentavos: 4_000 },
    ...{ destinoDelDinero: 'caja', saldoAFavorCentavos: 4_000, cuentaBancariaId: null },
    ...{ aplicaciones: [], retenciones: [] },
    ...cambios,
  });
const saldoAplicado = () =>
  eventoRegistrado('cuentas-por-cobrar.saldo_a_favor_aplicado', {
    ...{ cobroId: 'recibo', clienteId: 'cliente', fecha: '2026-05-04', montoCentavos: 4_000 },
  });
const cobroAnulado = () =>
  eventoRegistrado('cuentas-por-cobrar.cobro_anulado', {
    ...{ cobroId: 'recibo', fechaDeAnulacion: '2026-05-04', anulacionEnBancos: null },
  });
const venta = (nombre: 'venta_registrada' | 'venta_anulada') =>
  eventoRegistrado(`cuentas-por-cobrar.${nombre}`, {
    ...{ ventaId: 'venta', clienteId: 'cliente', clase: 'control', fecha: '2026-05-04', entregada: true },
    ...{ entrega: 'entregada', inscrita: true, regimenIva: 'general', totalCentavos: 4_000, lineas: [], pagos: [] },
  });
const estadoDe = ({ id }: { id: string }) => e.hechos.de(id)?.estado;

describe('anular un recibo con algo de él todavía sin contabilizar', () => {
  it('con solo lo aplicado asentado, espera al recibo y al final no queda nada', async () => {
    enlazar(['clientes', 'clientes'], ['anticipos_de_clientes', 'anticipos']);
    const [alta, aplicado, anulado] = [cobrado(), saldoAplicado(), cobroAnulado()];

    await e.avisar(alta);
    await e.avisar(aplicado);
    await e.avisar(anulado);
    expect([estadoDe(alta), estadoDe(aplicado), estadoDe(anulado)]).toEqual([
      'con_error',
      'contabilizado',
      'con_error',
    ]);

    enlazar(['caja_de_ventas', 'caja']);
    await e.reprocesar();

    expect(saldos()).toEqual([0, 0, 0, 0]);
    expect(estadoDe(anulado)).toBe('contabilizado');
  });

  it('lo aplicado que falló no se asienta después de anularlo', async () => {
    enlazar(['caja_de_ventas', 'caja'], ['anticipos_de_clientes', 'anticipos']);
    const [alta, aplicado, anulado] = [cobrado(), saldoAplicado(), cobroAnulado()];

    await e.avisar(alta);
    await e.avisar(aplicado);
    await e.avisar(anulado);
    expect(estadoDe(aplicado)).toBe('con_error');

    enlazar(['clientes', 'clientes']);
    await e.reprocesar();

    expect(saldos()).toEqual([0, 0, 0, 0]);
    expect(estadoDe(aplicado)).toBe('sin_partida');
  });
});

describe('anular lo que no se registró solo', () => {
  const resolver = (eventoId: string) =>
    new ResolverHecho(e.dependencias).ejecutar(operador, { eventoId, motivo: 'Se hizo a mano' });

  it.each([
    ['una venta', () => [venta('venta_registrada'), venta('venta_anulada')] as const],
    ['un cobro', () => [cobrado({ destinoDelDinero: 'tarjeta_por_liquidar' }), cobroAnulado()] as const],
  ])('%s ya resuelta a mano deja la anulación a la vista, y se resuelve', async (_caso, armar) => {
    const [alta, anulacion] = armar();
    await e.avisar(alta);
    await resolver(alta.id);

    await e.avisar(anulacion);
    await e.reprocesar();

    expect(e.hechos.de(anulacion.id)).toMatchObject({
      estado: 'con_error',
      errorCodigo: 'sin_regla_contable',
      errorDetalle: expect.stringContaining('Si hizo una partida a mano, revérsela'),
    });
    await resolver(anulacion.id);
    expect(estadoDe(anulacion)).toBe('sin_partida');
  });

  it('avisa aunque lo resuelto a mano hoy ya se contabilizaría solo', async () => {
    const [alta, anulacion] = [cobrado({ destinoDelDinero: 'tarjeta_por_liquidar' }), cobroAnulado()];
    await e.avisar(alta);
    await resolver(alta.id);
    // Como si la empresa hubiera cambiado lo que hacía falta para que el alta tenga regla.
    Object.assign(alta.datos as object, { destinoDelDinero: 'caja' });

    await e.avisar(anulacion);

    expect(estadoDe(anulacion)).toBe('con_error');
  });

  it('el número de la partida, si se anota, queda junto al motivo', async () => {
    const alta = venta('venta_registrada');
    await e.avisar(alta);

    const datos = { eventoId: alta.id, motivo: 'Se hizo a mano', partida: '12' };
    await new ResolverHecho(e.dependencias).ejecutar(operador, datos);

    expect(e.hechos.de(alta.id)?.errorDetalle).toBe('Resuelto a mano: Se hizo a mano (partida 12)');
  });

  it('con algo aplicado ya asentado, lo deshace y además avisa', async () => {
    enlazar(['clientes', 'clientes'], ['anticipos_de_clientes', 'anticipos']);
    const anulado = cobroAnulado();

    await e.avisar(cobrado({ destinoDelDinero: 'tarjeta_por_liquidar' }));
    await e.avisar(saldoAplicado());
    await e.avisar(anulado);

    expect(saldos()).toEqual([0, 0, 0, 0]);
    expect(estadoDe(anulado)).toBe('con_error');
  });
});
