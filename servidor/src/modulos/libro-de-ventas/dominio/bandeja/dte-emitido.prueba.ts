import { describe, expect, it } from 'vitest';
import { DATOS_DE_PRUEBA, filaDePrueba } from '../../pruebas/datos-de-dte.soporte.js';
import { MotivoDeDescarteInvalido, type DatosDelDte } from './dte-emitido.js';
import { DteNoEstaPendiente } from './errores-de-bandeja.js';
import { TransicionDeDteInvalida, transicionValida } from './estado-de-dte.js';
import { claseFiscalDelDte } from '../../aplicacion/casos-uso/bandeja/proponedor-de-dte.js';
import { cambiosDefinidos, exigirBorradorValido, exigirRegistrable } from './reglas-del-borrador.js';
import {
  BorradorDeDteInvalido,
  DteAnuladoEnLaSat,
  FacturaSoloEnNotas,
  MontosEnColumnasDesconocidas,
} from './errores-de-bandeja.js';

const nueva = (cambios: Partial<DatosDelDte> = {}) => filaDePrueba(cambios);

describe('DteEmitido', () => {
  it('entra pendiente, con el borrador vacío', () => {
    expect(nueva().instantanea()).toMatchObject({
      estado: 'pendiente',
      clienteId: null,
      conceptoDeIngresoId: null,
      documentoId: null,
    });
  });

  it('una factura especial emitida por la empresa es una compra', () => {
    expect(nueva({ tipoDte: 'FESP' }).esUnaCompra).toBe(true);
    expect(nueva().esUnaCompra).toBe(false);
  });

  it('registrar guarda el documento y solo vuelve a pendiente', () => {
    const fila = nueva();
    fila.registrar('doc-1');

    expect(fila.instantanea()).toMatchObject({ estado: 'registrado', documentoId: 'doc-1' });
    expect(() => fila.descartar({ motivo: 'x', por: 'u', en: new Date() })).toThrow(TransicionDeDteInvalida);
    fila.devolverAPendiente();
    expect(fila.instantanea()).toMatchObject({ estado: 'pendiente', documentoId: null });
  });

  it('descartar pide un motivo de hasta 300 caracteres y lo deja con quién y cuándo', () => {
    const fila = nueva();
    expect(() => fila.descartar({ motivo: '  ', por: 'u', en: new Date() })).toThrow(MotivoDeDescarteInvalido);
    expect(() => fila.descartar({ motivo: 'x'.repeat(301), por: 'u', en: new Date() })).toThrow(
      MotivoDeDescarteInvalido,
    );

    fila.descartar({ motivo: ' No es mío ', por: 'usuario-1', en: new Date('2026-04-01T10:00:00Z') });

    expect(fila.instantanea()).toMatchObject({
      estado: 'descartado',
      motivoDeDescarte: 'No es mío',
      descartadoPor: 'usuario-1',
    });
  });

  it('un bloqueado se puede liberar, descartar o registrar; un descartado, restaurar o registrar', () => {
    expect(transicionValida('bloqueado', 'pendiente')).toBe(true);
    expect(transicionValida('bloqueado', 'descartado')).toBe(true);
    expect(transicionValida('bloqueado', 'registrado')).toBe(true);
    expect(transicionValida('descartado', 'pendiente')).toBe(true);
    expect(transicionValida('descartado', 'registrado')).toBe(true);
    expect(transicionValida('registrado', 'descartado')).toBe(false);
  });

  it('el borrador solo se completa mientras está pendiente', () => {
    const fila = nueva();
    fila.completar({ conceptoDeIngresoId: 'c1' });
    expect(fila.instantanea().conceptoDeIngresoId).toBe('c1');

    fila.bloquear('anterior_a_la_fecha_de_inicio');

    expect(() => fila.completar({ conceptoDeIngresoId: 'c2' })).toThrow(DteNoEstaPendiente);
    expect(fila.instantanea().motivoDeBloqueo).toBe('anterior_a_la_fecha_de_inicio');
  });

  it('una nueva carga cambia los datos de la SAT y el último lote, y no toca estado ni borrador', () => {
    const fila = nueva();
    fila.completar({ clienteId: 'cl' });

    fila.actualizarDatosDeLaSat({ ...DATOS_DE_PRUEBA, estadoSat: 'anulado', anuladoEnLaSatEl: '2026-03-12' }, 'lote-2');

    expect(fila.instantanea()).toMatchObject({
      estadoSat: 'anulado',
      loteId: 'lote-2',
      estado: 'pendiente',
      clienteId: 'cl',
    });
    expect(fila.instantanea().primerLoteId).not.toBe('lote-2');
  });
});

