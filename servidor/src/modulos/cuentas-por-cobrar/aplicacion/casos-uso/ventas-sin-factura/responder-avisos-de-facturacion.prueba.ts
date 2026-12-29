import { describe, expect, it } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { LineaSinFactura } from '../../../dominio/ventas-sin-factura.js';
import { ResponderAvisosDeFacturacion } from './responder-avisos-de-facturacion.js';

const operador = {} as Operador;

const linea: LineaSinFactura = {
  ...{ ventaId: 'venta', numero: 1, fechaDeEntrega: '2026-05-04', clienteId: null, nombreDelCliente: 'Vecina' },
  ...{ estadoFiscal: 'rechazado', totalCentavos: 112_000, pagadoCentavos: 0, conIva: true },
  ...{ cerradaEl: null, ajustada: false, esServicio: false, claseFiscal: 'gravada', conceptoDeIngresoId: null },
  lineaCentavos: 112_000,
};

interface Caso {
  activos?: boolean;
  certifica?: boolean;
  lineas?: LineaSinFactura[];
  sinConfirmar?: number;
  anulacionesEnTramite?: number;
}

const responder = ({ activos = true, certifica = true, lineas = [], ...pendientes }: Caso) =>
  new ResponderAvisosDeFacturacion({
    guardia: { ejecutar: (_contexto: unknown, _requisito: unknown, trabajo: () => unknown) => trabajo() } as never,
    modulos: { estanActivos: async () => activos },
    ajustes: {
      certificaDesdeLaVenta: async () => certifica,
      lineasSinFactura: async () => lineas,
      sinConfirmar: async () => pendientes.sinConfirmar ?? 0,
      anulacionesEnTramite: async () => pendientes.anulacionesEnTramite ?? 0,
      bloquearVentas: async () => {},
      marcarAjustada: async () => {},
    },
  }).ejecutar(operador, { periodo: '2026-05-01' });

describe('lo que se avisa al declarar', () => {
  it('a quien factura en el portal o sin factura electrónica no se le avisa nada', async () => {
    expect((await responder({ certifica: false, lineas: [linea] })).avisos).toBeUndefined();
    expect((await responder({ activos: false, lineas: [linea] })).avisos).toBeUndefined();
    expect((await responder({})).avisos).toEqual([]);
  });

  it('avisa las anulaciones pedidas al certificador que no terminan', async () => {
    const { avisos } = await responder({ anulacionesEnTramite: 1 });

    expect(avisos).toEqual([expect.objectContaining({ codigo: 'anulaciones_en_tramite', cantidad: 1 })]);
  });

  it('dice cuántas faltan, el IVA exigible en quetzales, las rechazadas y las sin confirmar', async () => {
    const { avisos, cifras } = await responder({ lineas: [linea], sinConfirmar: 2 });

    expect(cifras).toEqual([]);
    expect(avisos!.map(({ codigo, cantidad }) => [codigo, cantidad])).toEqual([
      ['ventas_sin_factura', 1],
      ['facturas_rechazadas', 1],
      ['facturas_sin_confirmar', 2],
    ]);
    expect(avisos![0]!.mensaje).toContain('120.00');
  });
});
