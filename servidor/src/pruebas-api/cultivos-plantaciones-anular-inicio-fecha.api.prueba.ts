/**
 * CU-8, revisión del inicio de producción: anular el inicio dice que ese inicio no ocurrió, así que la fila contraria de
 * `traslado_a_activo` lleva la fecha del inicio y no la de hoy (corte de período). Iniciar en el mes M y anular después deja,
 * al último día de M, todo el costo acumulado en la formación y nada en el activo.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import type { ReferenciasDeArticulo } from './inventarios.soporte.js';
import type { ReporteLeido } from './soporte/escenario-de-reportes-de-cultivos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import {
  armarEscenarioDeAsignaciones,
  propietarioDe,
  type EscenarioDeAsignaciones,
} from './soporte/escenario-de-asignaciones.js';
import { RUTA_DE_CICLOS, RUTA_DE_PLANTACIONES, crearParcelaSembrable } from './soporte/escenario-de-ciclos.js';
import { crearBodega, entrada } from './soporte/escenario-de-kardex.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';

const ULTIMO_DIA_DE_M = '2026-09-30';
const entorno = usarEntornoApi();
let e: EscenarioDeAsignaciones;
let referencias: ReferenciasDeArticulo;
let bodegaId = '';

const propietario = () => propietarioDe(e);

interface Fila {
  origen: string;
  fecha: string;
  monto: string;
  esReversa: boolean;
}

/** Una formación con Q20.00 de insumos aplicados el 10 de mayo y el inicio de producción el 10 de septiembre. */
async function formacionEnProduccion(): Promise<{ plantacionId: string; cicloId: string }> {
  const localidadId = await crearLocalidadDePrueba(propietario(), 'AIF-1');
  const escenario = { ...e.siembras, localidadId };
  const parcelaId = await crearParcelaSembrable(escenario, { codigo: 'AIF-P', uso: 'cultivo_permanente' });
  const creada = await propietario().post(RUTA_DE_PLANTACIONES, {
    ...{ codigo: 'AIF-PL', localidadId, cultivoId: e.siembras.permanenteId, fechaDeSiembra: '2026-03-01' },
    plantas: 1000,
    parcelas: [{ parcelaId, cantidad: '0.5', unidad: 'manzana' }],
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  const insumoId = await crearArticuloDe(e.siembras.cuenta, referencias, { tipoDeInventario: 'materia_prima' });
  await entrada(propietario(), {
    ...{ bodegaId, fecha: '2026-03-01' },
    renglones: [{ articuloId: insumoId, cantidad: '100', costoTotal: '200.00' }],
  });
  const cicloId = creada.cuerpo.cicloDeFormacionId as string;
  await propietario().post('/api/cultivos/aplicaciones', {
    ...{ cicloId, fecha: '2026-05-10', bodegaId, rubroId: e.rubroId },
    renglones: [{ articuloId: insumoId, cantidad: '10' }],
  });
  const iniciada = await propietario().post(`${RUTA_DE_PLANTACIONES}/${creada.cuerpo.id}/iniciar-produccion`, {
    fecha: '2026-09-10',
  });
  expect(iniciada.estado, JSON.stringify(iniciada.cuerpo)).toBe(200);
  return { plantacionId: creada.cuerpo.id as string, cicloId };
}

const centavos = (filas: Fila[]) => Math.round(filas.reduce((suma, fila) => suma + Number(fila.monto), 0) * 100);

beforeAll(async () => {
  instalarDestinoFalso();
  e = await armarEscenarioDeAsignaciones(entorno, 'anularinicio', ['bancos', 'activos-fijos']);
  referencias = await crearReferencias(propietario());
  bodegaId = await crearBodega(propietario());
});

describe('anular el inicio de producción', () => {
  it('la reversa lleva la fecha del inicio: al último día de M el costo sigue en la formación y no hay traslado', async () => {
    const { plantacionId, cicloId } = await formacionEnProduccion();
    const hoja = await propietario().get('/api/cultivos/reportes/hoja-de-costo?desde=2026-01-01&hasta=2026-12-31');
    const produccion = (hoja.cuerpo as ReporteLeido).secciones.find((s) => s.clave === 'produccion')!;
    expect(produccion.filas).toEqual([expect.objectContaining({ deterioroPosible: null })]);
    expect(produccion.notas.join(' ')).toContain('Ya trasladados a Activos fijos');

    const deshecho = await propietario().post(`${RUTA_DE_PLANTACIONES}/${plantacionId}/anular-inicio`, {
      motivo: 'Fue un error',
    });

    expect(deshecho.estado, JSON.stringify(deshecho.cuerpo)).toBe(200);
    const filas = (await propietario().get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo.filas as Fila[];
    const reversa = filas.find((fila) => fila.origen === 'traslado_a_activo' && fila.esReversa);
    expect(reversa?.fecha).toBe('2026-09-10');
    const alCorte = filas.filter((fila) => fila.fecha <= ULTIMO_DIA_DE_M);
    expect(centavos(alCorte)).toBe(2000);
    expect(centavos(alCorte.filter((fila) => fila.origen === 'traslado_a_activo'))).toBe(0);
  });
});
