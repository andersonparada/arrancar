import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { ReferenciasDeAsignacionesEnMemoria } from '../../../pruebas/dobles-de-asignaciones.js';
import {
  LOCALIDAD_DE_REPARTOS,
  armarRepartos,
  operadorDeRepartos as operador,
} from '../../../pruebas/armar-repartos.soporte.js';
import type { VistaDeRepartos } from '../../dto/reparto.dto.js';
import { SinPermisoDeCostos } from '../../errores-de-costos.js';
import { ProponerReparto } from './proponer-reparto.js';

const TODO: VistaDeRepartos = { verCostos: true };

let a: ReturnType<typeof armarRepartos>;

beforeEach(() => {
  a = armarRepartos();
});

describe('ProponerReparto', () => {
  const proponer = (cambios: { mes?: string; deCierre?: boolean } = {}, vista = TODO) =>
    new ProponerReparto(a.dependencias).ejecutar(operador, {
      localidadId: LOCALIDAD_DE_REPARTOS,
      mes: '2026-04-01',
      deCierre: false,
      ...cambios,
      vista,
    });

  it('calcula sin guardar nada: saldo, superficie, líneas y no absorbido', async () => {
    const propuesta = await proponer();

    expect(propuesta).toMatchObject({
      saldoDeLaBolsa: '1000.00',
      monto: '1000.00',
      superficieUtilM2: '10000.00',
      montoNoAbsorbido: '500.00',
      fecha: '2026-04-30',
    });
    expect(propuesta.lineas).toEqual([
      { cicloId: a.ciclo.id.valor, cicloCodigo: 'C-1', baseCalculada: '150000.0000', monto: '500.00' },
    ]);
    expect(a.repartos.guardados).toEqual([]);
    expect(a.auxiliar.filas).toEqual([]);
  });

  it('con la bolsa vacía la propuesta va vacía y no falla', async () => {
    a.bolsa.saldoCentavos_ = 0;

    expect(await proponer()).toMatchObject({ monto: '0.00', lineas: [], montoNoAbsorbido: '0.00' });
  });

  it('la propuesta de cierre lleva todo a gasto', async () => {
    expect(await proponer({ mes: '2025-12-01', deCierre: true })).toMatchObject({
      deCierre: true,
      montoNoAbsorbido: '1000.00',
      lineas: [],
    });
  });

  it('exige costos y una localidad visible', async () => {
    await expect(proponer({}, { verCostos: false })).rejects.toBeInstanceOf(SinPermisoDeCostos);
    a.dependencias.referencias = new ReferenciasDeAsignacionesEnMemoria([], []);
    await expect(proponer()).rejects.toBeInstanceOf(RecursoNoEncontrado);
  });

  it('avisa de los días que también tienen jornales en Cultivos, sin nombrar más de cinco', async () => {
    a.jornalesRepetidos.labores = [1, 2, 3, 4, 5, 6, 7].map((n) => ({ numero: `2026-${n}`, fecha: '2026-04-06' }));

    const [aviso] = (await proponer()).avisos;

    expect(aviso).toMatchObject({ codigo: 'bolsa_con_jornales_ya_anotados' });
    expect(aviso?.mensaje).toContain('2026-1 (06/04/2026)');
    expect(aviso?.mensaje).toContain('2026-5 (06/04/2026) y 2 más');
    expect(aviso?.mensaje).not.toContain('2026-6');
  });

  it('con la bolsa vacía no avisa: no hay nada que repartir', async () => {
    a.bolsa.saldoCentavos_ = 0;
    a.jornalesRepetidos.labores = [{ numero: '2026-1', fecha: '2026-04-06' }];

    expect((await proponer()).avisos).toEqual([]);
  });
});
