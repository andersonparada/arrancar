import { beforeEach, describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../../core/compartido/pruebas/dobles-compartidos.js';
import { AnioSinCerrar, ReporteSinAlcanceTotal, SemestreSinCerrar } from '../../dominio/errores-de-reportes.js';
import {
  cambiarCierreEnMemoria,
  cerrarMesEnMemoria,
  escenarioDeReportes,
  VISTA_COMPLETA,
  VISTA_DE_UNA_BODEGA,
  type EscenarioDeReportes,
} from '../../pruebas/dobles-de-reportes.js';
import { ReporteDelLibroDeInventarios } from './reporte-del-libro.js';
import { BLOQUE_EN_TRANSITO, ReporteSemestral } from './reporte-semestral.js';

const operador = operadorDePrueba();
let escenario: EscenarioDeReportes;

beforeEach(() => {
  escenario = escenarioDeReportes();
});

const gruposDe = (reporte: { filas: { grupo: string | null }[] }) => [...new Set(reporte.filas.map((f) => f.grupo))];

describe('reporte semestral de la SAT', () => {
  const casoDeUso = () => new ReporteSemestral(escenario.dependencias);
  const filtros = { anio: 2026, semestre: 1 };

  it('exige ver todas las bodegas', async () => {
    await expect(casoDeUso().ejecutar(operador, filtros, VISTA_DE_UNA_BODEGA)).rejects.toThrow(ReporteSinAlcanceTotal);
  });

  it('exige el mes de corte cerrado', async () => {
    await expect(casoDeUso().ejecutar(operador, filtros, VISTA_COMPLETA)).rejects.toThrow(SemestreSinCerrar);
    cerrarMesEnMemoria(escenario.cierres, '2026-06-01');
    cambiarCierreEnMemoria(escenario.cierres, '2026-06-01', { estado: 'reabierto' });
    await expect(casoDeUso().ejecutar(operador, filtros, VISTA_COMPLETA)).rejects.toThrow(SemestreSinCerrar);
  });

  it('pone cada artículo en la clase de la SAT de su tipo y deja suministros y repuestos aparte (INV-P14)', async () => {
    cerrarMesEnMemoria(escenario.cierres, '2026-06-01', [
      { id: 'A1', tipo: 'mercaderia', cantidad: '10.0000', valor: '100.00' },
      { id: 'A2', tipo: 'empaques', cantidad: '5.0000', valor: '20.00' },
      { id: 'A3', tipo: 'materia_prima', cantidad: '1.0000', valor: '30.00' },
      { id: 'A4', tipo: 'repuestos', cantidad: '2.0000', valor: '8.00' },
    ]);

    const reporte = await casoDeUso().ejecutar(operador, filtros, VISTA_COMPLETA);

    expect(gruposDe(reporte)).toEqual(['Bienes disponibles para la venta', 'Materia prima', 'Sin clase de la SAT']);
    const totales = reporte.filas.filter((f) => f.esTotal).map((f) => f.celdas['valor']);
    expect(totales).toEqual(['100.00', '50.00', '8.00']);
  });

  it('muestra la mercadería en tránsito aparte, con la autorización y el régimen', async () => {
    cerrarMesEnMemoria(escenario.cierres, '2026-06-01');
    cambiarCierreEnMemoria(escenario.cierres, '2026-06-01', { regimenIsr: 'opcional_simplificado' });
    escenario.lecturas.enTransito = [
      {
        documento: 'A-15',
        fechaDeEmision: '2026-06-20',
        proveedor: 'Importadora',
        descripcion: 'Tarimas',
        costo: 150000n,
      },
    ];
    escenario.lecturas.autorizacion = {
      numeroDeAutorizacion: 'LIB-77',
      fechaDeAutorizacion: '2026-01-10',
      folioDesde: 1,
      folioHasta: 200,
    };

    const reporte = await casoDeUso().ejecutar(operador, filtros, VISTA_COMPLETA);

    expect(gruposDe(reporte)).toEqual([BLOQUE_EN_TRANSITO]);
    expect(reporte.filas[0]?.celdas['valor']).toBe('1500.00');
    expect(reporte.encabezado.at(-1)?.valor).toBe('LIB-77, folios 1 al 200');
    expect(reporte.avisos.some((aviso) => aviso.includes('no la obliga'))).toBe(true);
  });

  it('avisa si no hay autorización registrada y no manda costos a quien no los ve', async () => {
    cerrarMesEnMemoria(escenario.cierres, '2026-06-01', [
      { id: 'A1', tipo: 'mercaderia', cantidad: '1.0000', valor: '9.00' },
    ]);

    const reporte = await casoDeUso().ejecutar(operador, filtros, { verCostos: false, veTodasLasBodegas: true });

    expect(reporte.avisos.some((aviso) => aviso.includes('Registre la autorización'))).toBe(true);
    expect(reporte.columnas.map((c) => c.clave)).toEqual(['codigo', 'articulo', 'cantidad']);
    expect(Object.keys(reporte.filas[0]!.celdas)).not.toContain('valor');
  });
});

describe('detalle para el Libro de inventarios', () => {
  const casoDeUso = () => new ReporteDelLibroDeInventarios(escenario.dependencias);

  it('exige alcance total y el cierre de diciembre', async () => {
    const sinAlcance = casoDeUso().ejecutar(operador, { anio: 2026 }, VISTA_DE_UNA_BODEGA);
    await expect(sinAlcance).rejects.toThrow(ReporteSinAlcanceTotal);
    await expect(casoDeUso().ejecutar(operador, { anio: 2026 }, VISTA_COMPLETA)).rejects.toThrow(AnioSinCerrar);
  });

  it('lleva la apertura con los saldos iniciales, el cierre, los totales por tipo y las firmas', async () => {
    cerrarMesEnMemoria(escenario.cierres, '2026-12-01', [
      { id: 'A1', tipo: 'mercaderia', cantidad: '4.0000', valor: '40.00' },
    ]);
    escenario.lecturas.saldosIniciales = [
      { articuloCodigo: 'A1', articuloNombre: 'Uno', tipoDeInventario: 'mercaderia', cantidad: 3_0000n, valor: 3000n },
    ];

    const reporte = await casoDeUso().ejecutar(operador, { anio: 2026 }, VISTA_COMPLETA);

    expect(gruposDe(reporte)).toEqual(['Apertura (saldos iniciales)', 'Cierre al 31 de diciembre']);
    const totalesDelCierre = reporte.filas.filter((f) => f.esTotal && f.grupo === 'Cierre al 31 de diciembre');
    expect(totalesDelCierre.map((f) => f.celdas['valor'])).toEqual(['40.00', '40.00']);
    expect(reporte.firmas).toEqual(['Comerciante o representante legal', 'Contador']);
  });

  it('sin saldos iniciales del año, la apertura es el cierre del año anterior', async () => {
    cerrarMesEnMemoria(escenario.cierres, '2026-12-01');
    cerrarMesEnMemoria(escenario.cierres, '2025-12-01', [
      { id: 'A1', tipo: 'mercaderia', cantidad: '2.0000', valor: '20.00' },
    ]);

    const reporte = await casoDeUso().ejecutar(operador, { anio: 2026 }, VISTA_COMPLETA);

    expect(gruposDe(reporte)[0]).toBe('Apertura (cierre del año anterior)');
    expect(reporte.filas[0]?.celdas['valor']).toBe('20.00');
  });
});
