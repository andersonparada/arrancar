/** CU-8, segunda revisión: una formación con pérdida total se cierra (deterioro del ciclo y plantación `perdida`). */
import { beforeAll, describe, expect, it } from 'vitest';
import { auditoriaDe, crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import type { ReferenciasDeArticulo } from './inventarios.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_CICLOS,
  RUTA_DE_PLANTACIONES,
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';
import { crearBodega, entrada } from './soporte/escenario-de-kardex.js';

const entorno = usarEntornoApi();
let e: EscenarioDeSiembras;
let propietario: ClienteApi;
let referencias: ReferenciasDeArticulo;
let bodegaId = '';
let contador = 0;

interface CafetalDePrueba {
  id: string;
  cicloId: string;
  parcelaId: string;
}

/** Un cafetal en formación con Q20.00 de insumos aplicados (10 de las 100 unidades que costaron Q200). */
async function cafetalConCosto(): Promise<CafetalDePrueba> {
  const parcelaId = await crearParcelaSembrable(e, { codigo: `PF-${(contador += 1)}`, uso: 'cultivo_permanente' });
  const creada = await propietario.post(RUTA_DE_PLANTACIONES, cuerpoDePlantacion(parcelaId));
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  const cicloId = creada.cuerpo.cicloDeFormacionId as string;
  const insumoId = await crearArticuloDe(e.cuenta, referencias, { tipoDeInventario: 'materia_prima' });
  await entrada(propietario, {
    bodegaId,
    fecha: '2026-03-01',
    renglones: [{ articuloId: insumoId, cantidad: '100', costoTotal: '200.00' }],
  });
  const rubro = await propietario.post('/api/cultivos/rubros', {
    nombre: `Rubro PF ${contador}`,
    orden: 1,
    activo: true,
  });
  const aplicada = await propietario.post('/api/cultivos/aplicaciones', {
    cicloId,
    fecha: '2026-05-10',
    bodegaId,
    rubroId: rubro.cuerpo.id,
    renglones: [{ articuloId: insumoId, cantidad: '10' }],
  });
  expect(aplicada.estado, JSON.stringify(aplicada.cuerpo)).toBe(201);
  return { id: creada.cuerpo.id as string, cicloId, parcelaId };
}

const cuerpoDePlantacion = (parcelaId: string) => ({
  codigo: `PLF-${contador}`,
  localidadId: e.localidadId,
  cultivoId: e.permanenteId,
  fechaDeSiembra: '2026-03-01',
  plantas: 1000,
  parcelas: [{ parcelaId, cantidad: '0.5', unidad: 'manzana' }],
});

/** Una pérdida del 60 % del costo sobre la parte `fraccion` del área sembrada del ciclo de formación. */
async function perder(cafetal: CafetalDePrueba, fraccion: number) {
  const ficha = await propietario.get(`${RUTA_DE_CICLOS}/${cafetal.cicloId}`);
  const area = Number(ficha.cuerpo.parcelas[0].areaSembradaM2);
  return propietario.post('/api/cultivos/perdidas', {
    cicloId: cafetal.cicloId,
    fecha: '2026-09-15',
    causa: 'granizo',
    parcelas: [{ parcelaId: cafetal.parcelaId, superficieM2: (area * fraccion).toFixed(2) }],
    porcentaje: '60',
    soporte: 'acta_notarial',
  });
}

const cerrar = (cicloId: string) => propietario.post(`${RUTA_DE_CICLOS}/${cicloId}/cerrar`, {});
const plantacionDe = async (id: string) => (await propietario.get(`${RUTA_DE_PLANTACIONES}/${id}`)).cuerpo;
const filasDe = async (cicloId: string) =>
  (await propietario.get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo.filas as { origen: string; monto: string }[];

beforeAll(async () => {
  e = await armarEscenarioDeSiembras(entorno, 'formacionperdida');
  propietario = e.cuenta.propietario;
  referencias = await crearReferencias(propietario);
  bodegaId = await crearBodega(propietario);
});

describe('cerrar una formación', () => {
  it('con pérdida parcial se rechaza con cierre_de_formacion', async () => {
    const cafetal = await cafetalConCosto();
    expect((await perder(cafetal, 0.5)).estado).toBe(201);

    const cierre = await cerrar(cafetal.cicloId);

    expect(cierre.estado).toBe(422);
    expect(cierre.cuerpo.error.codigo).toBe('cierre_de_formacion');
    expect((await plantacionDe(cafetal.id)).estado).toBe('en_formacion');
  });

  it('con pérdida total se cierra: el saldo va a deterioro del ciclo, la plantación queda perdida y la parcela libre', async () => {
    const cafetal = await cafetalConCosto();
    const perdida = await perder(cafetal, 1);
    expect(perdida.estado, JSON.stringify(perdida.cuerpo)).toBe(201);

    const cierre = await cerrar(cafetal.cicloId);
    const plantacion = await plantacionDe(cafetal.id);
    const filas = await filasDe(cafetal.cicloId);
    const resiembra = await propietario.post(RUTA_DE_PLANTACIONES, {
      ...cuerpoDePlantacion(cafetal.parcelaId),
      codigo: `RES-${contador}`,
    });

    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
    expect(cierre.cuerpo.cierre).toMatchObject({
      costoReal: '20.00',
      perdidas: '12.00',
      deterioro: '8.00',
      ajustado: '0.00',
    });
    expect(filas.filter((fila) => fila.origen === 'deterioro_del_ciclo')).toEqual([
      expect.objectContaining({ monto: '-8.00' }),
    ]);
    expect(filas.reduce((suma, fila) => suma + Number(fila.monto), 0)).toBe(0);
    expect(plantacion).toMatchObject({ estado: 'perdida', activoFijoId: null });
    expect(plantacion.fechaDeRetiro).toBe(cierre.cuerpo.cierre.fecha);
    expect(resiembra.estado, JSON.stringify(resiembra.cuerpo)).toBe(201);
    expect((await auditoriaDe(cafetal.id)).map((fila) => fila.accion)).toContain('cerrar');
  });

  it('reabrir el cierre devuelve la plantación a en_formacion', async () => {
    const cafetal = await cafetalConCosto();
    await perder(cafetal, 1);
    await cerrar(cafetal.cicloId);

    const reabierto = await propietario.post(`${RUTA_DE_CICLOS}/${cafetal.cicloId}/reabrir`, {
      motivo: 'Faltaba un costo',
    });

    expect(reabierto.estado, JSON.stringify(reabierto.cuerpo)).toBe(200);
    expect(await plantacionDe(cafetal.id)).toMatchObject({ estado: 'en_formacion', fechaDeRetiro: null });
    expect((await filasDe(cafetal.cicloId)).reduce((suma, fila) => suma + Number(fila.monto), 0)).toBe(8);
  });

  it('con otra plantación ya sembrada en la parcela, reabrir se rechaza y la formación sigue perdida', async () => {
    const cafetal = await cafetalConCosto();
    await perder(cafetal, 1);
    await cerrar(cafetal.cicloId);
    const resiembra = await propietario.post(RUTA_DE_PLANTACIONES, {
      ...cuerpoDePlantacion(cafetal.parcelaId),
      codigo: `NUEVA-${contador}`,
    });
    expect(resiembra.estado, JSON.stringify(resiembra.cuerpo)).toBe(201);

    const reabierto = await propietario.post(`${RUTA_DE_CICLOS}/${cafetal.cicloId}/reabrir`, {
      motivo: 'Faltaba un costo',
    });

    expect(reabierto.estado).toBe(422);
    expect(reabierto.cuerpo.error.codigo, JSON.stringify(reabierto.cuerpo)).toBe('plantacion_nueva_en_la_parcela');
    expect(reabierto.cuerpo.error.mensaje).toContain(`NUEVA-${contador}`);
    expect((await plantacionDe(cafetal.id)).estado).toBe('perdida');
  });
});
