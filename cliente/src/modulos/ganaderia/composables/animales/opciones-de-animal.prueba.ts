import { describe, expect, it } from 'vitest';
import { conOpcionTodas, opcionesDePotreros, opcionesDeRazas } from './opciones-de-animal';

const potreros = [
  { id: 'p-2', nombre: 'Zacatal', localidadId: 'f-1', dePastoreo: true },
  { id: 'p-1', nombre: 'Aguada', localidadId: 'f-1', dePastoreo: true },
  { id: 'p-3', nombre: 'De otra finca', localidadId: 'f-2', dePastoreo: true },
];

describe('opciones del formulario del animal', () => {
  it('ofrece solo los potreros de la finca elegida, por nombre', () => {
    expect(opcionesDePotreros(potreros, 'f-1').map((o) => o.texto)).toEqual(['Sin potrero', 'Aguada', 'Zacatal']);
    expect(opcionesDePotreros(potreros, null).map((o) => o.texto)).toEqual(['Sin potrero']);
  });

  it('pone primero las de pastoreo sin quitar las demás', () => {
    const conTabacal = [...potreros, { id: 'p-4', nombre: 'Abajo (tabaco)', localidadId: 'f-1', dePastoreo: false }];

    expect(opcionesDePotreros(conTabacal, 'f-1').map((o) => o.texto)).toEqual([
      'Sin potrero',
      'Aguada',
      'Zacatal',
      'Abajo (tabaco)',
    ]);
  });

  it('conserva el potrero que el animal ya tiene aunque ya no se ofrezca', () => {
    const opciones = opcionesDePotreros(potreros, 'f-1', { id: 'p-9', nombre: 'Potrero viejo' });
    expect(opciones.map((o) => o.texto)).toContain('Potrero viejo');
  });

  it('ofrece solo las razas de la especie', () => {
    const razas = [
      { id: 'r-1', nombre: 'Gyr', especie: 'bovino' },
      { id: 'r-2', nombre: 'Murrah', especie: 'bubalino' },
    ];
    expect(opcionesDeRazas(razas, 'bubalino').map((o) => o.texto)).toEqual(['Sin elegir', 'Murrah']);
  });

  it('un filtro cambia «Sin elegir» por «Todas»', () => {
    const opciones = conOpcionTodas(
      [
        { valor: null, texto: 'Sin elegir' },
        { valor: 'a', texto: 'A' },
      ],
      'Todas las fincas',
    );
    expect(opciones).toEqual([
      { valor: null, texto: 'Todas las fincas' },
      { valor: 'a', texto: 'A' },
    ]);
  });
});
