import { describe, expect, it } from 'vitest';
import { formatoDeEjemplo } from './ejemplos-de-formato';
import { anuncioDeAncho, conAvisoDeBorde, textoDeFueraDelPapel, textoDeUsarElDeAbajo } from './textos-del-editor';

describe('textos del editor', () => {
  it('dice por qué lados se sale del papel', () => {
    expect(textoDeFueraDelPapel(['derecha'])).toBe('Se sale del papel por la derecha.');
    expect(textoDeFueraDelPapel(['derecha', 'abajo'])).toBe('Se sale del papel por la derecha y abajo.');
  });

  it('anuncia el ancho para el lector de pantalla', () => {
    expect(anuncioDeAncho('Beneficiario', formatoDeEjemplo(), 'beneficiario')).toBe('Beneficiario: 105 mm de ancho');
    expect(anuncioDeAncho('Fecha del talón', formatoDeEjemplo(), 'talonFecha')).toBe('Fecha del talón: no se imprime');
  });

  it('avisa que ya no se pudo mover más cuando el campo está en el límite', () => {
    expect(conAvisoDeBorde('Beneficiario: 0 mm', true)).toBe('Beneficiario: 0 mm');
    expect(conAvisoDeBorde('Beneficiario: 0 mm', false)).toBe('Beneficiario: 0 mm, en el límite del papel');
  });

  it('«Usar el de la base» dice a qué valor vuelve', () => {
    expect(textoDeUsarElDeAbajo('cuenta', 25, 'mm')).toBe('Usar el de la base (25 mm)');
    expect(textoDeUsarElDeAbajo('chequera', undefined, 'pt')).toBe('Usar el de la cuenta');
  });
});
