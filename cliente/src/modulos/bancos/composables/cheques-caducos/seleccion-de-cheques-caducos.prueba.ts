import { describe, expect, it } from 'vitest';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import type { ChequeCaduco } from '../../servicios/cheques-caducos.api';
import {
  avisoDeAnulacion,
  avisosDeModulosDelLote,
  cantidadDeApertura,
  conCheque,
  estanTodosMarcados,
  motivoSugerido,
  problemasDelError,
  seleccionDeTodos,
  seleccionVigente,
  textoDeProblemas,
  totalDeLaSeleccion,
} from './seleccion-de-cheques-caducos';

const cheque = (chequeId: string, monto: string, numero = 1): ChequeCaduco => ({
  chequeId,
  movimientoId: `m-${chequeId}`,
  cuentaBancariaId: 'cb',
  cuentaBancariaNombre: 'Monetaria',
  serie: null,
  numero,
  fecha: '2026-01-10',
  diasDeAntiguedad: 262,
  beneficiario: 'Proveedor',
  monto,
  moneda: 'GTQ',
  montoEnQuetzales: monto,
  mesConciliado: false,
  origen: 'suelto',
  moduloDeOrigen: null,
  parteDeApertura: null,
  puedeAnular: true,
  ligas: [],
});

const cheques = [cheque('a', '0.10', 1), cheque('b', '0.20', 2), cheque('c', '1250.50', 3)];

describe('selección de cheques caducos', () => {
  it('cuenta cuántos de los marcados son de la carga inicial', () => {
    const conApertura = [
      { ...cheques[0]!, parteDeApertura: 'cheque_en_circulacion' as const, origen: 'apertura' as const },
      cheques[1]!,
      { ...cheques[2]!, parteDeApertura: 'cheque_posfechado' as const, origen: 'suelto' as const },
    ];
    expect(cantidadDeApertura(conApertura, ['a', 'b', 'c'])).toBe(1);
    expect(cantidadDeApertura(conApertura, ['b'])).toBe(0);
    expect(cantidadDeApertura(conApertura, [])).toBe(0);
  });

  it('suma en centavos enteros: 0.10 + 0.20 es exactamente 0.30', () => {
    expect(totalDeLaSeleccion(cheques, ['a', 'b'])).toEqual({
      cantidad: 2,
      monto: '0.30',
      porMoneda: [{ moneda: 'GTQ', monto: '0.30' }],
    });
    expect(totalDeLaSeleccion(cheques, [])).toEqual({ cantidad: 0, monto: '0.00', porMoneda: [] });
  });

  it('con monedas distintas suma el equivalente en quetzales y cada moneda por separado', () => {
    const mezcla = [
      cheque('q', '100.00'),
      { ...cheque('d', '50.00'), moneda: 'USD', montoEnQuetzales: '382.25' },
      { ...cheque('e', '10.00'), moneda: 'EUR', montoEnQuetzales: '85.00' },
    ];
    expect(totalDeLaSeleccion(mezcla, ['q', 'd', 'e'])).toEqual({
      cantidad: 3,
      monto: '567.25',
      porMoneda: [
        { moneda: 'GTQ', monto: '100.00' },
        { moneda: 'EUR', monto: '10.00' },
        { moneda: 'USD', monto: '50.00' },
      ],
    });
  });

  it('marca y desmarca uno sin repetirlo, y todo lo filtrado de una vez', () => {
    expect(conCheque(['a'], 'b', true)).toEqual(['a', 'b']);
    expect(conCheque(['a', 'b'], 'a', true)).toEqual(['a', 'b']);
    expect(conCheque(['a', 'b'], 'a', false)).toEqual(['b']);
    expect(seleccionDeTodos(cheques, true)).toEqual(['a', 'b', 'c']);
    expect(seleccionDeTodos(cheques, false)).toEqual([]);
  });

  it('al recargar, olvida lo seleccionado que ya no está en la lista', () => {
    expect(seleccionVigente([cheques[0]!], ['a', 'b'])).toEqual(['a']);
  });

  it('lo que otro módulo no deja anular no se marca, ni con «todos»', () => {
    const conLigado = [cheques[0]!, { ...cheques[1]!, puedeAnular: false }];
    expect(seleccionDeTodos(conLigado, true)).toEqual(['a']);
    expect(seleccionVigente(conLigado, ['a', 'b'])).toEqual(['a']);
    expect(estanTodosMarcados(conLigado, ['a'])).toBe(true);
    expect(estanTodosMarcados([conLigado[1]!], [])).toBe(false);
  });

  it('sugiere el motivo con el plazo de la empresa', () => {
    expect(motivoSugerido(7)).toBe('Cheque caduco: más de 7 meses sin cobrar');
    expect(motivoSugerido(1)).toBe('Cheque caduco: más de 1 mes sin cobrar');
  });

  it('el aviso respeta el singular', () => {
    expect(avisoDeAnulacion(1)).toBe('1 cheque anulado con su nota de crédito inversa.');
    expect(avisoDeAnulacion(3)).toBe('3 cheques anulados con su nota de crédito inversa.');
  });

  it('lee los problemas por cheque solo del error de la anulación en lote', () => {
    const problemas = [{ chequeId: 'b', codigo: 'cheque_no_es_caduco', mensaje: 'Ya no es caduco.' }];
    const delLote = new ErrorApi(422, { codigo: 'anulacion_en_lote_con_problemas', mensaje: 'x', detalles: problemas });

    expect(problemasDelError(delLote)).toEqual(problemas);
    expect(problemasDelError(new ErrorApi(422, { codigo: 'otro', mensaje: 'x', detalles: problemas }))).toEqual([]);
    expect(problemasDelError(new Error('x'))).toEqual([]);
    expect(textoDeProblemas(cheques, problemas)).toEqual(['Cheque 2 (Monetaria): Ya no es caduco.']);
    expect(textoDeProblemas(cheques, [{ ...problemas[0]!, chequeId: 'z' }])).toEqual(['Un cheque: Ya no es caduco.']);
  });
});

