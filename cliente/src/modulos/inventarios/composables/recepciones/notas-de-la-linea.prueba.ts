import { describe, expect, it } from 'vitest';
import { lineaDePrueba as linea } from './linea-de-prueba.soporte';
import { notaSeAplica, notasDeLaLinea, textoDelBotonDeDescarte } from './notas-de-la-linea';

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
    expect(notasDeLaLinea(linea({ anteriorALaFechaDeInicio: true }))[0]).toContain('quítela de allá');
  });

  it('una nota con mercadería recibida se devuelve o rebaja; sin ella, solo se descarta', () => {
    expect(notaSeAplica(nota({ facturaConEntradas: true }))).toBe(true);
    expect(notaSeAplica(nota())).toBe(false);
    expect(notaSeAplica(linea())).toBe(false);
    expect(notasDeLaLinea(nota({ facturaConEntradas: true }))).toEqual([]);
    expect(notasDeLaLinea(nota({ facturaConEntradas: true, anteriorALaFechaDeInicio: true }))[0]).toContain(
      'rebaje el costo',
    );
  });

  it('sin entradas, el texto cambia entre una compra anterior y una posterior', () => {
    expect(notasDeLaLinea(nota({ anteriorALaFechaDeInicio: true }))[0]).toContain('la misma causa');
    expect(notasDeLaLinea(nota())[0]).toContain('salida por consumo');
  });

  it('la de un flete repartido, con «recíbala primero» si falta mercadería', () => {
    expect(notasDeLaLinea(nota({ facturaConRepartos: true }))).toHaveLength(1);
    const porRecibir = notasDeLaLinea(nota({ facturaConRepartos: true, facturaPorRecibir: true }));
    expect(porRecibir[0]).toContain('flete');
    expect(porRecibir[1]).toContain('recíbala primero');
  });

  it('el botón dice «No es mercadería» solo en una nota sin marca', () => {
    expect(textoDelBotonDeDescarte(nota({ esInventario: false }))).toBe('No es mercadería: descartar');
    expect(textoDelBotonDeDescarte(nota())).toBe('Descartar');
    expect(textoDelBotonDeDescarte(linea())).toBe('Descartar');
  });
});
