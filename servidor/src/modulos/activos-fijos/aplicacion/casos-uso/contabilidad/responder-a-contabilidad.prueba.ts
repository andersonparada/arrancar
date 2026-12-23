import { describe, expect, it } from 'vitest';
import type { ConsultasParaContabilidad } from '../../puertos/consultas-para-contabilidad.js';
import type { CorteDeLaPuente, PendienteDeCapitalizar } from '../../puertos/puente-de-compras.js';
import { ResponderAContabilidadDeActivosFijos } from './responder-a-contabilidad.js';

const consultas = (cambios: Partial<ConsultasParaContabilidad> = {}): ConsultasParaContabilidad => ({
  cargaInicialAl: async () => [],
  activosConCostoPosterior: async () => ({ yaEnLaPuente: 0, fueraDeLaPuente: 0 }),
  depreciacionPendienteDelMes: async () => true,
  hayDepreciacionDelMes: async () => false,
  bajasConDepreciacion: async () => ({ cantidad: 0, cuotaCentavos: 0 }),
  ...cambios,
});

const SIN_PUENTE = {
  saldoCentavos: 0,
  compras: { cantidad: 0, montoCentavos: 0 },
  notas: { cantidad: 0, montoCentavos: 0 },
};

const OPERADOR = { usuarioId: 'u', empresaId: 'e', cuentaId: 'c' } as never;

const dependencias = (
  cambios: Partial<ConsultasParaContabilidad> = {},
  carga: string | null = null,
  pendiente: PendienteDeCapitalizar = SIN_PUENTE,
) => ({
  puente: { pendienteAl: async () => pendiente },
  carga: { obtener: async () => ({ fechaDeInicio: '2025-01-01', cerrada: true }) },
  inicioContable: { obtener: async () => null },
  consultas: consultas(cambios),
  clases: {
    listar: async () => [{ id: 'vehiculos', nombre: 'Vehículos', activo: true }] as never,
  },
  reportes: {
    mesDeLaCargaInicial: async () => carga,
    activos: async ({ estado }: { estado?: string }) =>
      (estado === 'en_construccion'
        ? []
        : [
            {
              id: 'a-1',
              codigo: 'VEH-1',
              descripcion: 'Pick-up',
              claseId: 'vehiculos',
              costoCentavos: 250_000,
              acumuladaContableCentavos: 100_000,
              baseFiscalCentavos: 250_000,
              acumuladaFiscalCentavos: 125_000,
            },
          ]) as never,
  },
});

const cargaDeVehiculos = {
  claseId: 'vehiculos',
  enConstruccion: false,
  costoCentavos: 200_000,
  acumuladaContableCentavos: 40_000,
};

