import { describe, expect, it } from 'vitest';
import type { CatalogosDeCultivos } from '../../servicios/catalogos-de-cultivos.api';
import {
  ayudaSinParcela,
  baseDelCicloElegido,
  faltaDeLaParcela,
  laMismaParcela,
  opcionesDeParcelas,
  parcelaPorMandar,
  parcelasDelCicloElegido,
} from './parcela-de-la-cosecha';
import { proponerPrincipal } from './opciones-de-cosecha';

const parcela = (parcelaId: string, parcelaNombre: string) => ({
  parcelaId,
  parcelaCodigo: parcelaId.toUpperCase(),
  parcelaNombre,
  areaSembradaM2: '100.00',
});
const dos = [parcela('p1', 'Vega'), parcela('p2', 'Alto')];
const una = [dos[0]!];

describe('parcelasDelCicloElegido', () => {
  const catalogos = {
    ciclosParaLabor: [{ id: 'c1', parcelas: dos }],
    ciclosCerradosParaSubproductos: [{ id: 'c2', parcelas: una }],
  } as unknown as CatalogosDeCultivos;

  it('las da de un ciclo en curso o de uno cerrado que recibe subproductos', () => {
    expect(parcelasDelCicloElegido(catalogos, 'c1')).toEqual(dos);
    expect(parcelasDelCicloElegido(catalogos, 'c2')).toEqual(una);
    expect(parcelasDelCicloElegido(catalogos, null)).toEqual([]);
  });
});

describe('parcelaPorMandar', () => {
  it('con una sola parcela es esa; si no se pide, ninguna', () => {
    expect(parcelaPorMandar(una, 'opcional', null)).toBe('p1');
    expect(parcelaPorMandar(una, 'obligatoria', null)).toBe('p1');
    expect(parcelaPorMandar(una, 'no_pedir', null)).toBeNull();
    expect(parcelaPorMandar(dos, 'no_pedir', 'p1')).toBeNull();
  });

  it('con varias no preselecciona y descarta la que no es del ciclo', () => {
    expect(parcelaPorMandar(dos, 'opcional', null)).toBeNull();
    expect(parcelaPorMandar(dos, 'opcional', 'p2')).toBe('p2');
    expect(parcelaPorMandar(dos, 'opcional', 'otra')).toBeNull();
  });
});

describe('faltaDeLaParcela', () => {
  it('solo falta si es obligatoria, hay varias y no se eligió', () => {
    expect(faltaDeLaParcela(dos, 'obligatoria', null)).toBe('Elija de qué parcela salió la cosecha.');
    expect(faltaDeLaParcela(dos, 'obligatoria', 'p1')).toBeNull();
    expect(faltaDeLaParcela(dos, 'opcional', null)).toBeNull();
    expect(faltaDeLaParcela(una, 'obligatoria', null)).toBeNull();
    expect(faltaDeLaParcela([], 'obligatoria', null)).toBeNull();
  });
});

describe('opcionesDeParcelas', () => {
  it('ordena por código, en orden natural, y ofrece «No sé» solo si no es obligatoria', () => {
    const pantes = ['P-10', 'P-2', 'P-07'].map((codigo) => ({ ...parcela(codigo, 'Pante'), parcelaCodigo: codigo }));

    expect(opcionesDeParcelas(pantes, 'opcional').map(({ texto }) => texto)).toEqual([
      'No sé / varias parcelas',
      'P-2 · Pante',
      'P-07 · Pante',
      'P-10 · Pante',
    ]);
    expect(opcionesDeParcelas(dos, 'obligatoria')[0]).toEqual({ valor: null, texto: 'Elija la parcela' });
  });
});

describe('laMismaParcela', () => {
  const ultima = { cicloId: 'c1', parcelaId: 'p2' };
  const actual = { cicloId: 'c1', parcelas: dos, pedir: 'opcional' as const, elegida: null };

  it('ofrece la última guardada sin preseleccionarla', () => {
    expect(laMismaParcela(ultima, actual)).toEqual({ parcelaId: 'p2', texto: 'La misma: P2' });
    expect(laMismaParcela(ultima, { ...actual, pedir: 'obligatoria' })).not.toBeNull();
  });

  it('no la ofrece si cambia el ciclo, ya no es de él, no se anotó, no se pide o ya está elegida', () => {
    expect(laMismaParcela(ultima, { ...actual, cicloId: 'c2' })).toBeNull();
    expect(laMismaParcela({ cicloId: 'c1', parcelaId: 'otra' }, actual)).toBeNull();
    expect(laMismaParcela(null, actual)).toBeNull();
    expect(laMismaParcela(ultima, { ...actual, pedir: 'no_pedir' })).toBeNull();
    expect(laMismaParcela(ultima, { ...actual, elegida: 'p2' })).toBeNull();
    expect(laMismaParcela(ultima, { ...actual, parcelas: una })).toBeNull();
  });
});

describe('baseDelCicloElegido', () => {
  it('es la que el ciclo ya copió, o nula si aún no tiene', () => {
    const catalogos = {
      ciclosParaLabor: [{ id: 'c1', baseDeLaCosecha: 'area_sembrada' }],
      ciclosCerradosParaSubproductos: [],
    } as unknown as CatalogosDeCultivos;

    expect(baseDelCicloElegido(catalogos, 'c1')).toBe('area_sembrada');
    expect(baseDelCicloElegido(catalogos, 'c9')).toBeNull();
  });
});

describe('ayudaSinParcela', () => {
  it('menciona la renta solo a quien ve contratos y si la parcela anotada la cambia', () => {
    const base = 'parcela_anotada' as const;

    expect(ayudaSinParcela({ veContratos: false, base })).not.toContain('renta');
    expect(ayudaSinParcela({ veContratos: true, base })).toContain('renta en porcentaje');
    expect(ayudaSinParcela({ veContratos: true, base: 'area_sembrada' })).not.toContain('renta');
  });
});

describe('proponerPrincipal en «Otra igual»', () => {
  const productos = [{ articuloId: 'maiz', articuloNombre: 'Maíz', papel: 'principal' as const, mermaNormalPct: null }];

  it('propone el único principal en el renglón vacío y respeta el ya elegido', () => {
    const renglones = [{ articuloId: null as string | null, mermaNormalPct: '' }];
    proponerPrincipal(renglones, productos);
    expect(renglones[0]!.articuloId).toBe('maiz');

    const elegido = [{ articuloId: 'frijol' as string | null, mermaNormalPct: '' }];
    proponerPrincipal(elegido, productos);
    expect(elegido[0]!.articuloId).toBe('frijol');
  });
});
