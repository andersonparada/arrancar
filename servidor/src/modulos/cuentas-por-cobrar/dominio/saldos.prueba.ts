import { fechaDeEfecto, porqueNoAntes } from './documento-por-cobrar.js';
import { describe, expect, it } from 'vitest';
import { exigirDiferenciaMenor } from './ajuste-de-saldo.js';
import { exigirCobroAnulable } from './cobros/anulacion.js';
import { exigirOrigenesValidos, hashDeDevolucionDirecta } from './devolucion.js';
import {
  exigirCobroConSaldo,
  exigirFechaDeSaldo,
  exigirMismaClase,
  exigirQueCabeElSaldoAFavor,
} from './saldo-a-favor.js';
import { DocumentosEnMemoria } from '../pruebas/dobles-de-cartera.js';
import { SaldosDeCobrosEnMemoria } from '../pruebas/dobles-de-saldos.js';

const saldos = new SaldosDeCobrosEnMemoria();
const documentos = new DocumentosEnMemoria();
const codigo = (nombre: string) => expect.objectContaining({ codigo: nombre });

describe('fechas de lo ingresado desde «sin auxiliar»', () => {
  const factura = { fechaEmision: '2026-12-01', ingresadoEl: '2027-01-05', clase: 'cargo' as const };

  it('lo que nace de un cobro cuenta desde el día de entrada; antes es saldo a favor', () => {
    expect(fechaDeEfecto('2026-12-10', factura)).toBe('2027-01-05');
    expect(fechaDeEfecto('2027-02-01', factura)).toBe('2027-02-01');
    expect(fechaDeEfecto('2026-12-10', { fechaEmision: '2026-12-01', ingresadoEl: null })).toBe('2026-12-10');
  });

  it('lo que el usuario fecha aparte no puede ser antes, y se dice por qué', () => {
    expect(porqueNoAntes('2027-01-05', [factura])).toBe('la factura entró a la cartera el 05/01/2027');
    expect(porqueNoAntes('2026-12-10', [factura])).toBeNull();
  });
});

describe('saldo a favor de un recibo', () => {
  it('solo un recibo vigente con sobrante, y nunca el de la cuenta de apertura', () => {
    expect(() => exigirCobroConSaldo(saldos.sembrar())).not.toThrow();
    for (const cambios of [{ libreCentavos: 0 }, { estado: 'anulado' }, { forma: 'cuenta_de_apertura' }] as const) {
      expect(() => exigirCobroConSaldo(saldos.sembrar(cambios))).toThrow(codigo('cobro_sin_saldo_a_favor'));
    }
  });

  it('un recibo de control no paga un cargo fiscal sin cruce', () => {
    const control = saldos.sembrar({ esDeControl: true });
    const factura = documentos.sembrar({ clienteId: control.clienteId });
    expect(() => exigirMismaClase(control, factura, 0)).toThrow(codigo('clases_distintas_sin_cruce'));
    expect(() => exigirMismaClase(saldos.sembrar(), factura, 0)).not.toThrow();
  });

  it('no aplica más de lo que debe el cargo ni de lo que queda libre', () => {
    const cobro = saldos.sembrar({ libreCentavos: 5000 });
    const documento = documentos.sembrar({ clienteId: cobro.clienteId });
    const cargos = new Map([[documento.id, { documento, saldoCentavos: 4000 }]]);
    const linea = (montoCentavos: number) => [{ cargoId: documento.id, montoCentavos }];
    expect(() => exigirQueCabeElSaldoAFavor(cobro, cargos, linea(4000))).not.toThrow();
    expect(() => exigirQueCabeElSaldoAFavor(cobro, cargos, linea(4001))).toThrow(codigo('aplicacion_excede_el_saldo'));
    cargos.set(documento.id, { documento, saldoCentavos: 9000 });
    expect(() => exigirQueCabeElSaldoAFavor(cobro, cargos, linea(5001))).toThrow(codigo('saldo_a_favor_insuficiente'));
  });

  it('la fecha no es futura ni anterior a los hechos', () => {
    expect(() => exigirFechaDeSaldo('2026-03-15', '2026-03-20', { hechos: ['2026-03-12'] })).not.toThrow();
    for (const fecha of ['2026-03-21', '2026-03-11']) {
      expect(() => exigirFechaDeSaldo(fecha, '2026-03-20', { hechos: ['2026-03-12'] })).toThrow(
        codigo('fecha_de_aplicacion_invalida'),
      );
    }
  });
});

