import { describe, expect, it } from 'vitest';
import { UnidadDeTrabajoEnMemoria, operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { unidadDeReporte } from '../../../dominio/unidad-de-reporte.js';
import type { FilaDeReporte, VistaDeReporte } from '../../dto/reporte.dto.js';
import type { ConsultasDeReportes } from '../../puertos/reportes.js';
import { CATALOGO_DE_REPORTES } from '../../reportes/catalogo-de-reportes.js';
import { ConsultarReporte, ExportarReporte, type DependenciasDeReportes } from './reportes-de-cultivos.js';

const operador = operadorDePrueba();
const unidad = unidadDeReporte(
  'manzana',
  { metrosPorVara: 0.8359, varasCuadradasPorManzana: 10000, varasCuadradasPorCaballeria: 640000 },
  25,
);

const filasDe: Partial<Record<keyof ConsultasDeReportes, FilaDeReporte[]>> = {
  rentabilidadPorParcela: [
    { ciclo: 'C-1', parcela: 'P-1', ingresos: '10.10', margen: '-1.00', superficie: '1.0', costoNeto: '5.00' },
    { ciclo: 'C-1', parcela: 'P-2', ingresos: null, margen: null, superficie: '1.0', costoNeto: '0.05' },
  ],
  otrasSalidasDeInsumos: [{ mes: '2026-05-01', articulo: 'Urea', cantidad: '2.0000', costo: '12.50' }],
  lineasSinAsignar: [
    { origen: 'Bancos', porAsignar: '100.00' },
    { origen: 'Bancos', porAsignar: '-30.00' },
  ],
};

/** Cada consulta del puerto devuelve sus filas de la tabla de arriba o ninguna. */
const consultas = new Proxy({} as ConsultasDeReportes, {
  get: (_, nombre) => async () => filasDe[nombre as keyof ConsultasDeReportes] ?? [],
});

const dependencias: DependenciasDeReportes = {
  unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
  reloj: { hoy: async () => '2026-12-15' },
  auditoria: { registrar: async () => undefined },
  consultas,
  parametros: {
    cuotaParaEstimar: async () => '12.67',
    umbralDeSubproducto: async () => '10',
    tasaDeIva: async () => '12',
    pideLaParcela: async () => true,
    avisarProduccionTrasPerdida: async () => true,
    unidadDeSuperficie: async () => unidad,
  },
  manoDeObra: { faltaPorSumar: async () => false },
  empresa: { datos: async () => ({ nombre: 'Finca', nit: null }) },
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

const consultar = (clave: string, cambios: Partial<VistaDeReporte> = {}) =>
  new ConsultarReporte(dependencias).ejecutar(operador, { clave, vista: vista(cambios) });

const seccion = async (clave: string, de: string, cambios: Partial<VistaDeReporte> = {}) =>
  (await consultar(clave, cambios)).secciones.find((s) => s.clave === de)!;

describe('los totales de las secciones de dinero', () => {
  it('por parcela suman el dinero, también con celdas vacías de «Sin cosecha», y no la superficie', async () => {
    const porParcela = await seccion('rentabilidad', 'por-parcela');

    expect(porParcela.totales).toMatchObject({ ingresos: '10.10', margen: '-1.00', costoNeto: '5.05' });
    expect(porParcela.totales).not.toHaveProperty('superficie');
    expect(porParcela.totales).not.toHaveProperty('cosechado');
    expect(porParcela.totales).not.toHaveProperty('costoPorUnidad');
  });

  it('las otras salidas de insumos totalizan el costo solo con costos, y nunca la cantidad', async () => {
    const conCostos = await seccion('conciliacion-de-insumos', 'otras-salidas-de-insumos');
    const sinCostos = await seccion('conciliacion-de-insumos', 'otras-salidas-de-insumos', { verCostos: false });

    expect(conCostos.totales).toEqual({ costo: '12.50' });
    expect(sinCostos.totales).toBeNull();
  });

  it('las líneas sin asignar suman con su signo; sin ver Bancos el rótulo dice que es lo que usted ve', async () => {
    for (const clave of ['rentabilidad', 'cultivos-en-proceso']) {
      const completa = await seccion(clave, 'sin-asignar');
      const sinBancos = await seccion(clave, 'sin-asignar', { bancos: 'sin_permiso' });

      expect(completa.totales, clave).toEqual({ porAsignar: '70.00' });
      expect(completa.rotuloDeTotales).toBeUndefined();
      expect(sinBancos.rotuloDeTotales).toBe('Total de lo que usted ve');
    }
  });

  it('con el Libro de compras y Bancos apagados no hay sección de líneas sin asignar', async () => {
    for (const clave of ['rentabilidad', 'cultivos-en-proceso']) {
      const reporte = await consultar(clave, { libro: 'modulo_apagado', bancos: 'modulo_apagado' });

      expect(reporte.secciones.map((s) => s.clave)).not.toContain('sin-asignar');
    }
  });

  it('una sección sin filas no lleva total', async () => {
    expect((await seccion('cultivos-en-proceso', 'bolsas')).totales).toBeNull();
  });

  it('el Excel de las tres secciones lleva su fila de total', async () => {
    const exportar = async (clave: string, cambios: Partial<VistaDeReporte> = {}) => {
      const archivo = await new ExportarReporte(dependencias).ejecutar(operador, { clave, vista: vista(cambios) });
      const hojas = JSON.parse(archivo.contenido.toString()) as Array<{ nombre: string; filas: unknown[][] }>;
      return (nombre: string) => hojas.find((h) => h.nombre.startsWith(nombre))!.filas;
    };
    const rentabilidad = await exportar('rentabilidad', { libro: 'sin_permiso' });
    const insumos = await exportar('conciliacion-de-insumos');

    expect(rentabilidad('Rentabilidad por parcela').find((f) => f[0] === 'Totales')).toContain(10.1);
    expect(rentabilidad('Líneas del período').find((f) => f[0] === 'Total de lo que usted ve')).toContain(70);
    expect(insumos('Otras salidas').find((f) => f[0] === 'Totales')).toContain(12.5);
  });
});

describe('las notas de los reportes', () => {
  it('no citan números de norma ni de ley', async () => {
    const citas = /NIIF|NIC |LAT |art\. |\bAG \d|Decreto|\b\d{1,2}\.\d{1,2}\b/;

    for (const { clave } of CATALOGO_DE_REPORTES) {
      const reporte = await consultar(clave);
      const notas = [...reporte.notas, ...reporte.secciones.flatMap((s) => s.notas)];
      expect(
        notas.filter((nota) => citas.test(nota)),
        clave,
      ).toEqual([]);
    }
  });
});
