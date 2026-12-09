import { describe, expect, it } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { UnidadDeTrabajoEnMemoria } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { ActivoInvalido } from '../../../dominio/errores-de-activo.js';
import { BajaInvalida } from '../../../dominio/errores-de-baja.js';
import type { FiltroDeDepreciacionDelMes } from '../../puertos/depreciacion-del-mes.js';
import { DarDeBajaDeOrigen } from './dar-de-baja-de-origen.js';
import { ObtenerDepreciacionDelMes } from './depreciacion-del-mes.js';

const operador = { empresaId: 'e', cuentaId: 'c', usuarioId: 'u' } as unknown as Operador;
const localidadId = crypto.randomUUID();

function depreciacion(ultimoMesCerrado: string | null) {
  const filtros: FiltroDeDepreciacionDelMes[] = [];
  const caso = new ObtenerDepreciacionDelMes({
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    cierres: { ultimoMesCerrado: async () => ultimoMesCerrado },
    lector: {
      delMes: async (filtro) => {
        filtros.push(filtro);
        return [{ activoId: 'a1', incisoFiscal: 'plantaciones', localidadId, montoCentavos: 125_000 }];
      },
    },
  });
  return { caso, filtros };
}

describe('depreciación del mes', () => {
  it('un mes ya cerrado da lo que depreciaron las cuotas', async () => {
    const { caso, filtros } = depreciacion('2026-10-01');

    const respuesta = await caso.ejecutar(operador, { mes: '2026-10-01', activoIds: ['a1'] });

    expect(respuesta).toEqual([
      { activoId: 'a1', claseIncisoFiscal: 'plantaciones', localidadId, montoCentavos: 125_000, cerrada: true },
    ]);
    expect(filtros[0]).toMatchObject({ periodo: '2026-10-01', activoIds: ['a1'] });
  });

  it('un mes que todavía no se cierra viene en cero y con cerrada: false, para que nadie cargue', async () => {
    const sinCierres = await depreciacion(null).caso.ejecutar(operador, { mes: '2026-10-01' });
    const posterior = await depreciacion('2026-09-01').caso.ejecutar(operador, { mes: '2026-10-01' });

    for (const respuesta of [sinCierres, posterior])
      expect(respuesta[0]).toMatchObject({ montoCentavos: 0, cerrada: false });
  });

  it('el mes debe ser el primer día de un mes', () => {
    const { caso } = depreciacion(null);

    expect(() => caso.ejecutar(operador, { mes: '2026-10-15' })).toThrow(ActivoInvalido);
  });
});

describe('dar de baja por orden', () => {
  const caso = (registradas: unknown[]) =>
    new DarDeBajaDeOrigen({
      unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
      origen: {
        activoDeOrigenBloqueando: async ({ origenId }) =>
          origenId === 'conocido' ? ({ instantanea: () => ({ id: { valor: 'a1' } }) } as never) : null,
        claseActivaDelInciso: async () => null,
      },
      registrador: {
        ejecutar: async (_operador: Operador, solicitud: unknown, opciones: unknown) => {
          registradas.push({ solicitud, opciones });
          return { id: 'baja-1' };
        },
      } as never,
    });
  const pedido = { modulo: 'cultivos', origenId: 'conocido', fecha: '2026-10-15', causa: 'destruccion' } as const;
  const resto = { descripcion: 'Renovación', autorizadaPor: 'Gerencia' };

  it('busca el activo por su origen y manda la baja como del módulo dueño', async () => {
    const registradas: unknown[] = [];

    const respuesta = await caso(registradas).ejecutar(operador, { ...pedido, ...resto });

    expect(respuesta).toEqual({ activoId: 'a1', bajaId: 'baja-1' });
    expect(registradas[0]).toMatchObject({
      solicitud: { activoId: 'a1', causa: 'destruccion', venta: null },
      opciones: { desdeOrigen: true },
    });
  });

  it('con un origen que no existe dice «no encontrado» y no da de baja nada', async () => {
    const registradas: unknown[] = [];

    await expect(caso(registradas).ejecutar(operador, { ...pedido, ...resto, origenId: 'otro' })).rejects.toThrow(
      /no existe|no encontr/i,
    );
    expect(registradas).toHaveLength(0);
  });

  it('rechaza la venta y las causas inventadas antes de buscar nada', async () => {
    for (const causa of ['venta', 'regalo'])
      await expect(caso([]).ejecutar(operador, { ...pedido, ...resto, causa })).rejects.toThrow(BajaInvalida);
  });
});
