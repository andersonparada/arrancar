import { describe, expect, it } from 'vitest';
import type { EntradaDeAuditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { UnidadDeTrabajoEnMemoria, operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { unidadDeReporte } from '../../../dominio/unidad-de-reporte.js';
import { RangoDeReporteInvalido } from '../../../dominio/errores-de-reportes.js';
import { SinPermisoDeCostos } from '../../errores-de-costos.js';
import type { FilaDeReporte, VistaDeReporte } from '../../dto/reporte.dto.js';
import type { ConsultasDeReportes } from '../../puertos/reportes.js';
import {
  ConsultarReporte,
  ExportarReporte,
  type DependenciasDeReportes,
  type SolicitudDeReporte,
} from './reportes-de-cultivos.js';

const operador = operadorDePrueba();
const unidadDePrueba = unidadDeReporte(
  'manzana',
  { metrosPorVara: 0.8359, varasCuadradasPorManzana: 10000, varasCuadradasPorCaballeria: 640000 },
  25,
);
const auditadas: EntradaDeAuditoria[] = [];
const pedidos: unknown[] = [];

const filasDeHoja: FilaDeReporte[] = [
  { ciclo: 'C-1', cultivo: 'Maíz', rubro: 'Insumos', presupuesto: '10.10', real: '20.20', diferencia: '10.10' },
  { ciclo: 'C-1', cultivo: 'Maíz', rubro: 'Jornales', presupuesto: '0.20', real: '0.10', diferencia: '-0.10' },
];

const consultas = {
  hojaPorRubro: async () => filasDeHoja,
  produccionPorCiclo: async (filtro: unknown) => {
    pedidos.push(filtro);
    return [
      {
        ciclo: 'C-1',
        cultivo: 'Maíz',
        costoReal: '20.30',
        gastado: '20.30',
        presupuestoTotal: '0.00',
        presupuestoPosterior: '0.00',
        valorNeto: '10.30',
      },
    ];
  },
  jornales: async () => [{ ciclo: 'C-1', jornales: '3.00', costo: '30.00', devengado: '30.00' }],
  jornalesSinIgss: async (filtro: unknown) => {
    pedidos.push(filtro);
    return [];
  },
  recibidoTrasElCierre: async (filtro: unknown) => {
    pedidos.push(filtro);
    return [];
  },
  balanceDeProduccion: async () => [],
} as unknown as ConsultasDeReportes;

const dependencias: DependenciasDeReportes = {
  unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
  reloj: { hoy: async () => '2026-12-15' },
  auditoria: { registrar: async (entrada) => void auditadas.push(entrada) },
  consultas,
  parametros: {
    cuotaParaEstimar: async () => '12.67',
    umbralDeSubproducto: async () => '10',
    tasaDeIva: async () => '12',
    pideLaParcela: async () => true,
    avisarProduccionTrasPerdida: async () => true,
    unidadDeSuperficie: async () => unidadDePrueba,
  },
  manoDeObra: { faltaPorSumar: async () => false },
  empresa: { datos: async () => ({ nombre: 'Finca', nit: '1234567-8' }) },
  excel: { escribirVarias: async (hojas) => Buffer.from(JSON.stringify(hojas)) },
};

const vista = (cambios: Partial<VistaDeReporte> = {}): VistaDeReporte => ({
  verCostos: true,
  veTodasLasBodegas: true,
  veTodasLasCajas: true,
  ventas: 'permitido',
  libro: 'permitido',
  bancos: 'permitido',
  ...cambios,
});

const pedir = (clave: string, cambios: Partial<SolicitudDeReporte> = {}): SolicitudDeReporte => ({
  clave,
  vista: vista(),
  ...cambios,
});

describe('ConsultarReporte', () => {
  const casoDeUso = new ConsultarReporte(dependencias);

  it('suma el dinero en centavos enteros, trae la empresa y el período del año en curso', async () => {
    const reporte = await casoDeUso.ejecutar(operador, pedir('hoja-de-costo'));

    expect(reporte).toMatchObject({ desde: '2026-01-01', hasta: '2026-12-15', empresa: { nombre: 'Finca' } });
    expect(reporte.totales).toEqual({
      presupuesto: '10.30',
      real: '20.30',
      diferencia: '10.00',
    });
    expect(reporte.secciones[0]?.filas[0]).toMatchObject({ ciclo: 'C-1', costoReal: '20.30' });
  });

  it('la hoja de costo muestra la producción en la unidad de la empresa y calcula el deterioro posible', async () => {
    pedidos.length = 0;

    const reporte = await casoDeUso.ejecutar(operador, pedir('hoja-de-costo'));

    const produccion = reporte.secciones[0]!;
    expect(pedidos).toEqual([expect.objectContaining({ unidad: unidadDePrueba })]);
    expect(produccion.columnas.map((c) => c.titulo)).toEqual(
      expect.arrayContaining([
        'Superficie sembrada (mz)',
        'Rendimiento por manzana',
        'Costo por manzana',
        'Hectáreas sembradas',
      ]),
    );
    expect(produccion.filas[0]).toMatchObject({ deterioroPosible: '10.00' });
    expect(produccion.notas.join(' ')).toContain('Sin presupuesto: solo lo gastado (C-1).');
    expect(produccion.notas.join(' ')).toContain('Es un aviso, no una partida contable');
  });

  it('con la hectárea como unidad no repite la columna de hectáreas', async () => {
    const hectarea = unidadDeReporte(
      'hectarea',
      { metrosPorVara: 0.8359, varasCuadradasPorManzana: 10000, varasCuadradasPorCaballeria: 640000 },
      25,
    );
    const enHectareas = new ConsultarReporte({
      ...dependencias,
      parametros: { ...dependencias.parametros, unidadDeSuperficie: async () => hectarea },
    });

    const reporte = await enHectareas.ejecutar(operador, pedir('hoja-de-costo'));

    const claves = reporte.secciones[0]!.columnas.map((c) => c.clave);
    expect(claves).toContain('superficie');
    expect(claves).not.toContain('hectareas');
  });

  it('un reporte de dinero sin ver costos no se entrega', async () => {
    await expect(
      casoDeUso.ejecutar(operador, pedir('hoja-de-costo', { vista: vista({ verCostos: false }) })),
    ).rejects.toBeInstanceOf(SinPermisoDeCostos);
  });

  it('los jornales sin ver costos salen sin sus columnas de dinero ni totales', async () => {
    const reporte = await casoDeUso.ejecutar(operador, pedir('jornales', { vista: vista({ verCostos: false }) }));

    expect(reporte.columnas.map((c) => c.clave)).toEqual(['ciclo', 'parcela', 'labor', 'trabajador', 'jornales']);
    expect(reporte.filas[0]).toEqual({ ciclo: 'C-1', parcela: null, labor: null, trabajador: null, jornales: '3.00' });
    expect(reporte.totales).toBeNull();
  });

  it('avisa cuando no ve todas las bodegas o todas las cajas', async () => {
    const limitada = vista({ veTodasLasBodegas: false, veTodasLasCajas: false });

    const balance = await casoDeUso.ejecutar(operador, pedir('balance-de-produccion', { vista: limitada }));
    const completa = await casoDeUso.ejecutar(operador, pedir('balance-de-produccion'));

    expect(balance.notas).toContain('Solo incluye las bodegas que usted ve.');
    expect(balance.notas.join(' ')).not.toContain('cajas');
    expect(completa.notas.join(' ')).not.toContain('Solo incluye');
  });

  it('pasa el porcentaje configurado a los reportes que lo usan', async () => {
    pedidos.length = 0;

    await casoDeUso.ejecutar(operador, pedir('jornales-sin-igss'));
    await casoDeUso.ejecutar(operador, pedir('recibido-tras-el-cierre'));

    expect(pedidos).toEqual([
      { desde: '2026-01-01', hasta: '2026-12-15', porcentaje: '12.67' },
      { desde: '2026-01-01', hasta: '2026-12-15', porcentaje: '10' },
    ]);
  });

  it('rechaza un reporte que no existe y los períodos al revés o de más de 366 días', async () => {
    await expect(casoDeUso.ejecutar(operador, pedir('otro'))).rejects.toBeInstanceOf(RecursoNoEncontrado);
    const alReves = pedir('rendimientos', { desde: '2026-05-02', hasta: '2026-05-01' });
    const largo = pedir('rendimientos', { desde: '2025-01-01', hasta: '2026-01-03' });
    await expect(casoDeUso.ejecutar(operador, alReves)).rejects.toBeInstanceOf(RangoDeReporteInvalido);
    await expect(casoDeUso.ejecutar(operador, largo)).rejects.toBeInstanceOf(RangoDeReporteInvalido);
  });
});

describe('ExportarReporte', () => {
  it('arma el Excel con hojas del cuerpo, de las secciones y de los datos, y deja la exportación en la auditoría', async () => {
    auditadas.length = 0;

    const archivo = await new ExportarReporte(dependencias).ejecutar(operador, pedir('hoja-de-costo'));

    expect(archivo.nombre).toBe('hoja-de-costo-2026-01-01-a-2026-12-15.xlsx');
    const hojas = JSON.parse(archivo.contenido.toString()) as Array<{ nombre: string; filas: unknown[][] }>;
    expect(hojas.map((h) => h.nombre)).toEqual(['Reporte', 'Producción y rendimiento', 'Datos']);
    expect(hojas[0]?.filas.at(-1)?.[0]).toBe('Totales');
    expect(hojas[0]?.filas[0]).toEqual(['C-1', 'Maíz', 'Insumos', 10.1, 20.2, 10.1]);
    expect(auditadas).toEqual([
      expect.objectContaining({
        recurso: 'cultivos.reportes',
        accion: 'exportar',
        anterior: expect.objectContaining({ reporte: 'hoja-de-costo', filas: 2 }),
      }),
    ]);
  });

  it('sin ver costos no exporta un reporte de dinero ni deja rastro', async () => {
    auditadas.length = 0;

    await expect(
      new ExportarReporte(dependencias).ejecutar(
        operador,
        pedir('hoja-de-costo', { vista: vista({ verCostos: false }) }),
      ),
    ).rejects.toBeInstanceOf(SinPermisoDeCostos);
    expect(auditadas).toEqual([]);
  });
});
