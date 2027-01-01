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

function responder(
  saldos: SaldoDeProvision[],
  registrarProvisiones = true,
  { sinBeneficiario = 0, veFichas = true, hayTrabajadores = true } = {},
) {
  const pedidos: unknown[] = [];
  const responderA = new ResponderAContabilidadDePlanilla({
    provisiones: {
      saldosDeLaEmpresa: async (...pedido: unknown[]) => (pedidos.push(pedido), saldos),
    } as never,
    politicas: {
      leer: async () => ({ detalleDeProvisiones: 'por_trabajador', registrarProvisiones, especieConIva: 'no' }),
    } as never,
    consultas: {
      nombresDeTrabajadoresALaVista: async () => new Map([['p1', 'Ana Pérez']]),
      retencionesSinBeneficiario: async () => sinBeneficiario,
      vacacionesConSuSueldo: async () => ({ personas: 0, dias: 0 }),
    } as never,
    vigencias: { listar: async () => [], agregarCambio: async () => undefined },
    regimen: { regimenIva: async () => null },
    fichas: { puedeVer: async () => veFichas },
    trabajadores: { enLaEmpresa: async () => hayTrabajadores },
  });
  return { responderA, pedidos };
}

describe('lo que Planilla responde a Contabilidad', () => {
  it('la etiqueta no lleva ningún monto, la respuesta se marca reservada y cuenta solo lo contable', async () => {
    const { responderA, pedidos } = responder([saldo({})]);

    const respuesta = await responderA.saldos(operador, { fecha: '2026-12-31', proposito: 'cuadratura' });

    expect(respuesta!.montosReservados).toBe(true);
    expect(respuesta!.lineas).toEqual([
      expect.objectContaining({ montoCentavos: -250_000, etiqueta: 'Provisión de aguinaldo por trabajador' }),
    ]);
    expect(respuesta!.lineas.every(({ etiqueta }) => !/\d/.test(etiqueta))).toBe(true);
    expect(pedidos).toEqual([['2026-12-31', { soloContables: true }]]);
  });

  it('sin ningún trabajador no dice nada: ni párrafos ni montos', async () => {
    const { responderA } = responder([], true, { hayTrabajadores: false });

    expect(await responderA.saldos(operador, { fecha: '2026-12-31', proposito: 'cuadratura' })).toBeNull();
  });

  it('en la apertura solo pasa lo acreedor y no trae los avisos de la cuadratura', async () => {
    const { responderA } = responder([saldo({}), saldo({ tipo: 'bono_14', saldoCentavos: -5_000 })]);

    const respuesta = await responderA.saldos(operador, { fecha: '2027-01-01', proposito: 'apertura' });

    expect(respuesta!.lineas).toHaveLength(1);
    expect(respuesta!.pendientes).toHaveLength(1);
  });

  it('con el registro apagado no informa líneas y pide a Contabilidad revisar el mayor de los roles de provisión', async () => {
    const { responderA } = responder([saldo({})], false);

    const respuesta = await responderA.saldos(operador, { fecha: '2027-02-28', proposito: 'cuadratura' });

    expect(respuesta!.lineas).toEqual([]);
    expect(respuesta!.saldosPorRevertir?.roles).toContain('provision_aguinaldo');
    expect(respuesta!.saldosPorRevertir?.mensaje).toContain('el contador debe revertirlos');
  });

  it('con el registro apagado y sin saldos registrados no pide revisar nada', async () => {
    const { responderA } = responder([saldo({ saldoCentavos: 0 })], false);

    const respuesta = await responderA.saldos(operador, { fecha: '2027-02-28', proposito: 'cuadratura' });

    expect(respuesta!.saldosPorRevertir).toBeUndefined();
  });

  it('en la cuadratura avisa de las retenciones sin beneficiario, sin cifras, y en la apertura no', async () => {
    const { responderA } = responder([saldo({})], true, { sinBeneficiario: 3 });

    const cuadratura = await responderA.saldos(operador, { fecha: '2027-02-28', proposito: 'cuadratura' });
    const apertura = await responderA.saldos(operador, { fecha: '2027-02-28', proposito: 'apertura' });

    expect(cuadratura!.pendientes).toContainEqual(expect.stringContaining('Retención sin beneficiario: 3 líneas'));
    expect(apertura!.pendientes.join(' ')).not.toContain('Retención sin beneficiario');
  });

  it('sin retenciones sin beneficiario no avisa', async () => {
    const { responderA } = responder([saldo({})]);

    const respuesta = await responderA.saldos(operador, { fecha: '2027-02-28', proposito: 'cuadratura' });

    expect(respuesta!.pendientes.join(' ')).not.toContain('Retención sin beneficiario');
  });

  it.each([
    [true, 'de Ana Pérez retenida: causa despido sin causa justificada'],
    [false, 'retenida de 1 relación terminada'],
  ])('con permiso de ver fichas %s dice «%s»', async (veFichas, esperado) => {
    const retenida = saldo({
      tipo: 'indemnizacion',
      conFiniquito: true,
      fechaDeFin: '2026-11-30',
      causaDeFin: 'despido_injustificado',
    });
    const { responderA } = responder([retenida], true, { veFichas });

    const respuesta = await responderA.saldos(operador, { fecha: '2026-12-31', proposito: 'cuadratura' });

    const aviso = respuesta!.pendientes.find((pendiente) => pendiente.includes('indemnización'));
    expect(aviso).toContain(esperado);
    expect(aviso?.includes('Ana')).toBe(veFichas);
    expect(aviso?.includes('despido')).toBe(veFichas);
  });
});
