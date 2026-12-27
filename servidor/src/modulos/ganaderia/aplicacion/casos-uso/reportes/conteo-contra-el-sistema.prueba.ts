import { describe, expect, it } from 'vitest';
import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { Especie } from '../../../dominio/especies.js';
import type { FaltanteDelConteoDto, FichaDeConteoDto, LineaDeConteoDto } from '../../dto/conteo.dto.js';
import { ConteoContraElSistemaReporte, type LecturasDeConteos } from './conteo-contra-el-sistema.js';

const linea = (especie: Especie, contadas: number, enSistema: number): LineaDeConteoDto => ({
  ...{
    loteId: null,
    loteCodigo: null,
    parcelaId: null,
    parcelaNombre: null,
    especie,
    categoria: 'vaca',
    propiedad: 'propio',
  },
  ...{ cabezasContadas: contadas, cabezasEnSistema: enSistema, diferencia: contadas - enSistema, clase: null },
});

const faltante = (especie: Especie): FaltanteDelConteoDto => ({
  ...{ animalId: `a-${especie}`, arete: `A-${especie}`, diio: null, nombre: null, especie },
  ...{ categoria: 'vaca', propiedad: 'propio', parcelaId: null },
});

const ficha = {
  id: 'c1',
  alcance: 'finca',
  estado: 'cerrado',
  animalesContados: 2,
  totalContadas: 8,
  totalEnSistema: 10,
  lineas: [linea('bovino', 5, 6), linea('bubalino', 3, 4)],
} as unknown as FichaDeConteoDto;

const lecturas: LecturasDeConteos = {
  listar: { ejecutar: async () => [{ id: 'c1' }] },
  obtener: { ejecutar: async () => ficha },
  faltantes: { ejecutar: async () => [faltante('bovino'), faltante('bubalino')] },
};

const reporte = (permiso: boolean) =>
  new ConteoContraElSistemaReporte(lecturas, {
    tiene: async (_, clave) => permiso && clave === 'ganaderia.conteos.ver',
  });

describe('ConteoContraElSistemaReporte', () => {
  it('sin ganaderia.conteos.ver se niega, aunque tenga el permiso de los reportes', async () => {
    await expect(reporte(false).ejecutar(operadorDePrueba(), { conteoId: 'c1' })).rejects.toThrow(AccesoDenegado);
  });

  it('sin filtro de especie trae todas las del conteo', async () => {
    const resultado = await reporte(true).ejecutar(operadorDePrueba(), { conteoId: 'c1' });

    expect(resultado.cortes.map((c) => c.especie)).toEqual(['bovino', 'bubalino']);
    expect(resultado.faltantes).toHaveLength(2);
  });

  it('en un conteo por potrero separa los cortes por potrero, con «Sin potrero» al final', async () => {
    const enPotrero = { ...linea('bovino', 2, 2), parcelaId: 'p1', parcelaNombre: 'La Loma' };
    const porPotrero = { ...ficha, alcance: 'potrero' as const, lineas: [linea('bovino', 5, 6), enPotrero] };
    const servicio = new ConteoContraElSistemaReporte(
      { ...lecturas, obtener: { ejecutar: async () => porPotrero } },
      { tiene: async () => true },
    );

    const { cortes } = await servicio.ejecutar(operadorDePrueba(), { conteoId: 'c1' });

    expect(cortes.map((c) => [c.potrero, c.cabezasContadas, c.diferencia])).toEqual([
      ['La Loma', 2, 0],
      ['Sin potrero', 5, -1],
    ]);
  });

  it('con filtro de especie deja solo sus líneas, sus faltantes y sus totales', async () => {
    const resultado = await reporte(true).ejecutar(operadorDePrueba(), { conteoId: 'c1', especie: 'bubalino' });

    expect(resultado.cortes).toEqual([expect.objectContaining({ especie: 'bubalino', cabezasContadas: 3 })]);
    expect(resultado.faltantes.map((f) => f.especie)).toEqual(['bubalino']);
    expect(resultado.conteo).toMatchObject({ totalContadas: 3, totalEnSistema: 4 });
  });
});
