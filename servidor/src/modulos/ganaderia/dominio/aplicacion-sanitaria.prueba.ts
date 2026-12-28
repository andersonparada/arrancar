import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { AplicacionSanitaria, type DatosDeAplicacion } from './aplicacion-sanitaria.js';
import { CambioSinEfecto } from './errores-de-animales.js';
import { AplicacionConDescarga, AplicacionInvalida, AplicacionSinDescarga } from './errores-de-sanidad.js';
import { MotivoMuyCorto } from './errores-de-traslados.js';

const empresaId = Identificador.nuevo<'Empresa'>();

const datos = (cambios: Partial<DatosDeAplicacion> = {}): DatosDeAplicacion => ({
  fecha: '2026-11-01',
  productoId: Identificador.nuevo().valor,
  motivo: null,
  dosis: null,
  unidadDeDosis: null,
  via: null,
  aplicadoPor: null,
  retiroDeLecheHasta: null,
  retiroDeCarneHasta: '2026-11-29',
  diasDeRetiroDeHuevos: null,
  retiroDeHuevosHasta: null,
  jornadaId: null,
  claveDeCaptura: null,
  ...cambios,
});

const nueva = (cambios: Partial<DatosDeAplicacion> = {}) =>
  AplicacionSanitaria.registrar(empresaId, 'animal-1', datos(cambios));

/** Una aplicación que ya descargó inventario (lo hace GAN-10). */
const conDescarga = () =>
  AplicacionSanitaria.reconstruir({ ...nueva().instantanea(), documentoDeInventarioId: 'documento-1' });

describe('AplicacionSanitaria', () => {
  it('nace vigente y sin descarga de inventario', () => {
    expect(nueva().instantanea()).toMatchObject({
      estado: 'vigente',
      documentoDeInventarioId: null,
      anuladoEn: null,
    });
  });

  it('la dosis y la unidad van juntas y la dosis es positiva', () => {
    expect(() => nueva({ dosis: '2.5' })).toThrow(AplicacionInvalida);
    expect(() => nueva({ unidadDeDosis: 'ml' })).toThrow(AplicacionInvalida);
    expect(() => nueva({ dosis: '0', unidadDeDosis: 'ml' })).toThrow(AplicacionInvalida);
    expect(() => nueva({ dosis: '1.2345', unidadDeDosis: 'ml' })).toThrow(AplicacionInvalida);
    expect(nueva({ dosis: '2.5', unidadDeDosis: 'cc' }).instantanea().dosis).toBe('2.5');
  });

  it('el motivo y quien aplicó tienen largo máximo', () => {
    expect(() => nueva({ motivo: 'x'.repeat(201) })).toThrow(AplicacionInvalida);
    expect(() => nueva({ aplicadoPor: 'x'.repeat(121) })).toThrow(AplicacionInvalida);
  });

  it('solo se anula la que descargó inventario, una vez y con motivo', () => {
    expect(() => nueva().anular({ por: 'u', en: new Date(), motivo: 'Se equivocó' })).toThrow(AplicacionSinDescarga);
    const aplicacion = conDescarga();
    expect(() => aplicacion.anular({ por: 'u', en: new Date(), motivo: 'no' })).toThrow(MotivoMuyCorto);

    aplicacion.anular({ por: 'u', en: new Date(), motivo: '  Se equivocó  ' });

    expect(aplicacion.instantanea()).toMatchObject({ estado: 'anulada', motivoDeAnulacion: 'Se equivocó' });
    expect(() => aplicacion.anular({ por: 'u', en: new Date(), motivo: 'Otra vez' })).toThrow(CambioSinEfecto);
  });

  it('la que descargó inventario no se elimina', () => {
    expect(() => nueva().exigirQueSePuedaEliminar()).not.toThrow();
    expect(() => conDescarga().exigirQueSePuedaEliminar()).toThrow(AplicacionConDescarga);
  });

  it('reconoce el reintento solo si dice lo mismo', () => {
    const pedido = { ...datos({ dosis: '5', unidadDeDosis: 'ml' }), animalId: 'animal-1' };
    const aplicacion = AplicacionSanitaria.registrar(empresaId, 'animal-1', pedido);

    expect(aplicacion.coincideCon(pedido)).toBe(true);
    expect(aplicacion.coincideCon({ ...pedido, dosis: '5.000' })).toBe(true);
    expect(aplicacion.coincideCon({ ...pedido, dosis: '6' })).toBe(false);
    expect(aplicacion.coincideCon({ ...pedido, animalId: 'otro' })).toBe(false);
    expect(aplicacion.coincideCon({ ...pedido, retiroDeCarneHasta: '2026-12-01' })).toBe(false);
  });
});
