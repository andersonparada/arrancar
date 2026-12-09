import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { CambioSinEfecto, FechaAnteriorALaVigente } from './errores-de-animales.js';
import { AnimalDadoDeBaja } from './errores-de-lotes.js';
import {
  AnimalesDeVariasFincas,
  MotivoMuyCorto,
  TrasladoInvalido,
  TrasladoSinAnimales,
} from './errores-de-traslados.js';
import {
  exigirFechaCompatibleConLosLotes,
  exigirQueCambienDePotrero,
  exigirQuePuedanMoverse,
  potreroComunDeOrigen,
  type AnimalParaMover,
} from './movimiento-de-animales.js';
import { Traslado, claseDeTraslado, type DatosDeTraslado } from './traslado.js';

const empresaId = Identificador.nuevo<'Empresa'>();

const datos = (cambios: Partial<DatosDeTraslado> = {}): DatosDeTraslado & { numero: number; anioDeNumero: number } => ({
  fecha: '2026-10-01',
  localidadDeOrigenId: 'a',
  localidadDeDestinoId: 'b',
  parcelaDeDestinoId: null,
  loteId: null,
  guiaDeMovilizacion: null,
  fechaDeLaGuia: null,
  transportista: null,
  placa: null,
  cabezas: 3,
  observaciones: null,
  numero: 1,
  anioDeNumero: 2026,
  ...cambios,
});

const animal = (cambios: Partial<AnimalParaMover> = {}): AnimalParaMover => ({
  id: 'x',
  arete: 'A-1',
  especie: 'bovino',
  categoria: 'vaca',
  estado: 'en_hato',
  localidadId: 'a',
  parcelaId: 'p1',
  loteId: null,
  desdeEnUbicacion: '2026-01-01',
  desdeEnLote: null,
  ...cambios,
});

describe('traslado', () => {
  it('es interno si origen y destino son la misma finca, y entre fincas si no', () => {
    expect(claseDeTraslado('a', 'a')).toBe('interno');
    expect(claseDeTraslado('a', 'b')).toBe('entre_fincas');
  });

  it('entre fincas puede llevar guía, transportista y placa', () => {
    const traslado = Traslado.registrar(
      empresaId,
      datos({ guiaDeMovilizacion: 'G-100', fechaDeLaGuia: '2026-10-01', transportista: 'Juan', placa: 'C-123ABC' }),
    );

    expect(traslado.instantanea()).toMatchObject({
      clase: 'entre_fincas',
      estado: 'vigente',
      guiaDeMovilizacion: 'G-100',
    });
  });

  it.each([
    ['dentro de la finca con guía', { localidadDeDestinoId: 'a', parcelaDeDestinoId: 'p', guiaDeMovilizacion: 'G' }],
    ['dentro de la finca sin potrero de destino', { localidadDeDestinoId: 'a' }],
    ['con fecha de la guía y sin guía', { fechaDeLaGuia: '2026-10-01' }],
    ['sin cabezas', { cabezas: 0 }],
    ['con una placa de más de 15 caracteres', { placa: 'X'.repeat(16) }],
  ])('rechaza un traslado %s', (_caso, cambios) => {
    expect(() => Traslado.registrar(empresaId, datos(cambios))).toThrow(TrasladoInvalido);
  });

  it('se anula una sola vez, con quién, cuándo y un motivo de 5 a 300 caracteres', () => {
    const traslado = Traslado.registrar(empresaId, datos());

    expect(() => traslado.anular({ por: 'u', en: new Date(), motivo: 'no' })).toThrow(MotivoMuyCorto);
    traslado.anular({ por: 'u', en: new Date(), motivo: ' Error al digitar ' });
    expect(traslado.instantanea()).toMatchObject({
      estado: 'anulado',
      anuladoPor: 'u',
      motivoDeAnulacion: 'Error al digitar',
    });
    expect(() => traslado.anular({ por: 'u', en: new Date(), motivo: 'Otra vez' })).toThrow(CambioSinEfecto);
  });
});

describe('quiénes se pueden mover', () => {
  it('salen de una sola finca, siguen en el hato y se mueven después de haber llegado', () => {
    expect(exigirQuePuedanMoverse([animal(), animal({ id: 'y' })], '2026-02-01')).toBe('a');
    expect(() => exigirQuePuedanMoverse([], '2026-02-01')).toThrow(TrasladoSinAnimales);
    expect(() => exigirQuePuedanMoverse([animal(), animal({ localidadId: 'b' })], '2026-02-01')).toThrow(
      AnimalesDeVariasFincas,
    );
    expect(() => exigirQuePuedanMoverse([animal({ estado: 'dado_de_baja' })], '2026-02-01')).toThrow(AnimalDadoDeBaja);
    expect(() => exigirQuePuedanMoverse([animal()], '2026-01-01')).toThrow(FechaAnteriorALaVigente);
  });

  it('al cambiar de finca la fecha es posterior a la entrada al lote y no anterior al inicio del lote que viaja', () => {
    const enLote = animal({ loteId: 'l', desdeEnLote: '2026-03-10' });

    expect(() =>
      exigirFechaCompatibleConLosLotes([enLote], { fecha: '2026-03-11', inicioDelLote: null }),
    ).not.toThrow();
    expect(() => exigirFechaCompatibleConLosLotes([enLote], { fecha: '2026-03-10', inicioDelLote: null })).toThrow(
      FechaAnteriorALaVigente,
    );
    expect(() =>
      exigirFechaCompatibleConLosLotes([animal()], { fecha: '2026-03-01', inicioDelLote: '2026-03-02' }),
    ).toThrow(FechaAnteriorALaVigente);
  });

  it('dentro de la finca todos cambian de potrero', () => {
    expect(() => exigirQueCambienDePotrero([animal()], 'p2')).not.toThrow();
    expect(() => exigirQueCambienDePotrero([animal(), animal({ parcelaId: 'p2' })], 'p2')).toThrow(CambioSinEfecto);
  });

  it('el potrero de origen es el común, o ninguno si salen de varios', () => {
    expect(potreroComunDeOrigen([animal(), animal({ id: 'y' })])).toBe('p1');
    expect(potreroComunDeOrigen([animal(), animal({ parcelaId: 'p2' })])).toBeNull();
    expect(potreroComunDeOrigen([animal({ parcelaId: null })])).toBeNull();
  });
});
