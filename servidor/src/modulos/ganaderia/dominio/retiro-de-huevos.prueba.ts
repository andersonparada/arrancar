import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { AplicacionSanitaria, type DatosDeAplicacion } from './aplicacion-sanitaria.js';
import { AplicacionConRetiroDeHuevos, AplicacionSinDescarga, RetiroSinConfirmar } from './errores-de-sanidad.js';
import { exigeRetiroDeHuevos, exigirRetiroDeHuevos } from './retiro-de-huevos.js';
import { retirosDeLaAplicacion } from './retiro.js';

describe('a qué lotes se les pregunta el retiro de huevos', () => {
  it('a las aves que ponen o van a poner, aunque además haya habido gallos', () => {
    expect(exigeRetiroDeHuevos('ave', ['pollita'])).toBe(true);
    expect(exigeRetiroDeHuevos('ave', ['gallo', 'gallina'])).toBe(true);
    expect(exigeRetiroDeHuevos('ave', ['pollo_de_engorde', 'gallo'])).toBe(false);
    expect(exigeRetiroDeHuevos('porcino', ['cerda'])).toBe(false);
  });

  it('sin los días no deja aplicar; con 0 sí, porque es lo que dice la etiqueta', () => {
    const lote = { especie: 'ave' as const, categorias: ['gallina'] };
    expect(() => exigirRetiroDeHuevos(lote, null)).toThrow(RetiroSinConfirmar);
    expect(() => exigirRetiroDeHuevos(lote, 0)).not.toThrow();
  });
});

const aplicacionCon = (dias: number | null) => {
  const datos: DatosDeAplicacion = {
    fecha: '2026-06-04',
    productoId: 'p',
    motivo: null,
    dosis: null,
    unidadDeDosis: null,
    via: null,
    aplicadoPor: null,
    ...retirosDeLaAplicacion('2026-06-04', { leche: 0, carne: 0, huevos: dias }),
    diasDeRetiroDeHuevos: dias,
    jornadaId: null,
    claveDeCaptura: null,
  };
  return AplicacionSanitaria.registrar(Identificador.nuevo(), { loteId: 'l', cabezas: 5 }, datos);
};

const anulacion = { por: 'u', en: new Date(), motivo: 'Se anotó mal' };

describe('la aplicación con retiro de huevos', () => {
  it('cuenta los días hasta fecha más días; con 0 o sin preguntar no queda fecha', () => {
    expect(aplicacionCon(2).instantanea().retiroDeHuevosHasta).toBe('2026-06-06');
    expect(aplicacionCon(0).instantanea().retiroDeHuevosHasta).toBeNull();
    expect(aplicacionCon(null).instantanea().retiroDeHuevosHasta).toBeNull();
  });

  it('se anula y no se elimina, aunque no haya descargado inventario', () => {
    const aplicacion = aplicacionCon(2);
    expect(() => aplicacion.exigirQueSePuedaEliminar()).toThrow(AplicacionConRetiroDeHuevos);

    aplicacion.anular(anulacion);

    expect(aplicacion.instantanea().estado).toBe('anulada');
  });

  it('con 0 días se elimina como las demás', () => {
    expect(() => aplicacionCon(0).exigirQueSePuedaEliminar()).not.toThrow();
    expect(() => aplicacionCon(0).anular(anulacion)).toThrow(AplicacionSinDescarga);
  });

  it('en un reintento, 0 días no es lo mismo que no haber dicho nada', () => {
    const { diasDeRetiroDeHuevos, ...resto } = aplicacionCon(0).instantanea();
    expect(diasDeRetiroDeHuevos).toBe(0);
    expect(aplicacionCon(0).coincideCon({ ...resto, diasDeRetiroDeHuevos: null })).toBe(false);
  });
});
