import { describe, expect, it } from 'vitest';
import type { EntradaDeAuditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { UnidadDeTrabajoEnMemoria, operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { RangoDeReporteInvalido } from '../../../dominio/errores-de-reporte.js';
import { MontosSinPermiso } from '../../../dominio/errores-de-puesto.js';
import type { ConsultasDeReportes } from '../../puertos/puertos-de-reportes.js';
import {
  ConsultarReporte,
  ExportarReporte,
  type DependenciasDeReportes,
  type SolicitudDeReporte,
} from './reportes-de-planilla.js';

const operador = operadorDePrueba();
const pedidos: unknown[] = [];
const auditadas: EntradaDeAuditoria[] = [];

const filaDelLibro = {
  neto: '1.10',
  devengado: '1.10',
  descuentos: '0.00',
  tipoDePago: 'sueldo',
  jornada: 'diurna',
  diasLaborados: '5.00',
  horasExtraordinarias: '0',
};

const consultas = {
  libroDeSalarios: async () => [filaDelLibro],
  contingenciaDePlanilla: async () => [{ aviso: 'trabajador_sin_igss', trabajadorId: 'x', monto: null }],
  recibosSinCotizar: async () => [],
  personasParaContingencia: async () => [],
  retirosAbiertos: async () => [],
  deudasDeDescuentosDeQuienSeFue: async () => [],
  isrRetenidoPorMes: async (filtro: unknown, criterio: unknown) => {
    pedidos.push({ filtro, criterio });
    return { meses: [], parcial: false, descuadre: false, sinPagar: { recibos: 0, monto: '0.00' } };
  },
} as unknown as ConsultasDeReportes;

const dependencias: DependenciasDeReportes = {
  unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
  reloj: { hoy: async () => '2026-12-15' },
  auditoria: { registrar: async (entrada) => void auditadas.push(entrada) },
  consultas,
  cuadrillas: {
    jornadas: async () => [],
    resumenPorCuadrilla: async () => [],
    personasDeCadaJornada: async () => [],
    contratistasConJornadas: async () => [],
    sinRepartir: async () => [],
  },
  politicaDelIsr: { criterio: async () => 'devengo' },
  politicaDeAnticipos: { diasPorPagarParaAvisar: async () => 3 },
  politicaDeContingencia: {
    leer: async () => ({
      diasParaPagarElFiniquito: 0,
      diasSinActividad: 30,
      diasSinDpiPorAnio: 30,
      diasParaAvisoDeRetiro: 3,
      finiquitoHabilitado: true,
      cuotasOmitidas: 'revelar',
      naturalezas: {},
    }),
  },
  cifras: { parametro: async () => ({ valor: '60' }) as never },
  empresa: { datos: async () => ({ nombre: 'Finca', nit: null }) },
  excel: { escribirVarias: async (hojas) => Buffer.from(JSON.stringify(hojas)) },
};

const solicitud = (cambios: Partial<SolicitudDeReporte> = {}): SolicitudDeReporte => ({
  clave: 'libro-de-salarios',
  vista: { verMontos: true },
  verPagos: true,
  verEmbargos: true,
  ...cambios,
});

describe('reportes de planilla', () => {
  it('sin fechas toma del primero de enero del año de hoy a hoy', async () => {
    const reporte = await new ConsultarReporte(dependencias).ejecutar(operador, solicitud());

    expect(reporte).toMatchObject({ desde: '2026-01-01', hasta: '2026-12-15' });
    expect(reporte.totales).toMatchObject({ liquido: '1.10', total: '1.10' });
  });

  it('un reporte de dinero sin ver montos se rechaza, y uno que no es todo dinero sale sin cifras', async () => {
    const consultar = new ConsultarReporte(dependencias);
    const vista = { verMontos: false };

    await expect(consultar.ejecutar(operador, solicitud({ vista }))).rejects.toBeInstanceOf(MontosSinPermiso);
    const contingencia = await consultar.ejecutar(operador, solicitud({ clave: 'contingencia-laboral', vista }));

    expect(contingencia.columnas.map((c) => c.clave)).not.toContain('monto');
  });

  it('rechaza las fechas al revés, un período de más de 366 días y un reporte que no existe', async () => {
    const consultar = new ConsultarReporte(dependencias);

    await expect(
      consultar.ejecutar(operador, solicitud({ desde: '2026-05-02', hasta: '2026-05-01' })),
    ).rejects.toBeInstanceOf(RangoDeReporteInvalido);
    await expect(
      consultar.ejecutar(operador, solicitud({ desde: '2025-01-01', hasta: '2026-01-03' })),
    ).rejects.toBeInstanceOf(RangoDeReporteInvalido);
    await expect(consultar.ejecutar(operador, solicitud({ clave: 'no-existe' }))).rejects.toBeInstanceOf(
      RecursoNoEncontrado,
    );
  });

  it('el reporte del ISR lee el criterio del mes de la configuración', async () => {
    pedidos.length = 0;

    await new ConsultarReporte(dependencias).ejecutar(operador, solicitud({ clave: 'isr-retenido-por-mes' }));

    expect(pedidos).toEqual([expect.objectContaining({ criterio: 'devengo' })]);
  });

  it('exportar da un Excel con el nombre del reporte y el período', async () => {
    const archivo = await new ExportarReporte(dependencias).ejecutar(
      operador,
      solicitud({ desde: '2026-01-01', hasta: '2026-03-31' }),
    );

    expect(archivo.nombre).toBe('libro-de-salarios-2026-01-01-a-2026-03-31.xlsx');
  });

  it('cada exportación del libro de salarios y del IGSS queda en la auditoría, y las demás no', async () => {
    auditadas.length = 0;
    const exportar = new ExportarReporte(dependencias);

    await exportar.ejecutar(operador, solicitud());
    await exportar.ejecutar(operador, solicitud({ clave: 'isr-retenido-por-mes' }));
    await new ConsultarReporte(dependencias).ejecutar(operador, solicitud());

    expect(auditadas).toHaveLength(1);
    expect(auditadas[0]).toMatchObject({
      recurso: 'planilla.reportes',
      accion: 'exportar',
      anterior: { reporte: 'libro-de-salarios', filas: 1 },
    });
  });
});
