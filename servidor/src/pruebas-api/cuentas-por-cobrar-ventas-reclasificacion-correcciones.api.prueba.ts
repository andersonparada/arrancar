/**
 * VCJ-4j: el ajuste o la salida especial de una venta anulada que ya tiene una corrección (`error_de_registro`) vigente
 * no se anula: la misma mercadería entraría dos veces. Se corrige en el mes siguiente y se reabre el mes, para que el
 * rechazo venga de la corrección y no del cierre.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  anulada,
  lineasDelDocumento,
  prepararVentasContables,
} from './ventas-reclasificadas-con-contabilidad.soporte.js';
import { VENTAS } from './ventas-y-cobros.soporte.js';
import { darPermiso, existenciaDe, type EscenarioConDescarga } from './ventas-con-descarga.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { anularAjuste, aprobarAjuste, registrarAjuste } from './soporte/escenario-de-ajustes.js';
import { cerrarMes, reabrirMes } from './soporte/escenario-de-cierres.js';
import { HOY, primerDiaDelMes } from './soporte/escenario-de-documentos.js';

const entorno = usarEntornoApi();
let e: EscenarioConDescarga;

type Anulada = Awaited<ReturnType<typeof anulada>>;
type Clase = 'ajuste' | 'salida_especial';

const ANULAR: Record<Clase, (quien: ClienteApi, documento: Anulada['documento']) => ReturnType<ClienteApi['post']>> = {
  // Quien anuló la venta fue el vendedor: el ajuste lo anula otra persona.
  ajuste: (quien, documento) => anularAjuste(quien, documento.ajusteId),
  salida_especial: (quien, documento) =>
    quien.post(`/api/inventarios/salidas-especiales/${documento.documentoId}/anular`, { motivo: 'Apareció' }),
};

const MERCADERIA: Record<Clase, Record<string, unknown>> = {
  ajuste: { volvio: false, causa: 'merma' },
  salida_especial: { volvio: false, causa: 'salida_especial', causaConcreta: 'donacion', soporte: 'Acta 1' },
};

const casos: Partial<Record<Clase, { caso: Anulada; correccionId: string }>> = {};

/** El reloj avanza en dos pasos, con una petición en medio, para que las sesiones (30 días) se renueven. */
async function pasarAlMesSiguiente(): Promise<void> {
  const destino = new Date(`${primerDiaDelMes(1)}T18:00:00Z`).getTime();
  const medio = Math.min(destino, Date.now() + 16 * 86_400_000);
  vi.useFakeTimers({ toFake: ['Date'], now: medio });
  for (const quien of [e.cuenta.propietario, e.encargado, entorno.soporte]) await quien.get('/api/sesion');
  vi.setSystemTime(destino);
}

async function corregir({ articuloId, documento }: Anulada): Promise<string> {
  const [movimiento] = await comoPropietario<{ id: string }>(
    `select id from inventarios.movimientos where documento_id = $1 and vigente`,
    [documento.documentoId],
  );
  const registrado = await registrarAjuste(e.cuenta.propietario, {
    bodegaId: e.bodegaId,
    fecha: primerDiaDelMes(1),
    lineas: [{ articuloId, cantidad: '2', causa: 'error_de_registro', movimientoDeOrigenId: movimiento!.id }],
  });
  expect(registrado.estado, JSON.stringify(registrado.cuerpo)).toBe(201);
  const aprobado = await aprobarAjuste(e.encargado, registrado.cuerpo.id);
  expect(aprobado.estado, JSON.stringify(aprobado.cuerpo)).toBe(200);
  return registrado.cuerpo.id as string;
}

/** Lo que el rechazo no puede cambiar: existencia, documento, su partida y la venta. */
async function fotoDe({ articuloId, venta, documento }: Anulada) {
  const [guardado] = await comoPropietario('select estado, anulado_en from inventarios.documentos where id = $1', [
    documento.documentoId,
  ]);
  return {
    existencia: await existenciaDe(articuloId),
    documento: guardado,
    partida: await lineasDelDocumento(documento),
    venta: (await e.cuenta.propietario.get(`${VENTAS}/${venta.id}`)).cuerpo,
  };
}

/** Los meses se cierran en orden: desde enero, cuando empezó la empresa, hasta el de la venta. */
async function cerrarHasta(mes: string): Promise<void> {
  for (let atras = -Number(mes.slice(5, 7)) + 1; atras <= 0; atras += 1) {
    const cerrado = await cerrarMes(e.cuenta.propietario, primerDiaDelMes(atras));
    expect(cerrado.estado, JSON.stringify(cerrado.cuerpo)).toBe(200);
  }
}

beforeAll(async () => {
  ({ e } = await prepararVentasContables(entorno, 'Corregidas'));
  await darPermiso(e, e.encargadoId, 'inventarios.ajustes.anular');
  await comoPropietario(
    `insert into inventarios.accesos_a_bodegas (bodega_id, usuario_id, empresa_id) values ($1, $2, $3)`,
    [e.bodegaId, e.encargadoId, e.cuenta.empresaId],
  );
  const ajuste = await anulada(e, MERCADERIA.ajuste);
  const especial = await anulada(e, MERCADERIA.salida_especial);
  await pasarAlMesSiguiente();
  const mes = `${HOY.slice(0, 7)}-01`;
  await cerrarHasta(mes);
  casos.ajuste = { caso: ajuste, correccionId: await corregir(ajuste) };
  casos.salida_especial = { caso: especial, correccionId: await corregir(especial) };
  expect((await reabrirMes(e.cuenta.propietario, mes)).estado).toBe(200);
});

afterAll(() => {
  vi.useRealTimers();
});

describe('con una corrección vigente no se anula', () => {
  it.each(['ajuste', 'salida_especial'] as const)('%s: se rechaza y, sin la corrección, se anula', async (clase) => {
    const { caso, correccionId } = casos[clase]!;
    const antes = await fotoDe(caso);

    const rechazada = await ANULAR[clase](e.cuenta.propietario, caso.documento);
    const despues = await fotoDe(caso);
    // La corrección la registró el propietario: la anula quien la aprobó.
    const sinCorreccion = await anularAjuste(e.encargado, correccionId);
    const existenciaSinCorreccion = await existenciaDe(caso.articuloId);
    const aceptada = await ANULAR[clase](e.cuenta.propietario, caso.documento);

    expect(rechazada.cuerpo).toMatchObject({ error: { codigo: 'documento_con_correcciones' } });
    expect(despues).toEqual(antes);
    expect(antes.partida).not.toHaveLength(0);
    expect(antes.existencia).toBe(10);
    expect(sinCorreccion.estado, JSON.stringify(sinCorreccion.cuerpo)).toBe(200);
    expect(existenciaSinCorreccion).toBe(8);
    expect(aceptada.estado, JSON.stringify(aceptada.cuerpo)).toBe(200);
    expect(await existenciaDe(caso.articuloId)).toBe(10);
  });
});
