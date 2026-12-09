import { describe, expect, it } from 'vitest';
import { cambiosEntreFormatos } from './cambios-entre-formatos';
import { formatoDeEjemplo } from './ejemplos-de-formato';

describe('cambiosEntreFormatos', () => {
  it('formatos iguales: nada cambia', () => {
    expect(cambiosEntreFormatos(formatoDeEjemplo(), formatoDeEjemplo())).toEqual([]);
  });

  it('dice qué campo y qué medida cambió, con el valor de antes y el de ahora', () => {
    const despues = formatoDeEjemplo();
    despues.beneficiario.xMm = 26.5;
    despues.montoEnNumeros.anchoMm = 30;
    expect(cambiosEntreFormatos(formatoDeEjemplo(), despues).map((c) => c.texto)).toEqual([
      'Beneficiario: pasa de 25 a 26.5 mm desde la izquierda',
      'Monto en números: pasa de 35 a 30 mm de ancho',
    ]);
  });

  it('la letra que pasa a ser la del formato se dice así', () => {
    const antes = formatoDeEjemplo();
    antes.beneficiario.tamanoPt = 12;
    const cambios = cambiosEntreFormatos(antes, formatoDeEjemplo());
    expect(cambios[0]?.texto).toBe('Beneficiario: la letra pasa de 12 pt a la del formato');
  });

  it('cuenta el papel y los campos que aparecen o desaparecen', () => {
    const despues = formatoDeEjemplo();
    despues.papel = { anchoMm: 180, altoMm: 76 };
    despues.talonFecha = { xMm: 10, yMm: 60, anchoMm: 40, visible: true };
    despues.montoEnLetras.segundaLinea = null;
    const textos = cambiosEntreFormatos(formatoDeEjemplo(), despues).map((c) => c.texto);
    expect(textos).toContain('Papel: pasa de 175 × 76 mm a 180 × 76 mm');
    expect(textos).toContain('Fecha del talón: ahora se usa');
    expect(textos).toContain('Monto en letras (segundo renglón): ya no se usa');
  });
});
