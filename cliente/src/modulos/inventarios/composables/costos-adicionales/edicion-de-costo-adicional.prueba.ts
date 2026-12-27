import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Documento } from '../../servicios/documentos.api';
import type { LineaPorRecibir } from '../../servicios/recepciones.api';
import {
  costoAdicionalNuevo,
  datosDeCostoAdicional,
  eligeSaldoInicial,
  entradasARepartir,
  erroresDeCostoAdicional,
  filtrarEntradas,
  opcionesDeLineas,
  resumenDeCostoAdicional,
  type EdicionDeCostoAdicional,
} from './edicion-de-costo-adicional';

const renglon = (movimientoId: string, articuloNombre: string) => ({
  movimientoId,
  articuloId: `a-${movimientoId}`,
  articuloCodigo: 'PIE-1',
  articuloNombre,
  loteId: null,
  loteCodigo: null,
  cantidad: '100.0000',
  unidadBaseNombre: 'libra',
  cantidadEscrita: null,
  unidadEscritaSimbolo: null,
  costoUnitario: '2.000000',
  costoTotal: '200.00',
});

const recepcion = (fecha: string, estado: 'vigente' | 'anulado', renglones = [renglon('m1', 'Pienso')]) =>
  ({ estado, fecha, bodegaNombre: 'Bodega 1', renglones }) as unknown as Documento;

const lleno = (datos: Partial<EdicionDeCostoAdicional> = {}): EdicionDeCostoAdicional => ({
  ...costoAdicionalNuevo('2026-11-24'),
  lineaId: 'l1',
  monto: '30.00',
  elegidas: ['m1'],
  ...datos,
});

beforeEach(() => setActivePinia(createPinia()));

describe('costo adicional: formulario', () => {
  it('abre con la fecha de hoy, la línea del libro como origen y el reparto por valor', () => {
    expect(costoAdicionalNuevo('2026-11-24')).toMatchObject({ origen: 'linea', base: 'valor', elegidas: [] });
  });

  it('sin el Libro de compras abre con otro documento como origen', () => {
    expect(costoAdicionalNuevo('2026-11-24', false)).toMatchObject({ origen: 'soporte', lineaId: null });
    expect(erroresDeCostoAdicional(costoAdicionalNuevo('2026-11-24', false))).not.toHaveProperty('lineaId');
  });

  it('pide origen, monto y entradas con el mensaje de qué hacer', () => {
    const errores = erroresDeCostoAdicional(costoAdicionalNuevo('2026-11-24'));
    expect(Object.keys(errores).sort()).toEqual(['entradas', 'lineaId', 'monto']);
    expect(errores.lineaId).toMatch(/Otro documento/);
  });

  it('con soporte pide el documento escrito en vez de la línea', () => {
    const errores = erroresDeCostoAdicional(lleno({ origen: 'soporte', lineaId: null }));
    expect(errores.soporte).toMatch(/DUCA/);
    expect(errores.lineaId).toBeUndefined();
  });

  it('no deja pasar un monto en cero ni con tres decimales', () => {
    expect(erroresDeCostoAdicional(lleno({ monto: '0' })).monto).toBeDefined();
    expect(erroresDeCostoAdicional(lleno({ monto: '1.234' })).monto).toBeDefined();
    expect(erroresDeCostoAdicional(lleno())).toEqual({});
  });

  it('a mano las partes deben sumar el monto y dice cuánto falta', () => {
    const edicion = lleno({ base: 'manual', elegidas: ['m1', 'm2'], partes: { m1: '10.00', m2: '15.00' } });
    expect(erroresDeCostoAdicional(edicion).entradas).toMatch(/faltan? repartir Q\s?5\.00/i);
    const completo = { ...edicion, partes: { m1: '10.00', m2: '20.00' } };
    expect(erroresDeCostoAdicional(completo)).toEqual({});
  });

  it('a mano pide la parte de cada entrada marcada', () => {
    const edicion = lleno({ base: 'manual', elegidas: ['m1', 'm2'], partes: { m1: '30.00' } });
    expect(erroresDeCostoAdicional(edicion).entradas).toMatch(/parte de cada entrada/);
  });
});

