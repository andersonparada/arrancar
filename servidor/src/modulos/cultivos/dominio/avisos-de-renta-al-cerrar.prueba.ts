import { describe, expect, it } from 'vitest';
import { avisosDeLaRenta, type ComoSeCierra, type HechosDeLaRenta } from './avisos-de-renta-al-cerrar.js';

const hechos = (cambios: Partial<HechosDeLaRenta> = {}): HechosDeLaRenta => ({
  arrendante: 'Julio Pérez',
  numeroDeContrato: 12,
  situacion: 'pactado',
  estado: 'mismo',
  articuloPactado: 'maíz',
  textoDelContrato: 'maíz',
  usado: 'maíz',
  usadoSinCosecha: false,
  unidad: 'quintales',
  porcentaje: '25.00',
  cosechado: '50.0000',
  tope: '12.5000',
  faltaEnDiezmilesimas: 125_000n,
  otros: [],
  ...cambios,
});

const mensajes = (cambios: Partial<HechosDeLaRenta>, cierre: Partial<ComoSeCierra> = {}) =>
  avisosDeLaRenta(hechos(cambios), { topeDuro: false, confirmado: false, bajadaACero: false, ...cierre }).map(
    (aviso) => aviso.mensaje,
  );

const otro = {
  situacion: 'otro_del_pactado',
  estado: 'por_confirmar',
  usado: 'Tabaco primera',
  unidad: 'libras',
  porcentaje: '20',
  tope: '80',
} as const;

describe('los avisos de la renta al cerrar', () => {
  it('lo que falta se dice con contrato, producto y unidad', () => {
    expect(mensajes({}, { topeDuro: true })).toEqual([
      'Julio Pérez, contrato 12: faltan 12.5 quintales de maíz (25 % de 50). Revise si falta anotar esta renta.',
    ]);
  });

  it('otro producto pide confirmar, o se dice que la empresa no lo permite, y nombra los demás', () => {
    expect(mensajes({ ...otro, otros: ['Tabaco segunda'] })).toEqual([
      'Julio Pérez, contrato 12: paga maíz y este ciclo no lo cosechó. El 20 % de Tabaco primera son 80 libras: confirme que eso es lo que se entrega o baje la renta a cero con su motivo. Este ciclo también cosechó Tabaco segunda, que no entra en esta renta.',
    ]);
    expect(mensajes({ ...otro, estado: 'bloqueado' })).toEqual([
      'Julio Pérez, contrato 12: paga maíz, este ciclo no lo cosechó y la empresa no permite otro producto. Corrija el artículo en Parcelas o baje la renta a cero con su motivo.',
    ]);
    expect(mensajes(otro, { topeDuro: true })[0]).toContain('son 80 libras: revise si falta anotar esta renta.');
    expect(mensajes(otro, { bajadaACero: true })).toEqual([]);
    expect(mensajes(otro, { confirmado: true })[0]).toContain('La renta se calculó sobre Tabaco primera.');
  });

  it('sin artículo se dice qué producto se usó solo cuando no es claro', () => {
    const sinArticulo = { situacion: 'sin_articulo', articuloPactado: null } as const;

    expect(mensajes(sinArticulo)).toEqual([]);
    expect(mensajes({ ...sinArticulo, usado: 'Silo' })).toEqual([
      'Julio Pérez, contrato 12: no tiene artículo (dice «maíz»). La renta se calculó sobre Silo.',
    ]);
  });

  it('con varios que escoger queda en cero y los nombra', () => {
    expect(mensajes({ situacion: 'varios', otros: ['frijol', 'ayote'] })).toEqual([
      'Julio Pérez, contrato 12: paga maíz y este ciclo cosechó frijol y ayote. La renta quedó en cero: si debe pagarse, anótela antes de cerrar.',
    ]);
  });

  it('lo devengado de un producto que no se cosechó dice cómo corregirlo', () => {
    expect(mensajes({ situacion: 'devengado', usadoSinCosecha: true, otros: ['silo'] })).toEqual([
      'Julio Pérez, contrato 12: ya tiene renta anotada de maíz y este ciclo cosechó silo. Si se paga de silo, quite esa renta y anótela de silo antes de cerrar.',
    ]);
  });
});