describe('reglas del borrador', () => {
  it('quita lo que no viene y deja lo que se pone en null', () => {
    expect(cambiosDefinidos({ clienteId: undefined, conceptoDeIngresoId: null })).toEqual({
      conceptoDeIngresoId: null,
    });
  });

  it('solo una nota lleva factura afectada', () => {
    expect(() => exigirBorradorValido({ tipoDte: 'FACT', iva: '12.00' }, { documentoAfectadoId: 'f1' })).toThrow(
      FacturaSoloEnNotas,
    );
    expect(() => exigirBorradorValido({ tipoDte: 'NCRE', iva: '12.00' }, { documentoAfectadoId: 'f1' })).not.toThrow();
  });

  it('una línea gravada necesita IVA en el DTE', () => {
    expect(() => exigirBorradorValido({ tipoDte: 'FACT', iva: '0.00' }, { claseFiscal: 'gravada' })).toThrow(
      BorradorDeDteInvalido,
    );
    expect(() => exigirBorradorValido({ tipoDte: 'FACT', iva: '0.00' }, { claseFiscal: 'exenta' })).not.toThrow();
  });

  it('en las familias sin IVA (pequeño contribuyente, primario) gravada con IVA 0 es válida; en una nota, no se presume', () => {
    for (const tipoDte of ['FPEQ', 'FCAP', 'FARP', 'FPEC'] as const) {
      expect(() => exigirBorradorValido({ tipoDte, iva: '0.00' }, { claseFiscal: 'gravada' })).not.toThrow();
      expect(claseFiscalDelDte({ tipoDte, iva: '0.00' })).toBe('gravada');
    }
    expect(claseFiscalDelDte({ tipoDte: 'FACT', iva: '0.00' })).toBe('exenta');
    expect(claseFiscalDelDte({ tipoDte: 'NCRE', iva: '0.00' })).toBe('exenta');
    expect(() => exigirBorradorValido({ tipoDte: 'NCRE', iva: '0.00' }, { claseFiscal: 'gravada' })).toThrow(
      BorradorDeDteInvalido,
    );
  });

  it('una nota hereda la familia de la factura: sobre una de pequeño contribuyente es gravada con IVA 0', () => {
    expect(claseFiscalDelDte({ tipoDte: 'NCRE', iva: '0.00' }, 'factura_pequeno_contribuyente')).toBe('gravada');
    expect(claseFiscalDelDte({ tipoDte: 'NCRE', iva: '0.00' }, 'factura')).toBe('exenta');
    expect(() =>
      exigirBorradorValido(
        { tipoDte: 'NCRE', iva: '0.00' },
        { claseFiscal: 'gravada' },
        'factura_pequeno_contribuyente',
      ),
    ).not.toThrow();
    expect(() => exigirBorradorValido({ tipoDte: 'NCRE', iva: '0.00' }, { claseFiscal: 'gravada' }, 'factura')).toThrow(
      BorradorDeDteInvalido,
    );
  });

  it('solo se registra lo pendiente, vigente en la SAT y sin montos en columnas desconocidas', () => {
    const anulada = nueva({ estadoSat: 'anulado', anuladoEnLaSatEl: '2026-03-11' });
    expect(() => exigirRegistrable(anulada, [])).toThrow(DteAnuladoEnLaSat);

    const conMonto = nueva({ filaOriginal: { 'Columna nueva': '15.00' } });
    expect(() => exigirRegistrable(conMonto, ['Columna nueva'])).toThrow(MontosEnColumnasDesconocidas);

    const sinMonto = nueva({ filaOriginal: { 'Código de establecimiento': '15', Exportación: '1' } });
    expect(() => exigirRegistrable(sinMonto, ['Exportación'])).not.toThrow();

    const registrada = nueva();
    registrada.registrar('d');
    expect(() => exigirRegistrable(registrada, [])).toThrow(DteNoEstaPendiente);
  });
});
