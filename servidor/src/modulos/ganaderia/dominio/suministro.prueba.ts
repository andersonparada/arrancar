import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { CambioSinEfecto } from './errores-de-animales.js';
import { SuministroInvalido } from './errores-de-suministros.js';
import { MotivoMuyCorto } from './errores-de-traslados.js';
import { Suministro, type DatosDeSuministro } from './suministro.js';

const empresaId = Identificador.nuevo<'Empresa'>();

const datos = (cambios: Partial<DatosDeSuministro> = {}) => ({
  id: Identificador.nuevo<'Suministro'>(),
  documentoDeInventarioId: crypto.randomUUID(),
  fecha: '2026-11-20',
  articuloId: crypto.randomUUID(),
  bodegaId: crypto.randomUUID(),
  cantidad: '12.5',
  kilos: '575',
  observaciones: null,
  ...cambios,
});

const registrar = (cambios: Partial<DatosDeSuministro> = {}) =>
  Suministro.registrar(empresaId, crypto.randomUUID(), datos(cambios));

describe('registrar un suministro', () => {
  it('queda vigente con la salida de bodega que lo descargó', () => {
    const propios = datos({ observaciones: '  Concentrado  ' });
    const suministro = Suministro.registrar(empresaId, 'lote', propios);

    expect(suministro.instantanea()).toMatchObject({
      estado: 'vigente',
      loteId: 'lote',
      documentoDeInventarioId: propios.documentoDeInventarioId,
      observaciones: 'Concentrado',
    });
  });

  it.each([['0'], ['-3'], ['1.2345'], ['abc'], ['100000000000']])('rechaza la cantidad %s', (cantidad) => {
    expect(() => registrar({ cantidad })).toThrow(SuministroInvalido);
  });

  it.each([['0'], ['3.456']])('rechaza los kilos %s, pero no anotarlos', (kilos) => {
    expect(() => registrar({ kilos })).toThrow(SuministroInvalido);
    expect(registrar({ kilos: null }).instantanea().kilos).toBeNull();
  });

  it('rechaza observaciones de más de 300 caracteres', () => {
    expect(() => registrar({ observaciones: 'x'.repeat(301) })).toThrow(SuministroInvalido);
  });
});

describe('anular un suministro', () => {
  const anulacion = (motivo: string) => ({ por: 'usuario', en: new Date('2026-12-01T10:00:00Z'), motivo });

  it('lo deja anulado con quién, cuándo y por qué', () => {
    const suministro = registrar();

    suministro.anular(anulacion('  Se dio a otro lote  '));

    expect(suministro.instantanea()).toMatchObject({
      estado: 'anulado',
      anuladoPor: 'usuario',
      motivoDeAnulacion: 'Se dio a otro lote',
    });
  });

  it('no se anula dos veces ni con un motivo que no sirve', () => {
    const suministro = registrar();

    expect(() => suministro.anular(anulacion('no'))).toThrow(MotivoMuyCorto);
    suministro.anular(anulacion('Error de captura'));
    expect(() => suministro.anular(anulacion('Error de captura'))).toThrow(CambioSinEfecto);
  });
});
