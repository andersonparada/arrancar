/**
 * «Sí, ya está contado» (CU-5g) con PostgreSQL y el camino completo: la compra que ya venía en lo gastado antes de empezar
 * sale de la bandeja y del gasto sin sumarse otra vez a la siembra.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { fijarElInicioDeLaEmpresa } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_POR_ASIGNAR, cuerpoDeAsignacion, propietarioDe } from './soporte/escenario-de-asignaciones.js';
import { RUTA_DE_CICLOS, rutaDeSaldo } from './soporte/escenario-de-carga-inicial-de-cultivos.js';
import {
  armarEscenarioDeCostoAsignado,
  facturaDe,
  iniciarContabilidadDeCostoAsignado,
  nuevoCicloDeCosto,
  type EscenarioDeCostoAsignado,
} from './soporte/escenario-de-costo-asignado.js';
import { RUTA_DOCUMENTOS, instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import { RUTA_DE_PARTIDAS } from './soporte/escenario-de-hechos-api.js';
import { rutaDeCarga } from './soporte/escenario-de-saldos-de-activos.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const RUTA = '/api/cultivos/compras-ya-contadas';
const INICIO = '2026-03-01';

const entorno = usarEntornoApi();
let e: EscenarioDeCostoAsignado;
let ciclo = '';
let cicloChico = '';

const propietario = () => propietarioDe(e.base);

async function cargarSaldo(cicloId: string, monto: string) {
  const cargado = await propietario().post(rutaDeSaldo(cicloId), {
    fechaDeCorte: '2026-02-28',
    renglones: [{ rubroId: e.base.rubroId, monto }],
  });
  expect(cargado.estado, JSON.stringify(cargado.cuerpo)).toBe(200);
}

beforeAll(async () => {
  instalarDestinoFalso();
  e = await armarEscenarioDeCostoAsignado(entorno, 'yacontado');
  await fijarElInicioDeLaEmpresa(e.base.siembras.cuenta, INICIO);
  ciclo = await nuevoCicloDeCosto(e);
  cicloChico = await nuevoCicloDeCosto(e);
  await cargarSaldo(ciclo, '25000.00');
  await cargarSaldo(cicloChico, '500.00');
  await iniciarContabilidadDeCostoAsignado(e, { empresa: INICIO, contabilidad: INICIO });
});

afterAll(() => vi.restoreAllMocks());

const marcar = (cuerpo: Record<string, unknown>, cliente: ClienteApi = propietario()) =>
  cliente.post(RUTA, { cicloId: ciclo, ...cuerpo });
const deshacer = (id: string) => propietario().post(`${RUTA}/${id}/anular`, { motivo: 'No estaba contada' });
const lineaEnBandeja = async (lineaId: string) =>
  ((await propietario().get(RUTA_POR_ASIGNAR)).cuerpo.lineas as Array<Record<string, string | null>>).find(
    (linea) => linea.lineaId === lineaId,
  );
const costoDe = async (cicloId: string) =>
  (await propietario().get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo.costoReal as string;

/** Lo que la marca dejó por cuenta (Debe menos Haber, en centavos) contando sus reversas, y las fechas de sus partidas. */
async function asientoDeLaMarca(id: string) {
  const lista = await propietario().get(
    `${RUTA_DE_PARTIDAS}?origenModulo=cultivos.compras-ya-contadas&origenDocumentoId=${id}`,
  );
  const neto: Record<string, number> = {};
  const fechas: string[] = [];
  for (const partida of lista.cuerpo.elementos as Array<{ id: string }>) {
    const ficha = (await propietario().get(`${RUTA_DE_PARTIDAS}/${partida.id}`)).cuerpo;
    fechas.push(ficha.fecha as string);
    for (const l of ficha.lineas as Array<{ cuentaCodigo: string; debe: string; haber: string }>)
      neto[l.cuentaCodigo] = (neto[l.cuentaCodigo] ?? 0) + Math.round((Number(l.debe) - Number(l.haber)) * 100);
  }
  return { neto, fechas };
}

describe('una compra de antes de empezar que ya estaba en lo gastado', () => {
  it('no se asigna; marcada, sale de la bandeja y del gasto sin cambiar el costo de la siembra', async () => {
    const { lineaId } = await facturaDe(e, '2026-02-20');
    const antes = await lineaEnBandeja(lineaId);
    const asignada = await propietario().post(
      '/api/cultivos/asignaciones',
      cuerpoDeAsignacion(e.base, { origen: 'linea_de_compra', origenId: lineaId, cicloId: ciclo, monto: '1120.00' }),
    );
    const opciones = (await propietario().get(`${RUTA}/opciones/${lineaId}`)).cuerpo;

    const marcada = await marcar({ lineaId, monto: '1120.00' });

    expect(antes?.yaContado).toBe('principal');
    expect(asignada.cuerpo.error.mensaje).toContain('márquela como ya contada');
    expect(opciones).toMatchObject({ porAsignar: '1120.00', conIva: true, impedimento: null, fechaDeEfecto: INICIO });
    expect(opciones.ciclos.find((c: { cicloId: string }) => c.cicloId === ciclo)).toMatchObject({
      saldo: '25000.00',
      yaMarcado: '0.00',
    });
    expect(marcada.estado, JSON.stringify(marcada.cuerpo)).toBe(201);
    expect(marcada.cuerpo).toMatchObject({ monto: '1120.00', estado: 'vigente', avisos: [] });
    expect(await costoDe(ciclo)).toBe('25000.00');
    expect(await lineaEnBandeja(lineaId)).toBeUndefined();
    expect(await asientoDeLaMarca(marcada.cuerpo.id)).toEqual({
      neto: { '1.4': 112_000, '2.1': -100_000, '1.5': -12_000 },
      fechas: [INICIO],
    });
  });

  it('protege la compra, y al deshacerla la partida queda en cero y la línea vuelve', async () => {
    const { documentoId, lineaId } = await facturaDe(e, '2026-02-21');
    const marcada = await marcar({ lineaId, monto: '1120.00' });
    const anular = () =>
      propietario().post(`${RUTA_DOCUMENTOS}/${documentoId}/anular`, {
        causa: 'error_de_captura',
        motivo: 'Mal digitada',
      });

    const rechazada = await anular();
    await expect(
      comoPropietario(
        "update libro_de_compras.lineas_de_documento set es_inventario = true, tipo = 'bien' where id = $1",
        [lineaId],
      ),
    ).rejects.toThrow('linea_con_asignaciones');
    const deshecha = await deshacer(marcada.cuerpo.id);

    expect(rechazada.cuerpo.error.codigo).toBe('documento_con_asignaciones');
    expect(deshecha.estado, JSON.stringify(deshecha.cuerpo)).toBe(200);
    expect((await deshacer(marcada.cuerpo.id)).cuerpo.error.codigo).toBe('compra_ya_contada_ya_deshecha');
    expect((await lineaEnBandeja(lineaId))?.porAsignar).toBe('1120.00');
    const { neto, fechas } = await asientoDeLaMarca(marcada.cuerpo.id);
    expect(Object.values(neto).every((centavos) => centavos === 0)).toBe(true);
    expect(fechas).toHaveLength(2);
    expect((await anular()).estado).toBe(200);
  });
});

