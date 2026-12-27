import { describe, expect, it } from 'vitest';
import { lineaDePrueba as linea } from './linea-de-prueba.soporte';
import { coberturasDeLaNota, notaSeAplica, notasDeLaLinea, textoDelBotonDeDescarte } from './notas-de-la-linea';

const nota = (cambios: Parameters<typeof linea>[0] = {}) =>
  linea({
    tipoDeDocumento: 'nota_de_credito',
    facturaConEntradas: false,
    facturaConRepartos: false,
    facturaPorRecibir: false,
    ...cambios,
  });

describe('las líneas de la bandeja', () => {
  it('una factura solo se explica si es anterior al inicio', () => {
    expect(notasDeLaLinea(linea())).toEqual([]);
    expect(notasDeLaLinea(linea({ anteriorALaFechaDeInicio: true }))[0]).toContain('descarte el resto');
  });

  it('una nota con mercadería recibida se devuelve o rebaja; sin ella, solo se descarta', () => {
    expect(notaSeAplica(nota({ facturaConEntradas: true }))).toBe(true);
    expect(notaSeAplica(nota())).toBe(false);
    expect(notaSeAplica(linea())).toBe(false);
    expect(notasDeLaLinea(nota({ facturaConEntradas: true }))).toEqual([]);
    expect(notasDeLaLinea(nota({ facturaConEntradas: true, anteriorALaFechaDeInicio: true }))[0]).toContain(
      'Aplicar la nota',
    );
  });

  it('sin entradas, el texto cambia entre una compra anterior y una posterior', () => {
    expect(notasDeLaLinea(nota({ anteriorALaFechaDeInicio: true }))[0]).toContain('descarte primero la factura');
    expect(notasDeLaLinea(nota())[0]).toMatch(/solo descartar\.$/);
  });

  it('la de un flete repartido se aplica; con mercadería por recibir avisa que se reciba primero', () => {
    expect(notaSeAplica(nota({ facturaConRepartos: true }))).toBe(true);
    expect(notasDeLaLinea(nota({ facturaConRepartos: true }))).toEqual([]);
    const porRecibir = notasDeLaLinea(nota({ facturaConRepartos: true, facturaPorRecibir: true }));
    expect(porRecibir).toEqual([expect.stringContaining('recíbala primero')]);
  });

  it('la de una factura que está en el saldo inicial se aplica y lo explica', () => {
    expect(notaSeAplica(nota({ facturaEnSaldos: true }))).toBe(true);
    expect(notasDeLaLinea(nota({ facturaEnSaldos: true }))[0]).toContain('saldo inicial');
  });

  it('el botón dice «No es mercadería» solo en una nota sin marca', () => {
    expect(textoDelBotonDeDescarte(nota({ esInventario: false }))).toBe('No es mercadería: descartar');
    expect(textoDelBotonDeDescarte(nota())).toBe('Descartar');
    expect(textoDelBotonDeDescarte(linea())).toBe('Descartar');
  });
});

describe('«Aplicar la nota»', () => {
  const compensables = [
    { lineaId: 'f1', documento: 'A-1', numeroDeLinea: 1, descripcion: null, pendiente: '50', propuesta: '50' },
  ];

  it('se ofrece si la factura tiene entradas o algo por recibir', () => {
    expect(notaSeAplica(nota({ facturaConEntradas: false, facturaPorRecibir: true }))).toBe(true);
    expect(notaSeAplica(nota({ facturaConEntradas: false, facturaPorRecibir: false }))).toBe(false);
  });

  it('lista primero «Nunca llegó» y solo lo que se puede', () => {
    const opciones = {
      ...{ lineaId: 'n1', conEntradas: true, facturaEnSaldos: false, fletes: [] },
      ...{ compensables, resto: null },
    };

    expect(coberturasDeLaNota(opciones, () => true)).toEqual([
      ...['nunca_llego', 'devolvi', 'bajo_precio', 'no_es_mercaderia'],
    ]);
    expect(coberturasDeLaNota({ ...opciones, conEntradas: false, compensables: [] }, () => true)).toEqual([
      'no_es_mercaderia',
    ]);
    expect(coberturasDeLaNota(opciones, (permiso) => permiso.endsWith('.crear'))).toEqual(['devolvi', 'bajo_precio']);
    const flete = {
      ...{ lineaId: 'fl', documento: 'F-1', numeroDeLinea: 1, descripcion: null },
      ...{ repartido: '200.00', rebajado: '0.00', neto: '200.00', propuesta: '100.00' },
    };
    const deFlete = { ...opciones, conEntradas: false, compensables: [], fletes: [flete] };
    expect(coberturasDeLaNota(deFlete, () => true)).toEqual(['bajo_flete', 'no_es_mercaderia']);
    expect(coberturasDeLaNota({ ...deFlete, fletes: [], facturaEnSaldos: true }, () => true)).toContain('devolvi');
  });

  it('con algo ya aplicado solo se descarta el resto', () => {
    expect(textoDelBotonDeDescarte(linea({ recibido: '10.00' }))).toBe('Descartar el resto');
    expect(textoDelBotonDeDescarte(linea({ descartado: '10.00' }))).toBe('Descartar el resto');
  });
});
