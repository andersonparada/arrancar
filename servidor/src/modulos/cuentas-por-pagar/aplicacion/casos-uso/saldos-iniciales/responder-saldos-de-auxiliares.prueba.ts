import { describe, expect, it } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { SaldoDeProveedorParaContabilidad } from '../../puertos/puertos-de-saldos-para-contabilidad.js';
import { ResponderSaldosDeAuxiliaresDeCuentasPorPagar } from './responder-saldos-de-auxiliares.js';

const operador = { empresaId: 'e-1' } as Operador;

const saldo = (datos: Partial<SaldoDeProveedorParaContabilidad>): SaldoDeProveedorParaContabilidad => ({
  proveedorId: 'p-1',
  terceroId: 't-1',
  categoriaId: null,
  nombre: 'Veterinaria El Sol',
  netoCentavos: 0,
  retencionesPorPracticarCentavos: 0,
  retencionesDeSaldosPagadosCentavos: 0,
  ...datos,
});

function responderCon(saldos: SaldoDeProveedorParaContabilidad[]) {
  const pedidos: unknown[] = [];
  const responder = new ResponderSaldosDeAuxiliaresDeCuentasPorPagar({
    consultas: {
      porProveedor: async (corte) => {
        pedidos.push(corte);
        return saldos;
      },
    },
    cargaInicial: { obtener: async () => ({ fechaDeInicio: '2027-01-01', cerrada: true }) },
  });
  return { responder, pedidos };
}

describe('responder saldos de auxiliares de Cuentas por pagar', () => {
  it('lo que se debe es acreedor (negativo), por tercero y con la categoría como llave', async () => {
    const { responder, pedidos } = responderCon([
      saldo({ netoCentavos: 120_000, categoriaId: 'cat-1' }),
      saldo({ proveedorId: 'p-2', terceroId: 't-2', nombre: 'Sin saldo', netoCentavos: 0 }),
    ]);
    const respuesta = await responder.ejecutar(operador, { fecha: '2026-12-31', proposito: 'cuadratura' });
    expect(respuesta.nombreDelModulo).toBe('Cuentas por pagar');
    expect(respuesta.lineas).toEqual([
      { rol: 'proveedores', llave: 'cat-1', terceroId: 't-1', montoCentavos: -120_000, etiqueta: 'Veterinaria El Sol' },
    ]);
    expect(pedidos).toEqual([{ empresaId: 'e-1', corte: '2026-12-31', fechaDeInicio: '2027-01-01' }]);
  });

  it('una nota a favor (neto negativo) queda como deudor', async () => {
    const { responder } = responderCon([saldo({ netoCentavos: -5_000 })]);
    const { lineas } = await responder.ejecutar(operador, { fecha: '2026-12-31', proposito: 'apertura' });
    expect(lineas[0]?.montoCentavos).toBe(5_000);
  });

  it('las retenciones por practicar solo van en la apertura, en una línea sin auxiliar ni llave', async () => {
    const { responder } = responderCon([
      saldo({ netoCentavos: 100_000, retencionesPorPracticarCentavos: 1_500 }),
      saldo({ proveedorId: 'p-2', terceroId: 't-2', netoCentavos: 50_000, retencionesPorPracticarCentavos: 500 }),
    ]);
    const apertura = await responder.ejecutar(operador, { fecha: '2026-12-31', proposito: 'apertura' });
    expect(apertura.lineas.filter(({ rol }) => rol === 'retenciones_de_apertura')).toEqual([
      {
        rol: 'retenciones_de_apertura',
        llave: null,
        terceroId: null,
        montoCentavos: -2_000,
        etiqueta: 'Retenciones por practicar de los saldos iniciales',
      },
    ]);
    const cuadratura = await responder.ejecutar(operador, { fecha: '2026-12-31', proposito: 'cuadratura' });
    expect(cuadratura.lineas.some(({ rol }) => rol === 'retenciones_de_apertura')).toBe(false);
  });

  it('las retenciones de saldos iniciales ya pagados no se asientan: se avisan como pendiente (solo en la apertura)', async () => {
    const { responder } = responderCon([saldo({ netoCentavos: 0, retencionesDeSaldosPagadosCentavos: 5_000 })]);
    const apertura = await responder.ejecutar(operador, { fecha: '2026-06-30', proposito: 'apertura' });
    expect(apertura.lineas).toEqual([]);
    expect(apertura.pendientes).toHaveLength(1);
    expect(apertura.pendientes[0]).toContain('Q50.00');
    const cuadratura = await responder.ejecutar(operador, { fecha: '2026-06-30', proposito: 'cuadratura' });
    expect(cuadratura.pendientes).toEqual([]);
  });

  it('sin retenciones no agrega la línea', async () => {
    const { responder } = responderCon([saldo({ netoCentavos: 100_000 })]);
    const { lineas } = await responder.ejecutar(operador, { fecha: '2026-12-31', proposito: 'apertura' });
    expect(lineas).toHaveLength(1);
  });
});
