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
});
