import { describe, expect, it } from 'vitest';
import type {
  ConceptoEnElEvento,
  DatosDeMovimientoEnElEvento,
} from '../../../../core/contratos/bancos-movimientos.contratos.js';
import type { LineaSinNumerar } from '../../partida-automatica.js';
import { protegerRetenciones } from '../proteger-retenciones.js';
import { lineasDeMovimiento, lineasDeReclasificacion, soloCambiaElTercero } from './bancos-lineas.js';

const concepto = (conceptoId: string, montoCentavos: number, claveDeSistema: string | null = null) =>
  ({
    conceptoId,
    claveDeSistema,
    actividadDeFlujo: 'operacion',
    admiteFactura: false,
    montoCentavos,
  }) satisfies ConceptoEnElEvento;

const movimiento = (cambios: Partial<DatosDeMovimientoEnElEvento> = {}): DatosDeMovimientoEnElEvento => ({
  empresaId: 'empresa',
  movimientoId: 'movimiento',
  cuentaBancariaId: 'cuenta',
  tipo: 'credito',
  fecha: '2026-01-10',
  montoCentavos: 10_000,
  conceptos: [concepto('cobros', 10_000)],
  marcadoParaCuentasPorPagar: false,
  interesBrutoCentavos: null,
  isrRetenidoCentavos: null,
  beneficiario: null,
  numero: 1,
  chequeId: null,
  transferenciaId: null,
  ...cambios,
});

const tercerosDe = (datos: DatosDeMovimientoEnElEvento) =>
  lineasDeMovimiento(datos, 'evento').map(({ terceroId }) => terceroId ?? null);

describe('el tercero de un movimiento de Bancos en su partida (CT-TER-B)', () => {
  it('va en la línea del concepto y en cada concepto del desglose, nunca en la del banco', () => {
    expect(tercerosDe(movimiento({ terceroId: 'cliente' }))).toEqual([null, 'cliente']);
    const conceptos = [concepto('uno', 4_000), concepto('dos', 6_000)];
    expect(tercerosDe(movimiento({ terceroId: 'cliente', conceptos }))).toEqual([null, 'cliente', 'cliente']);
  });

  it('en los intereses va en el ingreso, no en el banco ni en el ISR', () => {
    const datos = movimiento({ terceroId: 'cliente', interesBrutoCentavos: 11_000, isrRetenidoCentavos: 1_000 });
    expect(tercerosDe(datos)).toEqual([null, null, 'cliente']);
  });

  it('lo marcado para Cuentas por pagar no lo lleva aunque el evento lo traiga', () => {
    const datos = movimiento({ tipo: 'debito', terceroId: 'proveedor', marcadoParaCuentasPorPagar: true });
    expect(tercerosDe(datos)).toEqual([null, null]);
  });

  it('un evento sin el campo da las mismas líneas que antes', () => {
    expect(lineasDeMovimiento(movimiento(), 'evento')).toEqual(
      lineasDeMovimiento(movimiento({ terceroId: null }), 'evento'),
    );
    expect(lineasDeMovimiento(movimiento(), 'evento')[1]).not.toHaveProperty('terceroId');
  });

  it('al reclasificar sale con el de antes y entra con el de después', () => {
    const lado = { conceptos: [concepto('cobros', 10_000)], marcado: false };
    const lineas = lineasDeReclasificacion({
      tipo: 'credito',
      antes: { ...lado, terceroId: 'uno' },
      despues: { ...lado, terceroId: 'dos' },
    });
    expect(lineas.map(({ terceroId, debe, haber, sale }) => [terceroId, debe, haber, sale ?? false])).toEqual([
      ['uno', 10_000, 0, true],
      ['dos', 0, 10_000, false],
    ]);
  });

  it('solo cambia el tercero si los conceptos, sus montos y la marca quedan iguales', () => {
    const antes = { conceptos: [concepto('cobros', 10_000)], marcado: false };
    expect(soloCambiaElTercero(antes, { ...antes, terceroId: 'uno' })).toBe(true);
    expect(soloCambiaElTercero(antes, antes)).toBe(false);
    expect(soloCambiaElTercero(antes, { ...antes, conceptos: [concepto('otro', 10_000)], terceroId: 'uno' })).toBe(
      false,
    );
  });
});

describe('lo que cae en la cuenta de retenciones a terceros (P-14)', () => {
  const linea = (cuentaId: string, terceroId: string | null) => ({ cuentaId, terceroId }) as LineaSinNumerar;
  const proteccion = { glosa: 'Cheque 5', referencia: 'RET-0190A000' };
  const partida = { lineas: [linea('banco', null), linea('retenciones', 'juzgado')], glosa: 'Cheque 5 a Juana' };

  it('reserva su tercero y deja la glosa sin nombres', () => {
    const protegida = protegerRetenciones(partida, 'retenciones', proteccion);
    expect(protegida.glosa).toBe('Cheque 5');
    expect(protegida.lineas[1]).toMatchObject({
      permisoDeLectura: 'planilla.embargos.ver',
      referenciaReservada: 'RET-0190A000',
    });
    expect(protegida.lineas[0]).not.toHaveProperty('permisoDeLectura');
  });

  it('sin esa cuenta en la partida, o sin enlazar, no cambia nada', () => {
    for (const cuenta of ['otra', null]) expect(protegerRetenciones(partida, cuenta, proteccion)).toEqual(partida);
  });
});