describe('partes, límites y permisos', () => {
  it('lo marcado y lo asignado nunca pasan de la línea, y el IVA se reparte', async () => {
    const { lineaId } = await facturaDe(e, '2026-03-05');
    expect((await lineaEnBandeja(lineaId))?.yaContado).toBe('enlace');

    const marcada = await marcar({ lineaId, monto: '700.00' });
    const asignada = await propietario().post(
      '/api/cultivos/asignaciones',
      cuerpoDeAsignacion(e.base, { origen: 'linea_de_compra', origenId: lineaId, cicloId: ciclo, monto: '420.00' }),
    );
    const sobra = await marcar({ lineaId, monto: '1.00' });

    expect([marcada.estado, asignada.estado]).toEqual([201, 201]);
    expect(sobra.cuerpo.error.codigo).toBe('asignacion_mayor_que_la_linea');
    expect(await costoDe(ciclo)).toBe('25420.00');
    const ivas = await comoPropietario<{ iva: string }>(
      `select iva_no_acreditable::text as iva from cultivos.compras_ya_contadas where linea_de_documento_id = $1
       union all select iva_no_acreditable::text from cultivos.asignaciones where linea_de_documento_id = $1
       order by 1 desc`,
      [lineaId],
    );
    expect(ivas.map(({ iva }) => iva)).toEqual(['75.00', '45.00']);
  });

  it('pasar de lo gastado pide confirmación; pasado el plazo ya no se ofrece', async () => {
    const { lineaId } = await facturaDe(e, '2026-02-22');
    const sinConfirmar = await marcar({ cicloId: cicloChico, lineaId, monto: '1120.00' });
    const confirmada = await marcar({
      ...{ cicloId: cicloChico, lineaId, monto: '1120.00' },
      confirmarMayorQueElSaldo: true,
    });
    const tarde = await facturaDe(e, '2026-06-05');

    const rechazada = await marcar({ lineaId: tarde.lineaId, monto: '10.00' });

    expect(sinConfirmar.cuerpo.error.codigo).toBe('ya_contado_sin_confirmar');
    expect(confirmada.cuerpo.avisos.map((a: { codigo: string }) => a.codigo)).toEqual([
      'ya_contado_pasa_del_saldo_inicial',
    ]);
    expect(rechazada.cuerpo.error.codigo).toBe('ya_contado_fuera_de_plazo');
    expect((await lineaEnBandeja(tarde.lineaId))?.yaContado).toBeNull();
  });

  it('pide ver costos para marcar', async () => {
    const { lineaId } = await facturaDe(e, '2026-02-23');
    const sinCostos = await crearUsuarioConPermisos(entorno, e.base.siembras.cuenta, {
      nombres: 'Capturista',
      apellidos: 'Sincostos',
      permisos: ['cultivos.asignaciones.crear', 'libro-de-compras.documentos.ver'],
    });

    expect((await marcar({ lineaId, monto: '1.00' }, sinCostos)).estado).toBe(403);
  });

  it('con la carga abierta, lo gastado no baja de lo marcado ni se quita', async () => {
    const reabierta = await propietario().post(rutaDeCarga(e.base.siembras.cuenta, 'reabrir'), { motivo: 'Corregir' });
    expect(reabierta.estado, JSON.stringify(reabierta.cuerpo)).toBe(200);
    const marcadas = (await propietario().get(`${RUTA}?cicloId=${cicloChico}`)).cuerpo;

    const corregido = await propietario().post(`${rutaDeSaldo(cicloChico)}/corregir`, {
      ...{ fechaDeCorte: '2026-02-28', motivo: 'Menos' },
      renglones: [{ rubroId: e.base.rubroId, monto: '400.00' }],
    });
    const quitado = await propietario().post(`${rutaDeSaldo(cicloChico)}/anular`, { motivo: 'Otro' });

    expect(marcadas).toEqual([expect.objectContaining({ monto: '1120.00', registradoPorNombre: expect.any(String) })]);
    expect(corregido.cuerpo.error.codigo).toBe('saldo_inicial_con_compras_ya_contadas');
    expect(quitado.cuerpo.error.codigo).toBe('saldo_inicial_con_compras_ya_contadas');
  });
});