describe('diferencia menor', () => {
  const documento = documentos.sembrar({ totalCentavos: 10000 });
  const pedida = { documento, montoCentavos: 50, saldoCentavos: 50, ajustadoCentavos: 0, topeCentavos: 100 };
  const probar = (cambios: Partial<typeof pedida>) => () =>
    exigirDiferenciaMenor({ ...pedida, ...cambios, campo: 'monto' });

  it('cabe dentro del saldo y del tope, contando lo ya perdonado', () => {
    expect(probar({})).not.toThrow();
    expect(probar({ montoCentavos: 0 })).toThrow(codigo('monto_de_ajuste_invalido'));
    expect(probar({ montoCentavos: 51 })).toThrow(codigo('ajuste_excede_el_saldo'));
    expect(probar({ ajustadoCentavos: 60 })).toThrow(codigo('diferencia_menor_sobre_el_tope'));
  });
});

describe('devolución', () => {
  const origen = { cobroId: crypto.randomUUID(), abonoId: null, montoCentavos: 100 };

  it('cada origen es un recibo o una nota, una sola vez', () => {
    expect(() => exigirOrigenesValidos([origen])).not.toThrow();
    expect(() => exigirOrigenesValidos([])).toThrow(codigo('devolucion_sin_origenes'));
    expect(() => exigirOrigenesValidos([origen, origen])).toThrow(codigo('origen_de_devolucion_invalido'));
    expect(() => exigirOrigenesValidos([{ ...origen, abonoId: origen.cobroId }])).toThrow(
      codigo('origen_de_devolucion_invalido'),
    );
  });

  it('el hash de la autorización no depende del orden y cambia con el monto y el medio', () => {
    const otro = { cobroId: crypto.randomUUID(), abonoId: null, montoCentavos: 200 };
    const base = { clienteId: 'c', fecha: '2026-03-20', medio: 'efectivo' } as const;
    const hash = hashDeDevolucionDirecta({ ...base, origenes: [origen, otro] });
    expect(hashDeDevolucionDirecta({ ...base, origenes: [otro, origen] })).toBe(hash);
    expect(hashDeDevolucionDirecta({ ...base, origenes: [origen, { ...otro, montoCentavos: 201 }] })).not.toBe(hash);
    expect(hashDeDevolucionDirecta({ ...base, medio: 'transferencia', origenes: [origen, otro] })).not.toBe(hash);
  });
});

describe('qué cobros se anulan', () => {
  const situacion = { tieneDevoluciones: false, hoy: '2026-03-20', puedeAnularDelPasado: false };
  const anular =
    (cambios: Parameters<typeof saldos.sembrar>[0], mas = {}) =>
    () =>
      exigirCobroAnulable(saldos.sembrar(cambios), { ...situacion, ...mas });

  it('rechaza el de caja, el agrupado, el ya depositado, el devuelto y el anulado', () => {
    expect(anular({})).not.toThrow();
    expect(anular({ estado: 'anulado' })).toThrow(codigo('cobro_no_vigente'));
    expect(anular({ forma: 'caja' })).toThrow(codigo('cobro_de_caja'));
    expect(anular({ enGrupo: true })).toThrow(codigo('cobro_no_se_anula_aqui'));
    expect(anular({ depositoDeEfectivoId: 'd' })).toThrow(codigo('cobro_depositado'));
    expect(anular({}, { tieneDevoluciones: true })).toThrow(codigo('cobro_con_devoluciones'));
  });

  it('el directo de un día anterior pide el permiso de turnos cerrados', () => {
    expect(anular({ forma: 'directo' })).toThrow(codigo('anulacion_de_un_dia_anterior'));
    expect(anular({ forma: 'directo' }, { puedeAnularDelPasado: true })).not.toThrow();
    expect(anular({ forma: 'directo', fecha: '2026-03-20' })).not.toThrow();
  });
});

describe('anticipo reservado', () => {
  it('el anticipo de un pedido sin entregar no se usa para otra cosa', () => {
    const saldos = new SaldosDeCobrosEnMemoria();

    expect(() => exigirCobroConSaldo(saldos.sembrar({ reservadoPara: 'CV-000001' }))).toThrow(
      codigo('anticipo_reservado'),
    );
  });
});
