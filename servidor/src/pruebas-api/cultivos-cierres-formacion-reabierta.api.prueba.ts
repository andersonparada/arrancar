/**
 * CU-8, revisión de la reapertura: una formación que se reabre (perdida o con el inicio de producción anulado) no guarda
 * fecha de corte. Sigue en los repartos de la bolsa y ocupando la parcela; si hubo repartos sin ella lo avisa, y una
 * formación perdida no se reabre si un ciclo anual posterior ocupa toda su área.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import type { ReferenciasDeArticulo } from './inventarios.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import {
  RUTA_DE_ASIGNACIONES,
  armarEscenarioDeAsignaciones,
  cuerpoDeAsignacion,
  propietarioDe,
  registrarFactura,
  type EscenarioDeAsignaciones,
} from './soporte/escenario-de-asignaciones.js';
import {
  RUTA_DE_CICLOS,
  RUTA_DE_PLANTACIONES,
  crearParcelaSembrable,
  cuerpoDeCiclo,
} from './soporte/escenario-de-ciclos.js';
import { crearBodega, entrada } from './soporte/escenario-de-kardex.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';

const REPARTOS = '/api/cultivos/repartos';
const entorno = usarEntornoApi();
let e: EscenarioDeAsignaciones;
let referencias: ReferenciasDeArticulo;
let bodegaId = '';
let contador = 0;

const propietario = () => propietarioDe(e);

interface Formacion {
  plantacionId: string;
  cicloId: string;
  localidadId: string;
  parcelaId: string;
}

/** Una plantación en formación, en una localidad nueva, con Q100.00 asignados a su ciclo. */
async function formacionNueva(): Promise<Formacion> {
  contador += 1;
  const localidadId = await crearLocalidadDePrueba(propietario(), `FRA-${contador}`);
  const escenario = { ...e.siembras, localidadId };
  const parcelaId = await crearParcelaSembrable(escenario, { codigo: `FR-${contador}`, uso: 'cultivo_permanente' });
  const creada = await propietario().post(RUTA_DE_PLANTACIONES, {
    ...{ codigo: `FRP-${contador}`, localidadId, cultivoId: e.siembras.permanenteId, fechaDeSiembra: '2026-03-01' },
    plantas: 1000,
    parcelas: [{ parcelaId, cantidad: '0.5', unidad: 'manzana' }],
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  const cicloId = creada.cuerpo.cicloDeFormacionId as string;
  await asignar({ cicloId }, '100');
  return { plantacionId: creada.cuerpo.id as string, cicloId, localidadId, parcelaId };
}

async function asignar(destino: { localidadId?: string; cicloId?: string }, monto: string): Promise<void> {
  const { lineaId } = await registrarFactura(e, { fechaEmision: '2026-03-10', fechaRecepcion: '2026-03-10' });
  const cuerpo = cuerpoDeAsignacion(e, {
    origen: 'linea_de_compra',
    origenId: lineaId,
    monto,
    cicloId: null,
    ...destino,
  });
  const creada = await propietario().post(RUTA_DE_ASIGNACIONES, cuerpo);
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
}

/** Pérdida total de la formación el 15 de septiembre y su cierre el 30. */
async function perderYCerrar(formacion: Formacion): Promise<void> {
  const ficha = await propietario().get(`${RUTA_DE_CICLOS}/${formacion.cicloId}`);
  const perdida = await propietario().post('/api/cultivos/perdidas', {
    ...{ cicloId: formacion.cicloId, fecha: '2026-09-15', causa: 'granizo', porcentaje: '60' },
    parcelas: [{ parcelaId: formacion.parcelaId, superficieM2: ficha.cuerpo.parcelas[0].areaSembradaM2 }],
    soporte: 'acta_notarial',
  });
  expect(perdida.estado, JSON.stringify(perdida.cuerpo)).toBe(201);
  const cierre = await propietario().post(`${RUTA_DE_CICLOS}/${formacion.cicloId}/cerrar`, { fecha: '2026-09-30' });
  expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
}

const reabrir = (formacion: Formacion) =>
  propietario().post(`${RUTA_DE_CICLOS}/${formacion.cicloId}/reabrir`, { motivo: 'La pérdida no era total' });
const propuesta = (localidadId: string, mes: string) =>
  propietario().get(`${REPARTOS}/propuesta?localidadId=${localidadId}&mes=${mes}`);
const cicloIdsDe = (respuesta: { cuerpo: { lineas: Array<{ cicloId: string }> } }) =>
  respuesta.cuerpo.lineas.map((linea) => linea.cicloId);

async function repartir(localidadId: string, mes: string): Promise<void> {
  const creado = await propietario().post(REPARTOS, { localidadId, mes, rubroId: e.rubroId });
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
}

beforeAll(async () => {
  instalarDestinoFalso();
  e = await armarEscenarioDeAsignaciones(entorno, 'formacionreabierta', ['bancos', 'activos-fijos']);
  referencias = await crearReferencias(propietario());
  bodegaId = await crearBodega(propietario());
});

describe('reabrir una formación perdida', () => {
  it('no guarda fecha de corte: el reparto del mes siguiente la incluye', async () => {
    const formacion = await formacionNueva();
    await perderYCerrar(formacion);
    await asignar({ localidadId: formacion.localidadId }, '1000');

    const reabierto = await reabrir(formacion);

    expect(reabierto.estado, JSON.stringify(reabierto.cuerpo)).toBe(200);
    expect(cicloIdsDe(await propuesta(formacion.localidadId, '2026-10-01'))).toEqual([formacion.cicloId]);
  });

  it('avisa de los repartos hechos sin la plantación y no los rehace', async () => {
    const formacion = await formacionNueva();
    await perderYCerrar(formacion);
    await asignar({ localidadId: formacion.localidadId }, '1000');
    await repartir(formacion.localidadId, '2026-10-01');

    const reabierto = await reabrir(formacion);

    expect(reabierto.cuerpo.avisos).toEqual([
      expect.objectContaining({
        codigo: 'repartos_sin_la_plantacion',
        mensaje: expect.stringContaining('Los repartos de 10/2026 a 10/2026 no incluyeron esta plantación'),
      }),
    ]);
    const hechos = (await propietario().get(`${REPARTOS}?localidadId=${formacion.localidadId}`)).cuerpo;
    expect(hechos).toHaveLength(1);
  });

  it('con un ciclo anual posterior que ocupa toda el área se rechaza y sigue perdida', async () => {
    const formacion = await formacionNueva();
    await perderYCerrar(formacion);
    const usos = await propietario().post(`/api/parcelas/parcelas/${formacion.parcelaId}/usos`, {
      uso: 'cultivo_anual',
      desde: '2026-10-05',
    });
    expect(usos.estado, JSON.stringify(usos.cuerpo)).toBe(201);
    const milpa = await propietario().post(
      RUTA_DE_CICLOS,
      cuerpoDeCiclo({ ...e.siembras, localidadId: formacion.localidadId }, formacion.parcelaId, {
        codigo: `MILPA-${contador}`,
        fechaDeSiembraPlaneada: '2026-10-10',
        parcelas: [{ parcelaId: formacion.parcelaId, cantidad: '1', unidad: 'manzana' }],
      }),
    );
    expect(milpa.estado, JSON.stringify(milpa.cuerpo)).toBe(201);

    const reabierto = await reabrir(formacion);

    expect(reabierto.estado).toBe(422);
    expect(reabierto.cuerpo.error.codigo, JSON.stringify(reabierto.cuerpo)).toBe('parcela_ocupada_al_reabrir');
    expect((await propietario().get(`${RUTA_DE_PLANTACIONES}/${formacion.plantacionId}`)).cuerpo.estado).toBe(
      'perdida',
    );
  });
});

describe('anular el inicio de producción', () => {
  it('deja la formación sin fecha de corte y avisa de los repartos hechos sin ella', async () => {
    const formacion = await formacionNueva();
    const insumoId = await crearArticuloDe(e.siembras.cuenta, referencias, { tipoDeInventario: 'materia_prima' });
    await entrada(propietario(), {
      ...{ bodegaId, fecha: '2026-03-01' },
      renglones: [{ articuloId: insumoId, cantidad: '100', costoTotal: '200.00' }],
    });
    await propietario().post('/api/cultivos/aplicaciones', {
      ...{ cicloId: formacion.cicloId, fecha: '2026-05-10', bodegaId, rubroId: e.rubroId },
      renglones: [{ articuloId: insumoId, cantidad: '10' }],
    });
    const iniciada = await propietario().post(`${RUTA_DE_PLANTACIONES}/${formacion.plantacionId}/iniciar-produccion`, {
      fecha: '2026-09-10',
    });
    expect(iniciada.estado, JSON.stringify(iniciada.cuerpo)).toBe(200);
    await asignar({ localidadId: formacion.localidadId }, '1000');
    await repartir(formacion.localidadId, '2026-10-01');

    const deshecho = await propietario().post(`${RUTA_DE_PLANTACIONES}/${formacion.plantacionId}/anular-inicio`, {
      motivo: 'Fue un error',
    });

    expect(deshecho.estado, JSON.stringify(deshecho.cuerpo)).toBe(200);
    expect(deshecho.cuerpo.avisos).toEqual([expect.objectContaining({ codigo: 'repartos_sin_la_plantacion' })]);
    await asignar({ localidadId: formacion.localidadId }, '500');
    expect(cicloIdsDe(await propuesta(formacion.localidadId, '2026-11-01'))).toEqual([formacion.cicloId]);
  });
});
