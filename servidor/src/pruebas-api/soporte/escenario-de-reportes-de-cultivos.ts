import { expect } from 'vitest';
import { crearArticuloDe, crearReferencias } from '../cultivos.soporte.js';
import type { ReferenciasDeArticulo } from '../inventarios.soporte.js';
import type { ClienteApi } from './cliente-api.js';
import type { usarEntornoApi } from './entorno-api.js';
import {
  RUTA_DE_CICLOS,
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  cuerpoDeCiclo,
  type EscenarioDeSiembras,
} from './escenario-de-ciclos.js';
import { crearBodega, entrada } from './escenario-de-kardex.js';

export const RUTA_DE_REPORTES = '/api/cultivos/reportes';
export const PERIODO_DE_REPORTES = 'desde=2026-01-01&hasta=2026-12-31';

/** Lo que los reportes de campo y de costos necesitan: dos ciclos de maíz con costos, una labor, una pérdida y una cosecha. */
export interface EscenarioDeReportes {
  e: EscenarioDeSiembras;
  propietario: ClienteApi;
  bodegaId: string;
  insumoId: string;
  cicloA: string;
  cicloB: string;
  labor: { costoDeJornales: string; cargaLaboral: string };
  perdida: { monto: string };
}

export interface ReporteLeido {
  filas: Array<Record<string, string | null>>;
  totales: Record<string, string> | null;
  columnas: Array<{ clave: string }>;
  secciones: Array<{
    clave: string;
    filas: Array<Record<string, string | null>>;
    notas: string[];
    totales: Record<string, string | null> | null;
    rotuloDeTotales?: string;
    subtotales?: { por: string; filas: Record<string, string | null>[] };
  }>;
  notas: string[];
}

