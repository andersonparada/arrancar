import { describe, expect, it } from 'vitest';
import { agruparExistencias, type ActivoParaExistencias } from './existencias.js';

const silla = (cambios: Partial<ActivoParaExistencias> = {}): ActivoParaExistencias => ({
  claseId: 'mobiliario',
  claseNombre: 'Mobiliario',
  codigo: 'AF-0001',
  descripcion: 'Silla ergonómica',
  marca: 'Ofi',
  modelo: 'X1',
  numeroDeSerie: null,
  tipoDeRegistro: 'bien_de_control',
  estado: 'en_uso',
  cantidad: 20,
  enBodega: false,
  altaConjuntaId: null,
  costoCentavos: 0,
  valorEnLibrosCentavos: 0,
  ...cambios,
});

describe('existencias de bienes de uso', () => {
  it('suma unidades (cantidad) de los activos con la misma clase, descripción, marca y modelo', () => {
    const grupos = agruparExistencias([silla(), silla({ codigo: 'AF-0002', cantidad: 30, enBodega: true })]);

    expect(grupos).toHaveLength(1);
    expect(grupos[0]).toMatchObject({ unidadesTotales: 50, entregadas: 20, enBodega: 30, enConstruccion: 0 });
    expect(grupos[0]!.conUnidadesSinSerie).toBe(true);
  });

  it('las unidades en construcción no son de la bodega ni entregadas, y las dadas de baja no cuentan', () => {
    const grupos = agruparExistencias([
      silla({ estado: 'en_construccion', enBodega: true, cantidad: 5 }),
      silla({ estado: 'dado_de_baja', cantidad: 9 }),
    ]);

    expect(grupos[0]).toMatchObject({ unidadesTotales: 5, enConstruccion: 5, enBodega: 0, entregadas: 0 });
  });

  it('el tipo de registro separa los grupos y una alta conjunta junta lo que se describió distinto', () => {
    const grupos = agruparExistencias([
      silla({ tipoDeRegistro: 'activo', costoCentavos: 100, valorEnLibrosCentavos: 80 }),
      silla({ codigo: 'AF-0003', descripcion: 'Mesa', altaConjuntaId: 'lote' }),
      silla({ codigo: 'AF-0004', descripcion: 'Mesa grande', altaConjuntaId: 'lote', numeroDeSerie: 'S1' }),
    ]);

    expect(grupos.map((grupo) => [grupo.tipoDeRegistro, grupo.unidadesTotales])).toEqual([
      ['bien_de_control', 40],
      ['activo', 20],
    ]);
    const delActivo = grupos.find((grupo) => grupo.tipoDeRegistro === 'activo');
    expect(delActivo).toMatchObject({ costoCentavos: 100, valorEnLibrosCentavos: 80 });
  });
});
