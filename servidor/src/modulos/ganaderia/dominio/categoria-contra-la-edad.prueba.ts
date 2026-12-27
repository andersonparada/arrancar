import { describe, expect, it } from 'vitest';
import { revisarCategoriaContraLaEdad, type AnimalParaRevisarCategoria } from './categoria-contra-la-edad.js';
import { sumarMeses } from './edad.js';

const UMBRALES = { diasDeDestete: 240, mesesHembraDeReemplazo: 18, mesesMachoReproductor: 24, mesesDeAdulto: null };
const CORTE = '2026-06-30';

const animal = (cambios: Partial<AnimalParaRevisarCategoria>): AnimalParaRevisarCategoria => ({
  ...{ especie: 'bovino', sexo: 'hembra', castrado: false, proposito: 'cria', partos: 0 },
  ...{
    fechaDeNacimiento: '2024-06-01',
    categoria: 'novilla',
    arete: 'A-1',
    localidadId: 'f1',
    nacimientoEstimado: false,
  },
  ...cambios,
});

const revisar = (cambios: Partial<AnimalParaRevisarCategoria>, toleranciaEnMeses = 3) =>
  revisarCategoriaContraLaEdad(animal(cambios), CORTE, { umbrales: UMBRALES, toleranciaEnMeses });

const macho = { sexo: 'macho' as const, fechaDeNacimiento: '2023-06-01' };

describe('la categoría contra la edad al corte', () => {
  it('la que corresponde a la edad no avisa', () => {
    expect(revisar({})).toBeNull();
  });

  it('una hembra de dos años que sigue como ternera es un adulto registrado como cría', () => {
    expect(revisar({ categoria: 'ternera' })).toBe('adulto_registrado_como_cria');
  });

  it('una ternera de pocos meses marcada como vaca es una cría registrada como adulta', () => {
    expect(revisar({ categoria: 'vaca', fechaDeNacimiento: '2026-03-01' })).toBe('cria_registrada_como_adulta');
  });

  it('una vaca de edad de parir, aunque no tenga partos registrados, no avisa', () => {
    expect(revisar({ categoria: 'vaca' })).toBeNull();
  });

  it('con un parto se espera una vaca: una ternera con un parto avisa y una novilla no', () => {
    expect(revisar({ categoria: 'ternera', partos: 1, fechaDeNacimiento: '2024-12-01' })).toBe(
      'adulto_registrado_como_cria',
    );
    expect(revisar({ categoria: 'novilla', partos: 1 })).toBeNull();
  });

  it('toro y torete valen lo mismo en un macho entero, en las dos direcciones', () => {
    expect(revisar({ ...macho, categoria: 'torete', proposito: 'reproductor' })).toBeNull();
    expect(revisar({ ...macho, categoria: 'toro', proposito: 'engorde' })).toBeNull();
    expect(revisar({ ...macho, categoria: 'ternero' })).toBe('adulto_registrado_como_cria');
  });

  it('el destete variable no avisa dentro de la tolerancia y sí fuera de ella', () => {
    const nacido = { categoria: 'ternera', fechaDeNacimiento: sumarMeses(CORTE, -9) };

    expect(revisar(nacido)).toBeNull();
    expect(revisar(nacido, 0)).toBe('adulto_registrado_como_cria');
  });

  it('con la edad estimada la tolerancia es el doble', () => {
    const nacido = { categoria: 'destete_hembra', fechaDeNacimiento: sumarMeses(CORTE, -22) };

    expect(revisar(nacido, 3)).toBe('adulto_registrado_como_cria');
    expect(revisar({ ...nacido, nacimientoEstimado: true }, 3)).toBeNull();
  });

  it('un novillo sin la marca de castrado tiene su aviso aparte; castrado y como torete no avisan', () => {
    expect(revisar({ ...macho, categoria: 'novillo', castrado: false })).toBe('novillo_sin_marcar_castrado');
    expect(revisar({ ...macho, categoria: 'novillo', castrado: true })).toBeNull();
    expect(revisar({ ...macho, categoria: 'torete', castrado: true })).toBeNull();
  });

  it('una categoría del otro sexo avisa', () => {
    expect(revisar({ ...macho, categoria: 'vaca' })).toBe('categoria_de_otro_sexo');
  });

  it('sin fecha de nacimiento o con una especie sin reglas no se juzga', () => {
    expect(revisar({ fechaDeNacimiento: null, categoria: 'ternera' })).toBeNull();
    expect(revisar({ especie: 'porcino', categoria: 'lechon' })).toBeNull();
  });
});
