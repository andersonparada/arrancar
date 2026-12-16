import { describe, expect, it } from 'vitest';
import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { Especie } from '../../../dominio/especies.js';
import type { FaltanteDelConteoDto, FichaDeConteoDto, LineaDeConteoDto } from '../../dto/conteo.dto.js';
import { ConteoContraElSistemaReporte, type LecturasDeConteos } from './conteo-contra-el-sistema.js';

const linea = (especie: Especie, contadas: number, enSistema: number): LineaDeConteoDto => ({
  ...{ parcelaId: null, parcelaNombre: null, especie, categoria: 'vaca', propiedad: 'propio' },
  ...{ cabezasContadas: contadas, cabezasEnSistema: enSistema, diferencia: contadas - enSistema, clase: null },
});

const faltante = (especie: Especie): FaltanteDelConteoDto => ({
  ...{ animalId: `a-${especie}`, arete: `A-${especie}`, diio: null, nombre: null, especie },
  ...{ categoria: 'vaca', propiedad: 'propio', parcelaId: null },
});

const ficha = {
  id: 'c1',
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

  it('con filtro de especie deja solo sus líneas, sus faltantes y sus totales', async () => {
    const resultado = await reporte(true).ejecutar(operadorDePrueba(), { conteoId: 'c1', especie: 'bubalino' });

    expect(resultado.cortes).toEqual([expect.objectContaining({ especie: 'bubalino', cabezasContadas: 3 })]);
    expect(resultado.faltantes.map((f) => f.especie)).toEqual(['bubalino']);
    expect(resultado.conteo).toMatchObject({ totalContadas: 3, totalEnSistema: 4 });
  });
});
