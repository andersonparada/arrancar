/** CU-10: quién ve cada reporte de §13 (costos, permisos, localidades) y la exportación a Excel. */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import {
  PERIODO_DE_REPORTES as PERIODO,
  RUTA_DE_REPORTES as RUTA,
  armarEscenarioDeReportes,
  leerReporte,
  type EscenarioDeReportes,
} from './soporte/escenario-de-reportes-de-cultivos.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let x: EscenarioDeReportes;
let propietario: ClienteApi;

const reporte = leerReporte;

beforeAll(async () => {
  x = await armarEscenarioDeReportes(entorno, 'propietarioreportesvistos', ['cuentas-por-cobrar']);
  propietario = x.propietario;
});

describe('quién los ve', () => {
  const DE_DINERO = [
    'hoja-de-costo',
    'movimiento-de-activos-biologicos',
    'cultivos-en-proceso',
    'perdidas-con-soporte',
  ];
  const TODOS = [
    ...DE_DINERO,
    'conciliacion-de-insumos',
    'jornales',
    'jornales-sin-igss',
    'rentabilidad',
    'rendimientos',
    'registro-de-aplicaciones',
    'balance-de-produccion',
    'salidas-de-cosecha-sin-documento',
    'recibido-tras-el-cierre',
  ];
  let sinCostos: ClienteApi;
  let sinPermiso: ClienteApi;
  let deUnaLocalidad: ClienteApi;

  beforeAll(async () => {
    const usuario = (nombres: string, permisos: string[]) =>
      crearUsuarioConPermisos(entorno, x.e.cuenta, { nombres, apellidos: 'Reportes', permisos });
    sinCostos = await usuario('Sincostos', ['cultivos.reportes.ver', 'cultivos.reportes.exportar']);
    sinPermiso = await usuario('Sinpermiso', ['cultivos.ciclos.ver', 'cultivos.costos.ver']);
    deUnaLocalidad = await usuario('Unalocalidad', [
      'cultivos.reportes.ver',
      'cultivos.costos.ver',
      'empresas.localidades.ver',
      'empresas.localidades.crear',
      'empresas.tipos-de-localidad.ver',
    ]);
    await crearLocalidadDePrueba(deUnaLocalidad, 'REP-UNA');
  });

  it('sin costos.ver los reportes de dinero dan 403 y los de jornales salen sin dinero', async () => {
    for (const clave of [...DE_DINERO, 'jornales-sin-igss', 'rentabilidad', 'recibido-tras-el-cierre']) {
      const respuesta = await sinCostos.get(`${RUTA}/${clave}?${PERIODO}`);
      expect(respuesta.estado, clave).toBe(403);
      expect(respuesta.cuerpo.error.codigo).toBe('sin_permiso_de_costos');
      expect((await sinCostos.get(`${RUTA}/${clave}/exportar?${PERIODO}`)).estado, clave).toBe(403);
    }
    const jornales = await reporte('jornales', sinCostos);
    expect(jornales.columnas.map((c) => c.clave)).toEqual(['ciclo', 'parcela', 'labor', 'trabajador', 'jornales']);
    expect(jornales.totales).toBeNull();
    expect(jornales.columnas.map((c) => c.clave)).not.toContain('devengado');
  });

  it('sin cultivos.reportes.ver o .exportar, y con una clave que no existe, no entra nadie', async () => {
    for (const clave of TODOS) {
      expect((await sinPermiso.get(`${RUTA}/${clave}?${PERIODO}`)).estado, clave).toBe(403);
    }
    const sinExportar = await deUnaLocalidad.get(`${RUTA}/jornales/exportar?${PERIODO}`);
    expect(sinExportar.estado).toBe(403);
    expect((await propietario.get(`${RUTA}/no-existe?${PERIODO}`)).estado).toBe(404);
  });

  it('quien solo ve una localidad no recibe filas de las demás en ningún reporte', async () => {
    for (const clave of TODOS) {
      const visto = await reporte(clave, deUnaLocalidad);
      const texto = JSON.stringify({ filas: visto.filas, secciones: visto.secciones.map((s) => s.filas) });
      expect(texto, clave).not.toMatch(/RP-[12]|Luis|Juan Aplicador/);
    }
    const proceso = await reporte('cultivos-en-proceso', deUnaLocalidad);
    expect(proceso.filas).toEqual([]);
    expect((await reporte('balance-de-produccion', deUnaLocalidad)).notas).toContain(
      'Solo incluye las bodegas que usted ve.',
    );
    expect((await reporte('rentabilidad', deUnaLocalidad)).notas).toContain(
      'Solo incluye las ventas de las cajas que usted ve.',
    );
    expect((await reporte('rentabilidad', propietario)).notas.join(' ')).not.toContain('Solo incluye');
  });

  it('el rango de fechas al revés o de más de un año se rechaza', async () => {
    const alReves = await propietario.get(`${RUTA}/jornales?desde=2026-02-01&hasta=2026-01-01`);
    const largo = await propietario.get(`${RUTA}/jornales?desde=2025-01-01&hasta=2026-12-31`);

    expect([alReves.estado, largo.estado]).toEqual([400, 400]);
    expect(alReves.cuerpo.error.codigo).toBe('rango_de_reporte_invalido');
  });
});

describe('exportar', () => {
  it('entrega un Excel y deja la exportación en la auditoría de la empresa', async () => {
    const respuesta = await propietario.get(`${RUTA}/hoja-de-costo/exportar?${PERIODO}`);

    expect(respuesta.estado).toBe(200);
    expect(String(respuesta.cabeceras['content-type'])).toContain('spreadsheetml');
    expect(String(respuesta.cabeceras['content-disposition'])).toContain('hoja-de-costo-2026-01-01-a-2026-12-31.xlsx');
    expect(String(respuesta.cabeceras['cache-control'])).toContain('no-store');
    expect(Buffer.from(respuesta.cuerpo).subarray(0, 2).toString()).toBe('PK');
    const auditadas = await comoPropietario(
      `select 1 from core.auditoria where recurso = 'cultivos.reportes' and accion = 'exportar' and empresa_id = $1`,
      [x.e.cuenta.empresaId],
    );
    expect(auditadas.length).toBeGreaterThan(0);
  });
});
