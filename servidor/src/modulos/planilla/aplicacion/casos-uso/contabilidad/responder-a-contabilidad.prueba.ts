import { describe, expect, it } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { SaldoDeProvision } from '../../puertos/puertos-de-provisiones.js';
import { ResponderAContabilidadDePlanilla } from './responder-a-contabilidad.js';

const operador: Operador = { empresaId: 'e', cuentaId: 'c', usuarioId: 'u', esSuperacceso: false };

const saldo = (cambios: Partial<SaldoDeProvision>): SaldoDeProvision => ({
  relacionId: 'r1',
  trabajadorId: 't1',
  terceroId: 'p1',
  tipo: 'aguinaldo',
  saldoCentavos: 250_000,
  antiguedadDesde: '2026-01-01',
  fechaDeFin: null,
  causaDeFin: null,
  tipoDeContrato: 'indefinido',
  miembrosDeLaCadena: 1,
  conCargos: false,
  conFiniquito: false,
  devengadoDelPeriodoCentavos: 0,
  pagadoDelPeriodoCentavos: 0,
  ...cambios,
});

function responder(saldos: SaldoDeProvision[], registrarProvisiones = true) {
  const pedidos: unknown[] = [];
  const responderA = new ResponderAContabilidadDePlanilla({
    provisiones: {
      saldosDeLaEmpresa: async (...pedido: unknown[]) => (pedidos.push(pedido), saldos),
    } as never,
    politicas: {
      leer: async () => ({ detalleDeProvisiones: 'por_trabajador', registrarProvisiones, especieConIva: 'no' }),
    } as never,
    consultas: { nombresDeTerceros: async () => new Map([['p1', 'Ana Pérez']]) } as never,
    vigencias: { listar: async () => [], agregarCambio: async () => undefined },
    regimen: { regimenIva: async () => null },
  });
  return { responderA, pedidos };
}

describe('lo que Planilla responde a Contabilidad', () => {
  it('la etiqueta no lleva ningún monto, la respuesta se marca reservada y cuenta solo lo contable', async () => {
    const { responderA, pedidos } = responder([saldo({})]);

    const respuesta = await responderA.saldos(operador, { fecha: '2026-12-31', proposito: 'cuadratura' });

    expect(respuesta.montosReservados).toBe(true);
    expect(respuesta.lineas).toEqual([
      expect.objectContaining({ montoCentavos: -250_000, etiqueta: 'Provisión de aguinaldo por trabajador' }),
    ]);
    expect(respuesta.lineas.every(({ etiqueta }) => !/\d/.test(etiqueta))).toBe(true);
    expect(pedidos).toEqual([['2026-12-31', { soloContables: true }]]);
  });

  it('en la apertura solo pasa lo acreedor y no trae los avisos de la cuadratura', async () => {
    const { responderA } = responder([saldo({}), saldo({ tipo: 'bono_14', saldoCentavos: -5_000 })], false);

    const respuesta = await responderA.saldos(operador, { fecha: '2027-01-01', proposito: 'apertura' });

    expect(respuesta.lineas).toHaveLength(1);
    expect(respuesta.pendientes).toHaveLength(1);
  });

  it('en la cuadratura con el registro apagado avisa que el contador debe revertir los saldos', async () => {
    const { responderA } = responder([saldo({})], false);

    const respuesta = await responderA.saldos(operador, { fecha: '2027-02-28', proposito: 'cuadratura' });

    expect(respuesta.pendientes.join(' ')).toContain('el contador debe revertirlos');
  });
});
