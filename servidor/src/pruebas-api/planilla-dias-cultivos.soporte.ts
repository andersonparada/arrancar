import { expect } from 'vitest';
import { MODULOS_DE_CULTIVOS, crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import * as dias from './planilla-dias.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { EntornoApi } from './soporte/entorno-api.js';
import { crearBodega, entrada } from './soporte/escenario-de-kardex.js';
import {
  RUTA_DE_CICLOS,
  RUTA_DE_PLANTACIONES,
  crearParcelaSembrable,
  cuerpoDeCiclo,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';
import { tipoDeParcelaDePrueba } from './soporte/escenario-de-parcelas.js';

/** Desde esta fecha las labores de las siembras se anotan en El día de la cuadrilla. */
export const DESDE = '2026-05-04';

const CLAVES = ['cultivos.jornales.origen', 'cultivos.jornales.origen_desde'];

export const quitarElOrigen = () => comoPropietario(`delete from core.configuraciones where clave = any($1)`, [CLAVES]);

/** Lo que soporte fija en la empresa para que las siembras tomen los jornales de Planilla. */
export async function jornalesDePlanilla({ cuentaId, empresaId }: dias.EscenarioDelDia['cuenta']): Promise<void> {
  await quitarElOrigen();
  for (const [clave, valor] of [
    [CLAVES[0], 'planilla'],
    [CLAVES[1], DESDE],
  ]) {
    await comoPropietario(
      `insert into core.configuraciones (nivel, cuenta_id, empresa_id, clave, valor)
       values ('empresa', $1, $2, $3, to_jsonb($4::text))`,
      [cuentaId, empresaId, clave, valor],
    );
  }
}

export interface EscenarioConSiembra extends dias.EscenarioDelDia {
  cuadrillaId: string;
  tipoId: string;
  /** La forma por día de la labor «Deshije», enlazada con Cultivos. */
  deshije: string;
  cicloId: string;
  lotes: string[];
}

async function crear(cuenta: dias.EscenarioDelDia['cuenta'], ruta: string, cuerpo: unknown): Promise<string> {
  const creado = await cuenta.propietario.post(ruta, cuerpo);
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return creado.cuerpo.id as string;
}

async function siembra({ cuenta, escenario }: dias.EscenarioDelDia) {
  const base = {
    cuenta,
    localidadId: escenario.localidadId,
    tipoId: await tipoDeParcelaDePrueba(cuenta.propietario),
    anualId: await crear(cuenta, '/api/cultivos/cultivos', {
      nombre: 'Maíz',
      clase: 'anual',
      diasDeCiclo: 120,
      activo: true,
    }),
    permanenteId: '',
  } satisfies EscenarioDeSiembras;
  const lotes = [
    await crearParcelaSembrable(base, { codigo: 'L-1', uso: 'cultivo_anual' }),
    await crearParcelaSembrable(base, { codigo: 'L-2', uso: 'cultivo_anual' }),
  ];
  const parcelas = lotes.map((parcelaId) => ({ parcelaId, cantidad: '0.5', unidad: 'manzana' }));
  const cicloId = await crear(cuenta, RUTA_DE_CICLOS, cuerpoDeCiclo(base, lotes[0]!, { parcelas }));
  return { cicloId, lotes };
}

/** Una plantación en formación en la finca del día, con su lote. */
export async function nuevaPlantacion({ cuenta, escenario }: dias.EscenarioDelDia) {
  const base = {
    cuenta,
    localidadId: escenario.localidadId,
    tipoId: await tipoDeParcelaDePrueba(cuenta.propietario),
  };
  const parcelaId = await crearParcelaSembrable(base as EscenarioDeSiembras, {
    codigo: 'P-1',
    uso: 'cultivo_permanente',
  });
  const cultivo = {
    nombre: 'Café',
    clase: 'permanente',
    tratamientoDeSiembra: 'plantacion',
    mesesDeFormacion: 30,
    activo: true,
  };
  const creada = await cuenta.propietario.post(RUTA_DE_PLANTACIONES, {
    codigo: 'PL-1',
    localidadId: escenario.localidadId,
    cultivoId: await crear(cuenta, '/api/cultivos/cultivos', cultivo),
    fechaDeSiembra: '2026-03-01',
    plantas: 1000,
    parcelas: [{ parcelaId, cantidad: '0.5', unidad: 'manzana' }],
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return { id: creada.cuerpo.id as string, cicloId: creada.cuerpo.cicloDeFormacionId as string };
}

/** Un tipo de labor de Cultivos, traído a Planilla como labor enlazada. */
async function enlazarDeshije({ cuenta }: dias.EscenarioDelDia) {
  const rubroId = await crear(cuenta, '/api/cultivos/rubros', { nombre: 'Mano de obra', orden: 1, activo: true });
  const tipoId = await crear(cuenta, '/api/cultivos/tipos-de-labor', {
    nombre: 'Deshije',
    rubroId,
    aplicaInsumos: false,
    esCosecha: false,
    esTransformacion: false,
    activo: true,
  });
  const traidas = await cuenta.propietario.post('/api/planilla/labores/traer-de-cultivos', {});
  expect(traidas.cuerpo, JSON.stringify(traidas.cuerpo)).toEqual({
    creadas: 1,
    enlazadas: 1,
    conDestino: 0,
    saltadas: [],
  });
  const { cuerpo } = await cuenta.propietario.get('/api/planilla/labores');
  const labor = cuerpo.find((l: { nombre: string }) => l.nombre === 'Deshije');
  return { tipoId, deshije: labor.formas[0].id as string };
}

export async function prepararLaSiembra(
  entorno: EntornoApi,
  usuario: string,
  modulos: string[] = [],
): Promise<EscenarioConSiembra> {
  const dia = await dias.prepararElDia(entorno, `Siembra ${usuario}`, {
    usuario,
    modulosAdemas: [...MODULOS_DE_CULTIVOS.filter((m) => m !== 'terceros'), ...modulos],
  });
  const cuadrillaId = await dias.nuevaCuadrilla(dia.cuenta, dia.escenario);
  return { ...dia, cuadrillaId, ...(await siembra(dia)), ...(await enlazarDeshije(dia)) };
}

/** El lugar de una tarjeta: un lote de la siembra, o toda ella. */
export const enLaSiembra = (cicloId: string, parcelaId?: string) => ({
  cicloId,
  lugares: parcelaId ? [{ tipo: 'parcela', id: parcelaId }] : [],
});

export const laboresDeCultivos = (empresaId: string, fecha: string) =>
  comoPropietario<Record<string, string | null>>(
    `select id, numero::text, estado, parcela_id, origen_de_jornales, jornales::text, costo_de_jornales::text, tarifa::text
       from cultivos.labores where empresa_id = $1 and fecha = $2 order by numero`,
    [empresaId, fecha],
  );

export const genteDe = (laborId: string) =>
  comoPropietario<{ trabajador_id: string; dpi: string | null; monto: string; vigente: boolean; parte: string }>(
    `select trabajador_id, dpi, monto::text, vigente, parte::text from cultivos.trabajadores_de_labor
      where labor_id = $1 order by trabajador_id, vigente`,
    [laborId],
  );

/** Una aplicación de insumos anotada con esa labor, desde una bodega con existencia. */
export async function aplicarConLaLabor(
  { cuenta, cicloId }: EscenarioConSiembra,
  { laborId, fecha }: { laborId: string; fecha: string },
): Promise<string> {
  const referencias = await crearReferencias(cuenta.propietario);
  const articuloId = await crearArticuloDe(cuenta, referencias, { tipoDeInventario: 'materia_prima' });
  const bodegaId = await crearBodega(cuenta.propietario);
  const renglones = [{ articuloId, cantidad: '100', costoTotal: '200.00' }];
  expect((await entrada(cuenta.propietario, { bodegaId, fecha: '2026-03-01', renglones })).estado).toBe(201);
  const rubroId = await crear(cuenta, '/api/cultivos/rubros', { nombre: 'Insumos', orden: 2, activo: true });
  return crear(cuenta, '/api/cultivos/aplicaciones', {
    cicloId,
    fecha,
    bodegaId,
    rubroId,
    laborId,
    renglones: [{ articuloId, cantidad: '10' }],
  });
}

export const laborDeLaAplicacion = async (aplicacionId: string) => {
  const [fila] = await comoPropietario<{ labor_id: string }>(
    'select labor_id from cultivos.aplicaciones where id = $1',
    [aplicacionId],
  );
  return fila!.labor_id;
};