describe('costo adicional: lo que se manda', () => {
  it('con una línea manda la línea y no el soporte; sin partes salvo a mano', () => {
    expect(datosDeCostoAdicional(lleno({ soporte: 'DUCA 1' }))).toEqual({
      fecha: '2026-11-24',
      lineaId: 'l1',
      soporte: null,
      monto: '30.00',
      base: 'valor',
      observaciones: null,
      entradas: [{ movimientoDeEntradaId: 'm1', parte: null }],
    });
  });

  it('con soporte manda el soporte recortado y no la línea', () => {
    const datos = datosDeCostoAdicional(lleno({ origen: 'soporte', soporte: ' DUCA 26-1 ' }));
    expect(datos).toMatchObject({ lineaId: null, soporte: 'DUCA 26-1' });
  });

  it('a mano manda la parte de cada entrada', () => {
    const datos = datosDeCostoAdicional(lleno({ base: 'manual', partes: { m1: ' 30.00 ' } }));
    expect(datos.entradas).toEqual([{ movimientoDeEntradaId: 'm1', parte: '30.00' }]);
  });

  it('el resumen dice cuánto, a cuántas entradas y qué pasa con lo que ya salió', () => {
    const resumen = resumenDeCostoAdicional(lleno({ elegidas: ['m1', 'm2'] }));
    expect(resumen).toMatch(/2 entradas/);
    expect(resumen).toMatch(/va a resultados/);
    expect(resumen).toMatch(/según el valor/);
  });
});

describe('costo adicional: qué se puede elegir', () => {
  it('toma las entradas de las recepciones vigentes, de la más reciente a la más antigua', () => {
    const entradas = entradasARepartir([
      recepcion('2026-10-01', 'vigente', [renglon('a', 'Sal')]),
      recepcion('2026-11-01', 'vigente', [renglon('b', 'Pienso')]),
      recepcion('2026-11-15', 'anulado', [renglon('c', 'Maíz')]),
    ]);
    expect(entradas.map((e) => e.movimientoId)).toEqual(['b', 'a']);
  });

  it('busca por artículo sin tildes ni mayúsculas', () => {
    const entradas = entradasARepartir([recepcion('2026-11-01', 'vigente', [renglon('a', 'Maíz amarillo')])]);
    expect(filtrarEntradas(entradas, 'MAIZ')).toHaveLength(1);
    expect(filtrarEntradas(entradas, 'trigo')).toHaveLength(0);
    expect(filtrarEntradas(entradas, '  ')).toHaveLength(1);
  });

  it('ofrece las líneas de factura con pendiente, por nombre, y deja fuera las notas de crédito', () => {
    const linea = (datos: Partial<LineaPorRecibir>) =>
      ({
        lineaId: 'x',
        numeroDeLinea: 1,
        tipoDeDocumento: 'factura',
        documento: 'FAC-2',
        conceptoNombre: 'Flete',
        pendiente: '50.00',
        ...datos,
      }) as LineaPorRecibir;
    const opciones = opcionesDeLineas([
      linea({ lineaId: 'b', documento: 'FAC-9' }),
      linea({ lineaId: 'a', documento: 'FAC-1' }),
      linea({ lineaId: 'n', tipoDeDocumento: 'nota_de_credito' }),
      linea({ lineaId: 'z', pendiente: '0.00' }),
    ]);
    expect(opciones.map((o) => o.valor)).toEqual([null, 'a', 'b']);
  });
});

describe('saldo inicial en el reparto', () => {
  it('avisa solo si se marca un renglón del saldo inicial', () => {
    const saldo = { ...recepcion('2026-01-01', 'vigente', [renglon('s', 'Urea')]), clase: 'saldo_inicial' as const };
    const entradas = entradasARepartir([saldo, recepcion('2026-11-01', 'vigente', [renglon('a', 'Maíz')])]);
    const [recibida, delSaldo] = entradas.map((entrada) => entrada.movimientoId);

    expect(eligeSaldoInicial(entradas, [recibida!])).toBe(false);
    expect(eligeSaldoInicial(entradas, [delSaldo!])).toBe(true);
  });
});
