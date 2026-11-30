import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { InventarioInvalido, InventarioNoEnCurso } from './errores-de-inventario.js';
import { Inventario } from './inventario.js';

const entrada = { empresaId: Identificador.desde<'Empresa'>(crypto.randomUUID()), numero: 1, anioDeNumero: 2027 };
const datos = {
  localidadId: null,
  fechaDeInicio: '2027-06-10',
  participantes: ' Marta López y Pedro Gómez ',
  observaciones: null,
};
const autor = { usuarioId: crypto.randomUUID(), ahora: new Date('2027-06-11T10:00:00Z') };

describe('Inventario', () => {
  it('nace en curso con los participantes limpios', () => {
    const inventario = Inventario.abrir(entrada, datos, '2027-06-15');

    expect(inventario.instantanea()).toMatchObject({
      estado: 'en_curso',
      participantes: 'Marta López y Pedro Gómez',
      numero: 1,
      cerradoEn: null,
    });
  });

  it('rechaza una fecha futura, participantes vacíos y observaciones largas', () => {
    expect(() => Inventario.abrir(entrada, { ...datos, fechaDeInicio: '2027-07-01' }, '2027-06-15')).toThrow(
      InventarioInvalido,
    );
    expect(() => Inventario.abrir(entrada, { ...datos, participantes: '  ' }, '2027-06-15')).toThrow(
      InventarioInvalido,
    );
    expect(() => Inventario.abrir(entrada, { ...datos, observaciones: 'x'.repeat(501) }, '2027-06-15')).toThrow(
      InventarioInvalido,
    );
  });

  it('se cierra una sola vez y deja quién y cuándo', () => {
    const inventario = Inventario.abrir(entrada, datos, '2027-06-15');

    inventario.cerrar(autor);

    expect(inventario.instantanea()).toMatchObject({ estado: 'cerrado', cerradoPor: autor.usuarioId });
    expect(() => inventario.cerrar(autor)).toThrow(InventarioNoEnCurso);
    expect(() => inventario.exigirEnCurso()).toThrow(InventarioNoEnCurso);
  });

  it('se anula con motivo mientras está en curso, y uno cerrado ya no', () => {
    const inventario = Inventario.abrir(entrada, datos, '2027-06-15');
    expect(() => inventario.anular({ ...autor, motivo: ' ' })).toThrow(InventarioInvalido);

    inventario.anular({ ...autor, motivo: 'Se abrió por error' });

    expect(inventario.instantanea()).toMatchObject({ estado: 'anulado', motivoDeAnulacion: 'Se abrió por error' });
    const cerrado = Inventario.abrir(entrada, datos, '2027-06-15');
    cerrado.cerrar(autor);
    expect(() => cerrado.anular({ ...autor, motivo: 'Tarde' })).toThrow(InventarioNoEnCurso);
  });
});
