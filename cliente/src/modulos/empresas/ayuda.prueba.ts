import { describe, expect, it } from 'vitest';
import { AYUDA_EMPRESAS, VACIOS_EMPRESAS } from './ayuda';

describe('ayuda de Inmuebles', () => {
  const textos = [
    AYUDA_EMPRESAS.inmuebles.para,
    AYUDA_EMPRESAS.inmuebles.pasos[1],
    AYUDA_EMPRESAS.formularioDeInmueble.para,
  ];

  it('nombra los dos casos y no usa «documento de propiedad»', () => {
    for (const texto of textos) {
      expect(texto).toContain('Registro de la Propiedad');
      expect(texto).toContain('derechos posesorios');
      expect(texto).not.toContain('documento de propiedad');
    }
  });

  it('el estado vacío de Inmuebles nombra los dos casos', () => {
    const texto = VACIOS_EMPRESAS.inmuebles.descripcion;
    expect(texto).toContain('Registro de la Propiedad');
    expect(texto).toContain('derechos posesorios');
    expect(texto).not.toContain('documento de propiedad');
  });

  it('el paso del formulario sigue la situación registral y deja la superficie opcional', () => {
    const paso = AYUDA_EMPRESAS.formularioDeInmueble.pasos[1];
    for (const palabra of ['situación registral', 'número de finca', 'folio', 'libro', 'departamento del libro']) {
      expect(paso).toContain(palabra);
    }
    expect(paso).toContain('documento de derechos posesorios');
    expect(paso).toContain('titularidad (propia, copropiedad o de un tercero)');
    expect(paso).toContain('La superficie es opcional');
    expect(paso).not.toContain('Complete lo que conozca');
  });
});
