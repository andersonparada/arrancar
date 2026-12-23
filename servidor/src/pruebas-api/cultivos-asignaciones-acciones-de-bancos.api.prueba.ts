/** QA-R: Bancos no ofrece cambiar un egreso con costos asignados y dice por qué, con Cultivos encendido o apagado. */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_ASIGNACIONES as RUTA,
  armarEscenarioDeAsignaciones,
  cuerpoDeAsignacion,
  nuevoCicloDe,
  propietarioDe,
  registrarEgreso,
  type EscenarioDeAsignaciones,
} from './soporte/escenario-de-asignaciones.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { conceptoDeSistema } from './soporte/escenarios-de-bancos.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';

const entorno = usarEntornoApi();
let e: EscenarioDeAsignaciones;
let hayChequera = false;

beforeAll(async () => {
  instalarDestinoFalso();
  e = await armarEscenarioDeAsignaciones(entorno, 'asignabancos');
});

afterAll(() => vi.restoreAllMocks());

const nota = async (id: string) => (await propietarioDe(e).get(`/api/bancos/notas/${id}`)).cuerpo;

const CON_COSTOS = {
  puedeAnular: false,
  puedeCorregir: false,
  puedeEliminar: false,
  puedeMarcar: false,
  puedeReclasificar: false,
  ligas: [{ modulo: 'cultivos', clase: 'costos', situacion: 'vigente', documentos: [] }],
};

async function asignar(origenId: string): Promise<void> {
  const cicloId = await nuevoCicloDe(e);
  const asignada = await propietarioDe(e).post(
    RUTA,
    cuerpoDeAsignacion(e, { origen: 'movimiento_bancario', origenId, cicloId, monto: '50.00' }),
  );
  expect(asignada.estado, JSON.stringify(asignada.cuerpo)).toBe(201);
}

/** Un cheque «Sin clasificar» (como los dejó la migración de H3b) y el id de su movimiento. */
async function chequeSinClasificar(): Promise<string> {
  const ruta = `/api/bancos/cuentas-bancarias/${e.cuentaBancariaId}`;
  // La primera vez crea la chequera; después la siguiente hoja sale de la misma.
  if (!hayChequera) await propietarioDe(e).post(`${ruta}/chequeras`, { serie: null, desde: 1, hasta: 10 });
  hayChequera = true;
  const siguiente = await propietarioDe(e).get(`${ruta}/siguiente-cheque`);
  const emitido = await propietarioDe(e).post(`/api/bancos/cheques/${siguiente.cuerpo.id as string}/emitir`, {
    fecha: '2026-02-10',
    monto: '80.00',
    beneficiario: 'Transportista',
    noNegociable: true,
    conceptoId: e.conceptoBancarioId,
    referencia: null,
    observaciones: null,
  });
  expect(emitido.estado, JSON.stringify(emitido.cuerpo)).toBe(200);
  const sinClasificar = await conceptoDeSistema(propietarioDe(e), 'sin_clasificar');
  const [movimiento] = await comoPropietario<{ id: string }>(
    'select movimiento_id as id from bancos.cheques where id = $1',
    [siguiente.cuerpo.id],
  );
  const movimientoId = movimiento!.id;
  await comoPropietario('update bancos.movimientos set concepto_id = $1 where id = $2', [
    sinClasificar.id,
    movimientoId,
  ]);
  return movimientoId;
}

const ligaDeCostos = (situacion: 'vigente' | 'anulada') => [
  { modulo: 'cultivos', clase: 'costos', situacion, documentos: [] },
];

const chequeDe = async (movimientoId: string) => {
  const [fila] = await comoPropietario<{ id: string }>('select id from bancos.cheques where movimiento_id = $1', [
    movimientoId,
  ]);
  const { cuerpo } = await propietarioDe(e).get('/api/bancos/cheques');
  return (cuerpo as Array<{ id: string }>).find(({ id }) => id === fila!.id);
};

describe('un egreso con costos asignados', () => {
  it('un cheque no se anula ni se blanquea; con la asignación anulada se anula, pero no se borra', async () => {
    const movimientoId = await chequeSinClasificar();
    await comoPropietario('update bancos.movimientos set concepto_id = $1 where id = $2', [
      e.conceptoBancarioId,
      movimientoId,
    ]);
    await asignar(movimientoId);

    expect(await chequeDe(movimientoId)).toMatchObject({
      puedeAnular: false,
      puedeBlanquear: false,
      puedeCorregirCondiciones: false,
      puedeImprimir: true,
      ligas: ligaDeCostos('vigente'),
    });

    const [asignacion] = await comoPropietario<{ id: string }>(
      'select id from cultivos.asignaciones where movimiento_bancario_id = $1',
      [movimientoId],
    );
    const anulada = await propietarioDe(e).post(`${RUTA}/${asignacion!.id}/anular`, { motivo: 'Otro ciclo' });
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBeLessThan(300);

    expect(await chequeDe(movimientoId)).toMatchObject({
      puedeAnular: true,
      puedeBlanquear: false,
      puedeCorregirCondiciones: true,
      ligas: ligaDeCostos('anulada'),
    });
  });

  it('no ofrece cambiarlo, tampoco con Cultivos apagado; otro egreso sí', async () => {
    const libre = await registrarEgreso(e, '100.00');
    const id = await registrarEgreso(e, '200.00');
    await asignar(id);

    expect(await nota(id)).toMatchObject(CON_COSTOS);
    expect(await nota(libre)).toMatchObject({
      puedeAnular: true,
      puedeCorregir: true,
      puedeEliminar: true,
      puedeReclasificar: true,
      ligas: [],
    });

    const url = `/api/plataforma/cuentas/${e.siembras.cuenta.cuentaId}/modulos/cultivos`;
    expect((await entorno.soporte.delete(url)).estado).toBeLessThan(300);
    try {
      expect(await nota(id)).toMatchObject(CON_COSTOS);
    } finally {
      await entorno.soporte.put(url);
    }
  });

  it('un cheque lo dice en Movimientos y sigue contando en «Sin clasificar», también sin ver la localidad', async () => {
    const movimientoId = await chequeSinClasificar();
    await asignar(movimientoId);
    const lector = await crearUsuarioConPermisos(entorno, e.siembras.cuenta, {
      nombres: 'Lectora',
      apellidos: 'Bancos',
      permisos: ['bancos.movimientos.ver'],
    });
    const sinClasificar = await conceptoDeSistema(propietarioDe(e), 'sin_clasificar');

    const { cuerpo } = await lector.get(
      `/api/bancos/movimientos/reporte?cuentaBancariaId=${e.cuentaBancariaId}&conceptoId=${sinClasificar.id}`,
    );

    expect(cuerpo.filas).toHaveLength(cuerpo.sinClasificar.cantidad);
    expect(cuerpo.filas.find((f: { id: string }) => f.id === movimientoId)).toMatchObject({
      puedeReclasificar: false,
      ligas: CON_COSTOS.ligas,
    });
  });
});