describe('lo que la anulación en lote hace con los cheques de otros módulos', () => {
  const de = (chequeId: string, moduloDeOrigen: string | null) => ({ ...cheque(chequeId, '1.00'), moduloDeOrigen });
  const lista = [de('a', 'planilla'), de('b', 'cuentas-por-pagar'), de('c', 'cuentas-por-pagar'), de('d', null)];

  it('avisa que con los de Cuentas por pagar se anula también su pago, y que los demás los revisa su módulo', () => {
    expect(avisosDeModulosDelLote(lista, ['a', 'b', 'c', 'd'])).toEqual([
      '2 de estos cheques son de Cuentas por pagar: al anularlos también se anula su pago o su retiro, y las facturas que cubrían vuelven a quedar con saldo pendiente.',
      '1 es de Planilla: ese módulo revisa si se puede anular.',
      'Si alguno no se puede, no se anula ninguno y aquí se dice cuál.',
    ]);
  });

  it('cuenta solo los marcados; sin cheques de otros módulos no dice nada', () => {
    expect(avisosDeModulosDelLote(lista, ['b'])).toEqual([
      '1 de estos cheques es de Cuentas por pagar: al anularlo también se anula su pago o su retiro, y las facturas que cubría vuelven a quedar con saldo pendiente.',
      'Si alguno no se puede, no se anula ninguno y aquí se dice cuál.',
    ]);
    expect(avisosDeModulosDelLote(lista, ['d'])).toEqual([]);
  });
});

describe('lo que cabe en una anulación', () => {
  const muchos = Array.from({ length: 250 }, (_, i) => ({ chequeId: `c${i}`, puedeAnular: true }) as never);

  it('«marcar todos» y marcar de uno en uno no pasan de 200', () => {
    const todos = seleccionDeTodos(muchos, true);
    expect(todos).toHaveLength(200);
    expect(estanTodosMarcados(muchos, todos)).toBe(true);
    expect(conCheque(todos, 'c240', true)).toHaveLength(200);
  });
});
