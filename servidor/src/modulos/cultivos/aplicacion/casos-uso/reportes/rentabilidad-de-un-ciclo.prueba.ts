import { describe, expect, it } from 'vitest';
import { UnidadDeTrabajoEnMemoria, operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { unidadDeReporte } from '../../../dominio/unidad-de-reporte.js';
import type { VistaDeReporte } from '../../dto/reporte.dto.js';
import type { ConsultasDeReportes } from '../../puertos/reportes.js';
import { NOTA_CON_FILTRO_DE_CICLO } from '../../reportes/reporte-de-rentabilidad.js';
import { ConsultarReporte, ExportarReporte, type DependenciasDeReportes } from './reportes-de-cultivos.js';

const operador = operadorDePrueba();
const unidad = unidadDeReporte(
  'manzana',
  { metrosPorVara: 0.8359, varasCuadradasPorManzana: 10000, varasCuadradasPorCaballeria: 640000 },
  25,
);
const CICLO = { id: 'ciclo-1', nombre: 'M-1 · Maíz' };

let pedidas: { consulta: string; argumento: unknown }[] = [];

/** Anota qué se le pidió; solo conoce el ciclo `ciclo-1`. */
const consultas = new Proxy({} as ConsultasDeReportes, {
  get: (_, consulta) => async (argumento: unknown) => {
    pedidas.push({ consulta: String(consulta), argumento });
    if (consulta === 'cicloDelReporte') return argumento === CICLO.id ? CICLO : null;
    return [];
  },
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

const pedir = (cambios: { cicloId?: string; vista?: VistaDeReporte; clave?: string } = {}) => {
  pedidas = [];
  return new ConsultarReporte(dependencias).ejecutar(operador, { clave: 'rentabilidad', vista: vista(), ...cambios });
};

const filtroDe = (consulta: string) => pedidas.find((pedida) => pedida.consulta === consulta)?.argumento;

describe('la rentabilidad de un solo ciclo', () => {
  it('sin elegir ciclo es la de siempre, con lo que sigue sin asignar', async () => {
    const reporte = await pedir();

    expect(reporte.ciclo).toBeUndefined();
    expect(reporte.secciones.map((s) => s.clave)).toEqual(['por-parcela', 'sin-asignar']);
    expect(reporte.notas).not.toContain(NOTA_CON_FILTRO_DE_CICLO);
  });

  it('con ciclo, todas las lecturas son de él y en lugar de lo sin asignar va la nota', async () => {
    const reporte = await pedir({ cicloId: CICLO.id });

    expect(reporte.ciclo).toEqual(CICLO);
    for (const consulta of ['rentabilidad', 'rentabilidadPorParcela', 'laboresDelDia']) {
      expect(filtroDe(consulta)).toMatchObject({ cicloId: CICLO.id });
    }
    expect(filtroDe('lineasSinAsignar')).toBeUndefined();
    expect(reporte.secciones.map((s) => s.clave)).toEqual(['por-parcela']);
    expect(reporte.notas).toContain(NOTA_CON_FILTRO_DE_CICLO);
  });

  it('con Libro de compras y Bancos apagados no los nombra ni con la nota', async () => {
    const apagados = vista({ libro: 'modulo_apagado', bancos: 'modulo_apagado' });

    const reporte = await pedir({ cicloId: CICLO.id, vista: apagados });

    expect(reporte.notas).not.toContain(NOTA_CON_FILTRO_DE_CICLO);
  });

  it('pone delante del dinero lo cosechado y su costo por unidad', async () => {
    const [porParcela] = (await pedir()).secciones;

    expect(porParcela!.columnas.slice(0, 4).map((c) => c.clave)).toEqual([
      'ciclo',
      'parcela',
      'cosechado',
      'costoPorUnidad',
    ]);
  });

  it('el Excel dice de qué ciclo es', async () => {
    const archivo = await new ExportarReporte(dependencias).ejecutar(operador, {
      clave: 'rentabilidad',
      cicloId: CICLO.id,
      vista: vista(),
    });

    expect(archivo.contenido.toString()).toContain('["Ciclo","M-1 · Maíz"]');
  });

  it('un ciclo que el usuario no ve no existe', async () => {
    await expect(pedir({ cicloId: 'ajeno' })).rejects.toMatchObject({ codigo: 'no_encontrado' });
  });

  it('los demás reportes no lo admiten: el filtro se ignora', async () => {
    const reporte = await pedir({ cicloId: 'ajeno', clave: 'jornales' });

    expect(reporte.ciclo).toBeUndefined();
  });
});

describe('la cuota mínima del IGSS sin repartir', () => {
  it('se avisa cuando Planilla la tiene en las cuentas y no con cero', async () => {
    const conCuota = {
      ...dependencias,
      manoDeObra: { faltaPorSumar: async () => false, cuotaMinimaSinRepartir: async () => 36560 },
    };
    const pedido = { clave: 'rentabilidad', vista: vista() };

    const reporte = await new ConsultarReporte(conCuota).ejecutar(operador, pedido);

    expect(reporte.notas).toContain('Cuota mínima del IGSS sin repartir: Q365.60.');
    expect((await pedir()).notas.join()).not.toContain('Cuota mínima');
  });

  it('a quien no puede ver los montos de Planilla solo se le dice que falta repartirla', async () => {
    const sinMontos = {
      ...dependencias,
      manoDeObra: { faltaPorSumar: async () => false, cuotaMinimaSinRepartir: async () => null },
    };

    const reporte = await new ConsultarReporte(sinMontos).ejecutar(operador, { clave: 'rentabilidad', vista: vista() });

    expect(reporte.notas).toContain('Falta repartir la cuota mínima del IGSS entre las siembras.');
    expect(reporte.notas.join()).not.toMatch(/Cuota mínima del IGSS sin repartir: Q/);
  });
});

describe('la mano de obra que llegó con la siembra ya cerrada', () => {
  const conVariacion = (siembras: { ciclo: string; centavos: number }[]) => {
    const propias = new Proxy(consultas, {
      get: (reales, consulta) =>
        consulta === 'manoDeObraEnVariacion' ? async () => siembras : Reflect.get(reales, consulta),
    });
    const pedido = { clave: 'rentabilidad', vista: vista() };
    return new ConsultarReporte({ ...dependencias, consultas: propias }).ejecutar(operador, pedido);
  };

  it('se dice cuánto no está restado en el margen y de qué siembras', async () => {
    const { notas } = await conVariacion([
      { ciclo: 'Tabaco 2026', centavos: 300000 },
      { ciclo: 'Maíz 2026', centavos: 5000 },
    ]);

    expect(notas).toContain(
      'Mano de obra que llegó con la siembra ya cerrada y no está restada en el margen: Q3,050.00 (Tabaco 2026, Maíz 2026).',
    );
  });

  it('lo anulado que sigue en el costo se dice al revés', async () => {
    const { notas } = await conVariacion([{ ciclo: 'Tabaco 2026', centavos: -12050 }]);

    expect(notas).toContain(
      'Mano de obra anulada con la siembra ya cerrada que sigue restada en el margen: Q120.50 (Tabaco 2026).',
    );
  });

  it('sin nada en variación no hay nota', async () => {
    expect((await pedir()).notas.join()).not.toContain('siembra ya cerrada');
  });
});