describe('lo que Activos fijos responde a Contabilidad', () => {
  it('ofrece las clases como llave de sus tres roles y de los demás no dice nada', async () => {
    const responder = new ResponderAContabilidadDeActivosFijos(dependencias());

    for (const rol of ['activo_fijo', 'depreciacion_acumulada', 'gasto_de_depreciacion'] as const)
      expect(await responder.llaves({ rol })).toEqual([{ llave: 'vehiculos', nombre: 'Vehículos', activo: true }]);
    expect(await responder.llaves({ rol: 'proveedores' })).toBeNull();
  });

  it('en la apertura da el auxiliar al corte y cuánto de cada cuenta vino de la carga inicial', async () => {
    const responder = new ResponderAContabilidadDeActivosFijos(
      dependencias({
        cargaInicialAl: async () => [cargaDeVehiculos, { ...cargaDeVehiculos, enConstruccion: true }],
        depreciacionPendienteDelMes: async () => false,
      }),
    );

    const respuesta = await responder.saldos(OPERADOR, { fecha: '2026-01-31', proposito: 'apertura' });

    expect(respuesta.nombreDelModulo).toBe('Activos fijos');
    expect(respuesta.lineas.map((l) => [l.rol, l.llave, l.montoCentavos, l.cargaInicialCentavos])).toEqual([
      ['activo_fijo', 'vehiculos', 250_000, 200_000],
      ['depreciacion_acumulada', 'vehiculos', -100_000, -80_000],
      ['construcciones_en_curso', null, 0, 200_000],
    ]);
    expect(respuesta.pendientes).toEqual([]);
  });

  it('pide la puente con el corte, el propósito y las fechas de inicio', async () => {
    const cortes: CorteDeLaPuente[] = [];
    const responder = new ResponderAContabilidadDeActivosFijos({
      ...dependencias(),
      puente: {
        pendienteAl: async (corte) => {
          cortes.push(corte);
          return SIN_PUENTE;
        },
      },
    });

    await responder.saldos(OPERADOR, { fecha: '2025-12-31', proposito: 'apertura' });
    const cuadratura = await responder.saldos(OPERADOR, { fecha: '2026-05-31', proposito: 'cuadratura' });

    const comun = { fechaDeInicio: '2025-01-01', inicioContable: null };
    expect(cortes).toEqual([
      { fecha: '2025-12-31', proposito: 'apertura', ...comun },
      { fecha: '2026-05-31', proposito: 'cuadratura', ...comun },
    ]);
    expect(cuadratura.lineas.at(-1)).toMatchObject({ rol: 'puente_compras_de_activos', montoCentavos: 0 });
  });

  it('en la apertura omite la cuenta sin saldo ni carga', async () => {
    const respuesta = await new ResponderAContabilidadDeActivosFijos(dependencias()).saldos(OPERADOR, {
      fecha: '2026-01-31',
      proposito: 'apertura',
    });

    expect(respuesta.lineas.map((l) => l.rol)).toEqual(['activo_fijo', 'depreciacion_acumulada']);
  });

  it('en la apertura avisa la depreciación sin cerrar del último mes que entra y los costos posteriores', async () => {
    const pedidas: string[] = [];
    const responder = new ResponderAContabilidadDeActivosFijos(
      dependencias({
        depreciacionPendienteDelMes: async (fecha) => {
          pedidas.push(fecha);
          return true;
        },
        activosConCostoPosterior: async () => ({ yaEnLaPuente: 1, fueraDeLaPuente: 2 }),
      }),
    );

    const respuesta = await responder.saldos(OPERADOR, { fecha: '2026-03-15', proposito: 'apertura' });

    expect(pedidas).toEqual(['2026-02-28']);
    expect(respuesta.pendientes).toEqual([
      expect.stringContaining('La depreciación de 02/2026 no está cerrada.'),
      expect.stringContaining('Hay 1 activo en uso o dado de baja antes del inicio'),
      expect.stringContaining('Hay 2 activos en uso o dados de baja antes del inicio'),
    ]);
  });

  it('con un inicio a mitad de mes avisa la depreciación completa del mes y las bajas anteriores al inicio', async () => {
    const pedidas: unknown[] = [];
    const responder = new ResponderAContabilidadDeActivosFijos(
      dependencias({
        depreciacionPendienteDelMes: async () => false,
        hayDepreciacionDelMes: async () => true,
        bajasConDepreciacion: async (rango) => {
          pedidas.push(rango);
          return { cantidad: 1, cuotaCentavos: 123_450 };
        },
      }),
    );

    const respuesta = await responder.saldos(OPERADOR, { fecha: '2026-03-15', proposito: 'apertura' });

    expect(pedidas).toEqual([{ desde: '2026-03-01', hasta: '2026-03-15' }]);
    expect(respuesta.pendientes).toEqual([
      'La contabilidad empieza a mitad de mes. La depreciación de 03/2026 completa se registrará al fin de ese mes; ' +
        'no la incluya en su partida de apertura.',
      'Hay 1 activo dado de baja en el mes del inicio, antes de él, con depreciación de ese mes por Q 1,234.50. Al ' +
        'cerrar el mes, pida al contador que revise esa depreciación: el activo no está en la apertura.',
    ]);
  });

  it('con varias bajas lo dice en plural y sin depreciación en el mes no avisa la mitad de mes', async () => {
    const responder = new ResponderAContabilidadDeActivosFijos(
      dependencias({
        depreciacionPendienteDelMes: async () => false,
        bajasConDepreciacion: async () => ({ cantidad: 2, cuotaCentavos: 200_000 }),
      }),
    );

    const respuesta = await responder.saldos(OPERADOR, { fecha: '2026-03-15', proposito: 'apertura' });

    expect(respuesta.pendientes).toEqual([expect.stringContaining('Hay 2 activos dados de baja en el mes')]);
  });

  it('con el inicio en día 1 no hay avisos del mes del inicio', async () => {
    const responder = new ResponderAContabilidadDeActivosFijos(
      dependencias({
        depreciacionPendienteDelMes: async () => false,
        hayDepreciacionDelMes: async () => true,
        bajasConDepreciacion: async () => ({ cantidad: 1, cuotaCentavos: 100 }),
      }),
    );

    const respuesta = await responder.saldos(OPERADOR, { fecha: '2026-02-28', proposito: 'apertura' });

    expect(respuesta.pendientes).toEqual([]);
  });

  it('en la apertura no avisa la depreciación que ya venía en la carga inicial', async () => {
    const responder = new ResponderAContabilidadDeActivosFijos(dependencias({}, '2026-01-01'));

    const respuesta = await responder.saldos(OPERADOR, { fecha: '2026-01-31', proposito: 'apertura' });

    expect(respuesta.pendientes).toEqual([]);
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
        ...base.reportes,
        activos: async ({ estado }: { estado?: string }) =>
          (estado === 'en_uso'
            ? [fila('vehiculos', 250_000, 100_000), fila('vehiculos', 50_000, 10_000)]
            : [fila('edificios', 900_000, 0)]) as never,
      },
    });

    const respuesta = await responder.saldos(OPERADOR, { fecha: '2026-05-31', proposito: 'cuadratura' });

    expect(respuesta.lineas).toMatchObject([
      { rol: 'activo_fijo', llave: 'vehiculos', montoCentavos: 300_000 },
      { rol: 'depreciacion_acumulada', llave: 'vehiculos', montoCentavos: -110_000 },
      { rol: 'activo_fijo', llave: 'edificios', montoCentavos: 0 },
      { rol: 'depreciacion_acumulada', llave: 'edificios', montoCentavos: 0 },
      { rol: 'construcciones_en_curso', llave: null, montoCentavos: 900_000 },
      { rol: 'puente_compras_de_activos', llave: null, montoCentavos: 0 },
    ]);
  });

  it('en la cuadratura los costos cuentan por la fecha de su partida, no por la suya', async () => {
    const pedidos: unknown[] = [];
    const responder = new ResponderAContabilidadDeActivosFijos({
      ...dependencias(),
      reportes: {
        mesDeLaCargaInicial: async () => null,
        activos: async (criterios: { fechasDeCostos?: string }) => {
          pedidos.push(criterios.fechasDeCostos);
          return [];
        },
      },
    });

    await responder.saldos(OPERADOR, { fecha: '2026-05-31', proposito: 'cuadratura' });

    expect(pedidos).toEqual(['del_asiento', 'del_asiento']);
  });

  it('en la cuadratura avisa si la depreciación del mes no está cerrada', async () => {
    const pendiente = await new ResponderAContabilidadDeActivosFijos(dependencias()).saldos(OPERADOR, {
      fecha: '2026-05-31',
      proposito: 'cuadratura',
    });
    const alDia = await new ResponderAContabilidadDeActivosFijos(
      dependencias({ depreciacionPendienteDelMes: async () => false }),
    ).saldos(OPERADOR, { fecha: '2026-05-31', proposito: 'cuadratura' });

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
