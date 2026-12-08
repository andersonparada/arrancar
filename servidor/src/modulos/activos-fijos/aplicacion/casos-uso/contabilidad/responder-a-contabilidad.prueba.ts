import { describe, expect, it } from 'vitest';
import type { ConsultasParaContabilidad } from '../../puertos/consultas-para-contabilidad.js';
import { ResponderAContabilidadDeActivosFijos } from './responder-a-contabilidad.js';

const consultas = (cambios: Partial<ConsultasParaContabilidad> = {}): ConsultasParaContabilidad => ({
  saldosInicialesAl: async () => [
    {
      claseId: 'vehiculos',
      nombre: 'Vehículos',
      enConstruccion: false,
      costoCentavos: 250_000,
      acumuladaContableCentavos: 100_000,
    },
    {
      claseId: 'edificios',
      nombre: 'Edificios',
      enConstruccion: true,
      costoCentavos: 900_000,
      acumuladaContableCentavos: 0,
    },
  ],
  hayMovimientosDespuesDeLaCarga: async () => false,
  depreciacionPendienteDelMes: async () => true,
  ...cambios,
});

const dependencias = (cambios: Partial<ConsultasParaContabilidad> = {}) => ({
  consultas: consultas(cambios),
  clases: {
    listar: async () => [{ id: 'vehiculos', nombre: 'Vehículos', activo: true }] as never,
  },
  reportes: {
    activos: async () =>
      [
        {
          id: 'a-1',
          codigo: 'VEH-1',
          descripcion: 'Pick-up',
          costoCentavos: 250_000,
          acumuladaContableCentavos: 100_000,
          baseFiscalCentavos: 250_000,
          acumuladaFiscalCentavos: 125_000,
        },
      ] as never,
  },
});

describe('lo que Activos fijos responde a Contabilidad', () => {
  it('ofrece las clases como llave de sus tres roles y de los demás no dice nada', async () => {
    const responder = new ResponderAContabilidadDeActivosFijos(dependencias());

    for (const rol of ['activo_fijo', 'depreciacion_acumulada', 'gasto_de_depreciacion'] as const)
      expect(await responder.llaves({ rol })).toEqual([{ llave: 'vehiculos', nombre: 'Vehículos', activo: true }]);
    expect(await responder.llaves({ rol: 'proveedores' })).toBeNull();
  });

  it('en la apertura da el costo y la depreciación acumulada por clase, y lo que está en construcción aparte', async () => {
    const responder = new ResponderAContabilidadDeActivosFijos(dependencias());

    const respuesta = await responder.saldos({ fecha: '2026-01-31', proposito: 'apertura' });

    expect(respuesta.nombreDelModulo).toBe('Activos fijos');
    expect(respuesta.lineas).toMatchObject([
      { rol: 'activo_fijo', llave: 'vehiculos', montoCentavos: 250_000 },
      { rol: 'depreciacion_acumulada', llave: 'vehiculos', montoCentavos: -100_000 },
      { rol: 'construcciones_en_curso', llave: null, montoCentavos: 900_000 },
    ]);
    expect(respuesta.pendientes).toEqual([]);
  });

  it('en la apertura avisa si hay movimientos posteriores a la carga que la apertura no trae', async () => {
    const responder = new ResponderAContabilidadDeActivosFijos(
      dependencias({ hayMovimientosDespuesDeLaCarga: async () => true }),
    );

    const respuesta = await responder.saldos({ fecha: '2026-06-30', proposito: 'apertura' });

    expect(respuesta.pendientes).toEqual([expect.stringContaining('después de la carga inicial')]);
  });

  it('en la cuadratura da por clase el costo y la acumulada de lo que está en uso y aparte lo que se construye', async () => {
    const fila = (claseId: string, costo: number, acumulada: number) => ({
      claseId,
      costoCentavos: costo,
      acumuladaContableCentavos: acumulada,
    });
    const base = dependencias();
    const responder = new ResponderAContabilidadDeActivosFijos({
      ...base,
      clases: {
        listar: async () =>
          [
            { id: 'vehiculos', nombre: 'Vehículos', activo: true },
            { id: 'edificios', nombre: 'Edificios', activo: true },
          ] as never,
      },
      reportes: {
        activos: async ({ estado }) =>
          (estado === 'en_uso'
            ? [fila('vehiculos', 250_000, 100_000), fila('vehiculos', 50_000, 10_000)]
            : [fila('edificios', 900_000, 0)]) as never,
      },
    });

    const respuesta = await responder.saldos({ fecha: '2026-05-31', proposito: 'cuadratura' });

    expect(respuesta.lineas).toMatchObject([
      { rol: 'activo_fijo', llave: 'vehiculos', montoCentavos: 300_000 },
      { rol: 'depreciacion_acumulada', llave: 'vehiculos', montoCentavos: -110_000 },
      { rol: 'activo_fijo', llave: 'edificios', montoCentavos: 0 },
      { rol: 'depreciacion_acumulada', llave: 'edificios', montoCentavos: 0 },
      { rol: 'construcciones_en_curso', llave: null, montoCentavos: 900_000 },
    ]);
  });

  it('en la cuadratura los costos cuentan por la fecha de su partida, no por la suya', async () => {
    const pedidos: unknown[] = [];
    const responder = new ResponderAContabilidadDeActivosFijos({
      ...dependencias(),
      reportes: {
        activos: async (criterios) => {
          pedidos.push(criterios.fechasDeCostos);
          return [];
        },
      },
    });

    await responder.saldos({ fecha: '2026-05-31', proposito: 'cuadratura' });

    expect(pedidos).toEqual(['del_asiento', 'del_asiento']);
  });

  it('en la cuadratura avisa si la depreciación del mes no está cerrada', async () => {
    const pendiente = await new ResponderAContabilidadDeActivosFijos(dependencias()).saldos({
      fecha: '2026-05-31',
      proposito: 'cuadratura',
    });
    const alDia = await new ResponderAContabilidadDeActivosFijos(
      dependencias({ depreciacionPendienteDelMes: async () => false }),
    ).saldos({ fecha: '2026-05-31', proposito: 'cuadratura' });

    expect(pendiente.pendientes).toEqual(['La depreciación de 2026-05 no está cerrada en Activos fijos.']);
    expect(alDia.pendientes).toEqual([]);
  });

  it('da la base contable (costo menos acumulada) y la fiscal de cada activo en uso', async () => {
    const { activos } = await new ResponderAContabilidadDeActivosFijos(dependencias()).bases({ fecha: '2026-05-31' });

    expect(activos).toEqual([
      { activoId: 'a-1', nombre: 'VEH-1 Pick-up', baseContableCentavos: 150_000, baseFiscalCentavos: 125_000 },
    ]);
  });
});
