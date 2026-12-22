import { describe, expect, it } from 'vitest';
import { operadorDePrueba, UnidadDeTrabajoEnMemoria } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { EventoRegistrado } from '../../../../core/contratos/core.contratos.js';
import type { CargoVigenteDelMes, ModoAlReabrir } from '../../../dominio/reglas-de-reapertura.js';
import { VetarReaperturaConCargos } from './vetar-reapertura-con-cargos.js';

const operador = operadorDePrueba();

function cargo(cambios: Partial<CargoVigenteDelMes> = {}): CargoVigenteDelMes {
  return {
    cargoId: 'c1',
    activoCodigo: 'AF-1',
    activoDescripcion: 'Tractor',
    localidadId: 'l1',
    localidadNombre: 'Finca',
    cicloId: 'y1',
    cicloCodigo: 'CA-1',
    cicloEstado: 'en_curso',
    cicloFechaDeCierre: null,
    montoCentavos: 10_000,
    repartoMes: null,
    ...cambios,
  };
}

const bolsa = (cambios: Partial<CargoVigenteDelMes> = {}) =>
  cargo({ cargoId: 'c2', cicloId: null, cicloCodigo: null, cicloEstado: null, ...cambios });

const reapertura: EventoRegistrado = {
  id: 'e1',
  nombre: 'activos-fijos.depreciacion_reabierta',
  version: 1,
  datos: { empresaId: 'emp', periodo: '2026-10-01', motivo: 'Falta el flete' },
  ocurridoEn: new Date(),
};

interface Escenario {
  cargos: CargoVigenteDelMes[];
  modo?: ModoAlReabrir;
  permisos?: string[];
  invisibles?: string[];
}

function armar({ cargos, modo = 'bloquear', permisos = [], invisibles = [] }: Escenario) {
  const bloqueados: string[] = [];
  const anulados: Array<{ cargoId: string; motivo: string; porReapertura?: boolean }> = [];
  const caso = new VetarReaperturaConCargos({
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    cargos: {
      bloquearMes: async (mes) => void bloqueados.push(mes),
      delMes: async () => cargos,
    },
    modo: { paraEmpresa: async () => modo },
    permisos: { tiene: async (_operador, permiso) => permisos.includes(permiso) },
    anulador: {
      anular: async (_operador, entrada) => void anulados.push(entrada),
      visibles: async (ids) => new Set(ids.filter((id) => !invisibles.includes(id))),
    },
  });
  return { caso, anulados, bloqueados };
}

const ANULAR = 'cultivos.cargos-por-depreciacion.anular';

describe('reabrir un mes de Activos fijos con cargos de Cultivos', () => {
  it('sin cargos vigentes la reapertura pasa', async () => {
    const { caso, anulados } = armar({ cargos: [] });

    await expect(caso.ejecutar(operador, [reapertura])).resolves.toBeUndefined();
    expect(anulados).toEqual([]);
  });

  it('toma el candado exclusivo del mes antes de leer los cargos', async () => {
    const { caso, bloqueados } = armar({ cargos: [] });

    await caso.ejecutar(operador, [reapertura]);

    expect(bloqueados).toEqual(['2026-10-01']);
  });

  it('ignora los demás eventos', async () => {
    const { caso } = armar({ cargos: [cargo()] });
    const otro = { ...reapertura, nombre: 'activos-fijos.depreciacion_cerrada' };

    await expect(caso.ejecutar(operador, [otro])).resolves.toBeUndefined();
  });

  it('con bloquear veta, aunque quien reabre pueda anular', async () => {
    const { caso, anulados } = armar({ cargos: [cargo(), bolsa()], permisos: [ANULAR] });

    await expect(caso.ejecutar(operador, [reapertura])).rejects.toMatchObject({
      codigo: 'mes_con_cargos_de_depreciacion_de_cultivos',
    });
    expect(anulados).toEqual([]);
  });

  it('con anular_cargos anula todos con el motivo de la reapertura', async () => {
    const { caso, anulados } = armar({ cargos: [cargo(), bolsa()], modo: 'anular_cargos', permisos: [ANULAR] });

    await caso.ejecutar(operador, [reapertura]);

    expect(anulados.map((a) => a.cargoId)).toEqual(['c1', 'c2']);
    expect(anulados.every((a) => a.porReapertura === true)).toBe(true);
    expect(anulados[0]!.motivo).toBe('Depreciación de 10/2026 reabierta en Activos fijos: Falta el flete');
  });

  it('con anular_cargos y sin el permiso veta todo', async () => {
    const { caso, anulados } = armar({ cargos: [cargo()], modo: 'anular_cargos' });

    await expect(caso.ejecutar(operador, [reapertura])).rejects.toThrow('no tiene permiso para anular');
    expect(anulados).toEqual([]);
  });

  it('con anular_cargos y una localidad fuera de su alcance veta todo', async () => {
    const { caso, anulados } = armar({
      cargos: [cargo(), bolsa()],
      modo: 'anular_cargos',
      permisos: [ANULAR],
      invisibles: ['c2'],
    });

    await expect(caso.ejecutar(operador, [reapertura])).rejects.toThrow('no ve alguna de sus localidades');
    expect(anulados).toEqual([]);
  });

  it('con anular_cargos y un ciclo cerrado o una bolsa repartida veta todo y los nombra', async () => {
    const { caso, anulados } = armar({
      cargos: [cargo({ cicloEstado: 'cerrado' }), bolsa({ repartoMes: '2026-10-01' })],
      modo: 'anular_cargos',
      permisos: [ANULAR],
    });

    const intento = caso.ejecutar(operador, [reapertura]);

    await expect(intento).rejects.toThrow('el cierre del ciclo CA-1');
    await expect(intento).rejects.toThrow('el reparto de la bolsa de Finca del mes 10/2026');
    expect(anulados).toEqual([]);
  });

  it('el mensaje solo lleva montos si quien reabre ve costos', async () => {
    const sin = armar({ cargos: [cargo()] });
    const con = armar({ cargos: [cargo()], permisos: ['cultivos.costos.ver'] });

    await expect(sin.caso.ejecutar(operador, [reapertura])).rejects.not.toThrow('Q 100.00');
    await expect(con.caso.ejecutar(operador, [reapertura])).rejects.toThrow('Q 100.00');
  });
});
