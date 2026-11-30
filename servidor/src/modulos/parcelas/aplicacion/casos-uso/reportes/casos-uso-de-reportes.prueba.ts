import { describe, expect, it } from 'vitest';
import {
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { PeriodoDeReporteInvertido } from '../../../dominio/errores-de-reportes.js';
import { ConfiguracionDeParcelasFija } from '../../../pruebas/dobles-de-parcelas.js';
import type { ContratoDto } from '../../dto/contrato.dto.js';
import type { CuotaDeLaListaDto } from '../../dto/cuota.dto.js';
import type {
  InmuebleParaReporte,
  LecturasDeReportesDeParcelas,
  LecturasDeReportesDeTenencia,
} from '../../puertos/lecturas-de-reportes.js';
import type { DependenciasDeReportes } from './dependencias-de-reportes.js';
import { ReporteDeCalendarioDeRentas } from './reporte-de-calendario-de-rentas.js';
import { ReporteDeContratos } from './reporte-de-contratos.js';
import { ReporteDeHistorialDeUsos } from './reporte-de-historial-de-usos.js';
import { ReporteDeInmueblesYValores } from './reporte-de-inmuebles-y-valores.js';

const operador = operadorDePrueba();

const contrato = (cambios: Partial<ContratoDto>): ContratoDto =>
  ({
    id: 'c1',
    numero: 1,
    anioDeNumero: 2026,
    localidadNombre: 'Finca',
    clase: 'arrendamiento',
    lado: 'recibido',
    contraparte: 'Don Pedro',
    fechaDeInicio: '2026-01-01',
    fechaDeFin: '2026-12-31',
    inscrito: false,
    mesesDeRentaAnticipada: 0,
    tipoDeDocumento: null,
    prorrogaAutomatica: false,
    estado: 'vigente',
    fechaDeTerminacion: null,
    iusiACargoDe: 'arrendador',
    parcelas: [{ parcelaId: 'p1', codigo: 'A-1', nombre: 'Uno', superficieM2: null }],
    ...cambios,
  }) as ContratoDto;

const cuota = (cambios: Partial<CuotaDeLaListaDto>): CuotaDeLaListaDto =>
  ({
    id: 'q1',
    contratoNumero: 1,
    contratoAnio: 2026,
    contraparte: 'Don Pedro',
    lado: 'recibido',
    localidadNombre: 'Finca',
    numero: 1,
    vencimiento: '2026-02-05',
    estado: 'pendiente',
    monto: '100.10',
    moneda: 'GTQ',
    cantidad: null,
    ...cambios,
  }) as CuotaDeLaListaDto;

function armar(datos: {
  contratos?: ContratoDto[];
  cuotas?: CuotaDeLaListaDto[];
  inmuebles?: InmuebleParaReporte[];
  alcanceLimitado?: boolean;
}): DependenciasDeReportes {
  const lecturasDeParcelas = {
    alcanceLimitado: async () => datos.alcanceLimitado ?? false,
    historialDeUsos: async () => [],
  } as unknown as LecturasDeReportesDeParcelas;
  const lecturasDeTenencia = {
    superficiesDeContratos: async () => new Map([['c1', '500.00']]),
    inmueblesConValores: async () => datos.inmuebles ?? [],
    pagadoresDelIusi: async () => [],
  } as unknown as LecturasDeReportesDeTenencia;
  return {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    reloj: new RelojFijo('2026-06-15'),
    configuracion: new ConfiguracionDeParcelasFija(),
    lecturasDeParcelas,
    lecturasDeTenencia,
    consultasDeContratos: { listar: async () => datos.contratos ?? [] } as never,
    consultasDeCuotas: { listar: async () => datos.cuotas ?? [] } as never,
  };
}

describe('reporte de contratos de tenencia', () => {
  it('deja los que rigen en la fecha (hoy por omisión), con superficie y marcas de aviso', async () => {
    const dependencias = armar({
      contratos: [
        contrato({}),
        contrato({ id: 'c2', fechaDeFin: '2025-12-31' }),
        contrato({ id: 'c3', estado: 'anulado' }),
        contrato({ id: 'c4', clase: 'usufructo', fechaDeFin: '2026-08-01' }),
      ],
    });

    const { filas, fecha } = await new ReporteDeContratos(dependencias).ejecutar(operador, {});

    expect(fecha).toBe('2026-06-15');
    expect(filas.map(({ contratoId }) => contratoId)).toEqual(['c1', 'c4']);
    expect(filas[0]).toMatchObject({ superficieM2: '500.00', debeInscribirse: false, vencePronto: false });
    expect(filas[1]).toMatchObject({ debeInscribirse: true, vencePronto: true, superficieM2: '0.00' });
  });

  it('un contrato terminado sigue en el reporte de una fecha anterior a su terminación', async () => {
    const terminado = contrato({ estado: 'terminado', fechaDeTerminacion: '2026-03-31' });
    const reporte = new ReporteDeContratos(armar({ contratos: [terminado] }));

    expect((await reporte.ejecutar(operador, { fecha: '2026-03-31' })).filas).toHaveLength(1);
    expect((await reporte.ejecutar(operador, { fecha: '2026-04-01' })).filas).toHaveLength(0);
  });

  it('un contrato con prórroga automática sigue en el reporte pasada su fecha de fin y no vence pronto', async () => {
    const prorrogado = contrato({ fechaDeInicio: '2023-01-01', fechaDeFin: '2025-12-31', prorrogaAutomatica: true });
    const reporte = new ReporteDeContratos(armar({ contratos: [prorrogado] }));

    const enNoviembre2026 = await reporte.ejecutar(operador, { fecha: '2026-11-25' });
    const enNoviembre2025 = await reporte.ejecutar(operador, { fecha: '2025-11-25' });

    expect(enNoviembre2026.filas).toHaveLength(1);
    expect(enNoviembre2025.filas[0]).toMatchObject({ vencePronto: false });
  });

  it('avisa si el operador solo ve las localidades asignadas', async () => {
    const reporte = new ReporteDeContratos(armar({ alcanceLimitado: true }));

    expect((await reporte.ejecutar(operador, {})).soloLocalidadesAsignadas).toBe(true);
  });
});

describe('reporte del calendario de rentas', () => {
  it('filtra por el inicio del intervalo, suma en centavos y no cuenta dos veces los centavos', async () => {
    const dependencias = armar({
      cuotas: [
        cuota({ id: 'q0', vencimiento: '2026-01-05', monto: '0.10' }),
        cuota({ id: 'q1', monto: '0.20' }),
        cuota({ id: 'q2', monto: '0.30', estado: 'documentada' }),
      ],
    });

    const reporte = await new ReporteDeCalendarioDeRentas(dependencias).ejecutar(operador, { desde: '2026-02-01' });

    expect(reporte.filas.map(({ cuotaId }) => cuotaId)).toEqual(['q1', 'q2']);
    expect(reporte.totales).toEqual([
      { tipo: 'moneda', lado: 'recibido', etiqueta: 'GTQ', pendiente: '0.20', documentada: '0.30', omitida: '0.00' },
    ]);
  });

  it('pide las cuotas sin las de los contratos anulados', async () => {
    const pedidos: unknown[] = [];
    const dependencias = {
      ...armar({}),
      consultasDeCuotas: { listar: async (filtros: unknown) => (pedidos.push(filtros), []) } as never,
    };

    await new ReporteDeCalendarioDeRentas(dependencias).ejecutar(operador, {});

    expect(pedidos).toMatchObject([{ sinContratosAnulados: true }]);
  });

  it('rechaza un intervalo invertido, en los dos reportes que lo piden', async () => {
    const dependencias = armar({});
    const invertido = { desde: '2026-02-01', hasta: '2026-01-01' };

    const calendario = new ReporteDeCalendarioDeRentas(dependencias).ejecutar(operador, invertido);
    const historial = new ReporteDeHistorialDeUsos(dependencias).ejecutar(operador, invertido);

    await expect(calendario).rejects.toThrow(PeriodoDeReporteInvertido);
    await expect(historial).rejects.toThrow(PeriodoDeReporteInvertido);
  });
});

describe('reporte de inmuebles y valores', () => {
  const inmueble: InmuebleParaReporte = {
    inmuebleId: 'i1',
    nombre: 'Finca',
    situacionRegistral: 'posesorio',
    registro: null,
    numeroDeFinca: null,
    folio: null,
    libro: null,
    titularidad: 'propia',
    matriculaFiscal: null,
    codigoCatastral: null,
    localidadNombre: null,
    matricula: {
      vigenteDesde: '2025-06-15',
      origen: 'autoavaluo',
      valorTerreno: null,
      valorConstrucciones: null,
      valorCultivosPermanentes: null,
      valorTotal: '500000.00',
      categoriaIusi: 'otros',
      documento: null,
    },
    catastro: null,
  };

  it('calcula la antigüedad en meses completos, toma la categoría de la matrícula y deja vacía la serie que falta', async () => {
    const reporte = await new ReporteDeInmueblesYValores(armar({ inmuebles: [inmueble] })).ejecutar(operador, {
      verContratos: true,
    });

    expect(reporte.filas[0]).toMatchObject({
      matricula: '',
      categoriaIusi: 'otros',
      valorDeMatriculaFiscal: { antiguedadEnMeses: 12, valorTotal: '500000.00' },
      valorDeCatastroMunicipal: null,
      pagadoresDelIusi: [],
    });
    expect(reporte.filas[0]?.valorDeMatriculaFiscal).not.toHaveProperty('categoriaIusi');
  });

  it('sin permiso de ver contratos no consulta ni muestra quién paga el IUSI', async () => {
    const dependencias = armar({ inmuebles: [inmueble] });
    const lecturas = dependencias.lecturasDeTenencia as unknown as { pagadoresDelIusi: () => Promise<unknown[]> };
    lecturas.pagadoresDelIusi = async () => [
      {
        inmuebleId: inmueble.inmuebleId,
        contratoNumero: 1,
        contratoAnio: 2026,
        clase: 'arrendamiento',
        lado: 'recibido',
        contraparte: 'Don Pedro',
        iusiACargoDe: 'arrendador',
        estado: 'vigente',
        fechaDeInicio: '2026-01-01',
        fechaDeFin: null,
        prorrogaAutomatica: false,
        fechaDeTerminacion: null,
      },
    ];
    const reporte = new ReporteDeInmueblesYValores(dependencias);

    expect((await reporte.ejecutar(operador, {})).filas[0]?.pagadoresDelIusi).toEqual([]);
    expect((await reporte.ejecutar(operador, { verContratos: true })).filas[0]?.pagadoresDelIusi).toHaveLength(1);
  });
});