/** Pide un reporte de §13 del período de la prueba y exige que responda 200. */
export async function leerReporte(clave: string, cliente: ClienteApi): Promise<ReporteLeido> {
  const respuesta = await cliente.get(`${RUTA_DE_REPORTES}/${clave}?${PERIODO_DE_REPORTES}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo as ReporteLeido;
}

type Entorno = ReturnType<typeof usarEntornoApi>;
type Base = Pick<EscenarioDeReportes, 'e' | 'propietario' | 'bodegaId' | 'insumoId'> & {
  rubroDeInsumos: string;
  referencias: ReferenciasDeArticulo;
};

async function nuevoCiclo({ e, propietario }: Base, codigo: string): Promise<{ cicloId: string; parcelaId: string }> {
  const parcelaId = await crearParcelaSembrable(e, { codigo: `P-${codigo}`, uso: 'cultivo_anual' });
  const creado = await propietario.post(RUTA_DE_CICLOS, cuerpoDeCiclo(e, parcelaId, { codigo }));
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return { cicloId: creado.cuerpo.id as string, parcelaId };
}

async function aplicar(base: Base, ciclo: { cicloId: string; fecha: string }): Promise<void> {
  const aplicada = await base.propietario.post('/api/cultivos/aplicaciones', {
    cicloId: ciclo.cicloId,
    fecha: ciclo.fecha,
    bodegaId: base.bodegaId,
    rubroId: base.rubroDeInsumos,
    aplicador: 'Juan Aplicador',
    renglones: [{ articuloId: base.insumoId, cantidad: '10' }],
  });
  expect(aplicada.estado, JSON.stringify(aplicada.cuerpo)).toBe(201);
}

async function registrarLabor({ propietario }: Base, cicloId: string, tipoId: string) {
  const ana = await propietario.post('/api/cultivos/jornaleros', { nombre: 'Ana Pérez', afiliadoIgss: true });
  const creada = await propietario.post('/api/cultivos/labores', {
    ...{ cicloId, fecha: '2026-05-12', tipoDeLaborId: tipoId, jornales: '3' },
    trabajadores: [
      { jornaleroId: ana.cuerpo.id, jornales: '2' },
      { nombre: 'Luis', jornales: '1' },
    ],
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return creada.cuerpo as EscenarioDeReportes['labor'];
}

async function articuloDeMaiz({ e, propietario, referencias }: Base): Promise<string> {
  const maizId = await crearArticuloDe(e.cuenta, referencias, {
    tipoDeInventario: 'producto_terminado',
    manejaLotes: true,
  });
  const productos = await propietario.put(`/api/cultivos/cultivos/${e.anualId}/productos`, {
    productos: [{ articuloId: maizId, papel: 'principal', cuentaEnProduccion: true }],
  });
  expect(productos.estado, JSON.stringify(productos.cuerpo)).toBe(200);
  return maizId;
}

async function perderYCosechar(base: Base, ciclo: { cicloId: string; parcelaId: string }) {
  const { propietario, bodegaId } = base;
  const perdio = await propietario.post('/api/cultivos/perdidas', {
    ...{ cicloId: ciclo.cicloId, fecha: '2026-09-15', causa: 'granizo', soporte: 'ninguno', porcentaje: '25' },
    parcelas: [{ parcelaId: ciclo.parcelaId, superficieM2: '1000' }],
  });
  expect(perdio.estado, JSON.stringify(perdio.cuerpo)).toBe(201);
  const cosecha = await propietario.post('/api/cultivos/cosechas', {
    ...{ cicloId: ciclo.cicloId, fecha: '2026-09-20', bodegaId },
    renglones: [{ articuloId: await articuloDeMaiz(base), cantidad: '50', metodoDeMedicion: 'bascula' }],
  });
  expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);
  return perdio.cuerpo as EscenarioDeReportes['perdida'];
}

async function configurarJornales(entorno: Entorno): Promise<void> {
  const valores = {
    tarifa_diaria: 100,
    bonificacion_diaria: 8.22,
    factor_de_prestaciones: 30.55,
    factor_de_cuotas_patronales: 12.67,
  };
  for (const [variable, valor] of Object.entries(valores)) {
    const r = await entorno.soporte.put(`/api/configuracion/cultivos.jornales.${variable}`, {
      nivel: 'empresa',
      valor,
    });
    expect(r.estado, JSON.stringify(r.cuerpo)).toBe(204);
  }
}

/**
 * La cuenta del escenario: ciclo `RP-1` con presupuesto, insumos (Q20.00), una labor con Ana (en el IGSS) y Luis (sin
 * IGSS), una pérdida del 25 % sin acta y una cosecha de 50; y ciclo `RP-2` solo con insumos (Q20.00).
 */
export async function armarEscenarioDeReportes(
  entorno: Entorno,
  usuario: string,
  modulosAdemas: string[] = [],
): Promise<EscenarioDeReportes> {
  const e = await armarEscenarioDeSiembras(entorno, usuario, modulosAdemas);
  const propietario = e.cuenta.propietario;
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
  await configurarJornales(entorno);
  const bodegaId = await crearBodega(propietario);
  const referencias = await crearReferencias(propietario);
  const insumoId = await crearArticuloDe(e.cuenta, referencias, {
    tipoDeInventario: 'materia_prima',
  });
  await entrada(propietario, {
    bodegaId,
    fecha: '2026-03-01',
    renglones: [{ articuloId: insumoId, cantidad: '100', costoTotal: '200.00' }],
  });
  const rubro = (nombre: string) => propietario.post('/api/cultivos/rubros', { nombre, orden: 1, activo: true });
  const rubroDeInsumos = (await rubro('Insumos')).cuerpo.id as string;
  const base: Base = { e, propietario, bodegaId, insumoId, rubroDeInsumos, referencias };
  const tipo = await propietario.post('/api/cultivos/tipos-de-labor', {
    ...{ nombre: 'Chapeo', rubroId: (await rubro('Mano de obra')).cuerpo.id, aplicaInsumos: false },
    ...{ esCosecha: false, esTransformacion: false, activo: true },
  });
  const a = await nuevoCiclo(base, 'RP-1');
  const presupuesto = await propietario.post(`${RUTA_DE_CICLOS}/${a.cicloId}/presupuesto`, {
    ...{ rubroId: rubroDeInsumos, concepto: 'Fertilizante', mes: '2026-05-01' },
    ...{ cantidad: '10', unidad: 'qq', costoUnitario: '3.00' },
  });
  expect(presupuesto.estado, JSON.stringify(presupuesto.cuerpo)).toBe(201);
  await aplicar(base, { cicloId: a.cicloId, fecha: '2026-05-10' });
  const labor = await registrarLabor(base, a.cicloId, tipo.cuerpo.id as string);
  const perdida = await perderYCosechar(base, a);
  const b = await nuevoCiclo(base, 'RP-2');
  await aplicar(base, { cicloId: b.cicloId, fecha: '2026-06-10' });
  return { e, propietario, bodegaId, insumoId, cicloA: a.cicloId, cicloB: b.cicloId, labor, perdida };
}
