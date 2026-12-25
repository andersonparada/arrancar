/**
 * Lo que protege una compra marcada «ya está contada» (CU-5g): el gasto vuelve a su monto al deshacer, nadie de fuera la
 * toca, no se cuenta dos veces, la base la defiende con Cultivos apagado y la partida respeta el mes cerrado.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { fijarElInicioDeLaEmpresa, partidasDelOrigen, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cuerpoDeAsignacion, propietarioDe } from './soporte/escenario-de-asignaciones.js';
import { RUTA_DE_CICLOS, rutaDeSaldo } from './soporte/escenario-de-carga-inicial-de-cultivos.js';
import { cerrarMes } from './soporte/escenario-de-cierre-mensual.js';
import {
  armarEscenarioDeCostoAsignado,
  enlazarSegundoConcepto,
  facturaDe,
  iniciarContabilidadDeCostoAsignado,
  nuevoCicloDeCosto,
  type EscenarioDeCostoAsignado,
} from './soporte/escenario-de-costo-asignado.js';
import { RUTA_DOCUMENTOS, instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import { RUTA_DE_HECHOS, RUTA_DE_PARTIDAS } from './soporte/escenario-de-hechos-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const RUTA = '/api/cultivos/compras-ya-contadas';
const MARCAS = 'cultivos.compras-ya-contadas';
const INICIO = '2026-03-01';

const entorno = usarEntornoApi();
let e: EscenarioDeCostoAsignado;
let ciclo = '';
let otroCiclo = '';
let cicloACerrar = '';

const propietario = () => propietarioDe(e.base);

async function cicloConSaldo(): Promise<string> {
  const id = await nuevoCicloDeCosto(e);
  const cargado = await propietario().post(rutaDeSaldo(id), {
    fechaDeCorte: '2026-02-28',
    renglones: [{ rubroId: e.base.rubroId, monto: '25000.00' }],
  });
  expect(cargado.estado, JSON.stringify(cargado.cuerpo)).toBe(200);
  return id;
}

beforeAll(async () => {
  instalarDestinoFalso();
  e = await armarEscenarioDeCostoAsignado(entorno, 'yacontadoresguardos');
  await fijarElInicioDeLaEmpresa(e.base.siembras.cuenta, INICIO);
  ciclo = await cicloConSaldo();
  otroCiclo = await cicloConSaldo();
  cicloACerrar = await cicloConSaldo();
  await iniciarContabilidadDeCostoAsignado(e, { empresa: INICIO, contabilidad: INICIO });
});

afterAll(() => vi.restoreAllMocks());

const marcar = (lineaId: string, cliente: ClienteApi = propietario(), cicloId = ciclo) =>
  cliente.post(RUTA, { cicloId, lineaId, monto: '1120.00' });
const deshacer = (id: string, cliente: ClienteApi = propietario()) =>
  cliente.post(`${RUTA}/${id}/anular`, { motivo: 'No estaba contada' });

async function marcada(lineaId: string): Promise<string> {
  const respuesta = await marcar(lineaId);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
}

async function fechaDeLaPartida(marcaId: string): Promise<string[]> {
  const lista = await propietario().get(`${RUTA_DE_PARTIDAS}?origenModulo=${MARCAS}&origenDocumentoId=${marcaId}`);
  return (lista.cuerpo.elementos as Array<{ fecha: string }>).map(({ fecha }) => fecha);
}

describe('el dinero de una compra marcada', () => {
  it('sale del gasto y, al deshacer, el gasto de la compra vuelve a su monto', async () => {
    const gasto = () => saldoDeLaCuenta(e.cuentas.gastoDelConcepto);
    const antes = await gasto();
    const { lineaId } = await facturaDe(e, '2026-02-20');
    expect(await gasto()).toBe(antes + 100_000);

    const id = await marcada(lineaId);
    expect(await gasto()).toBe(antes);
    expect((await deshacer(id)).estado).toBe(200);

    expect(await gasto()).toBe(antes + 100_000);
  });

  it('marcar y asignar a la vez la misma línea desde dos siembras solo deja pasar a uno', async () => {
    const { lineaId } = await facturaDe(e, '2026-03-02');

    const respuestas = await Promise.all([
      marcar(lineaId),
      propietario().post(
        '/api/cultivos/asignaciones',
        cuerpoDeAsignacion(e.base, {
          ...{ origen: 'linea_de_compra', origenId: lineaId, cicloId: otroCiclo, monto: '1120.00' },
        }),
      ),
    ]);

    expect(respuestas.map(({ estado }) => estado).sort()).toEqual([201, 422]);
    const perdedora = respuestas.find(({ estado }) => estado === 422)!;
    expect(perdedora.cuerpo.error.codigo).toBe('asignacion_mayor_que_la_linea');
  });

  it('la compra que espera su enlace deja también la marca en espera, sin media partida', async () => {
    const { lineaId } = await facturaDe(e, '2026-02-21', e.segundoConceptoId);
    const id = await marcada(lineaId);
    expect(await partidasDelOrigen(MARCAS, id)).toBe(0);

    await enlazarSegundoConcepto(e);
    const reproceso = await propietario().post(`${RUTA_DE_HECHOS}/reprocesar`, {});

    expect(reproceso.estado, JSON.stringify(reproceso.cuerpo)).toBe(200);
    expect(await partidasDelOrigen(MARCAS, id)).toBe(1);
    expect(await saldoDeLaCuenta(e.cuentas.gastoDelSegundoConcepto)).toBe(0);
  });
});

describe('quién puede tocar la marca', () => {
  it('sin la localidad de la siembra no la ve, no la marca ni la deshace', async () => {
    const libre = await facturaDe(e, '2026-02-22');
    const id = await marcada((await facturaDe(e, '2026-02-23')).lineaId);
    const ajeno = await crearUsuarioConPermisos(entorno, e.base.siembras.cuenta, {
      nombres: 'Capturista',
      apellidos: 'Sinlocalidad',
      permisos: [
        ...['ver', 'crear', 'anular'].map((accion) => `cultivos.asignaciones.${accion}`),
        ...['cultivos.costos.ver', 'libro-de-compras.documentos.ver'],
      ],
    });

    const respuestas = [await marcar(libre.lineaId, ajeno), await deshacer(id, ajeno)];

    expect(respuestas.map(({ estado }) => estado)).toEqual([404, 404]);
    expect((await ajeno.get(RUTA)).cuerpo).toEqual([]);
  });

  it('desde otra empresa de la misma cuenta no existe', async () => {
    const { lineaId } = await facturaDe(e, '2026-02-24');
    const id = await marcada((await facturaDe(e, '2026-02-25')).lineaId);
    const otra = await propietario().post('/api/empresas', { nombre: 'Otra finca' });
    expect(otra.estado, JSON.stringify(otra.cuerpo)).toBe(201);
    const activar = async (empresaId: string) =>
      expect((await propietario().put('/api/sesion/empresa-activa', { empresaId })).estado).toBe(200);

    await activar(otra.cuerpo.id as string);
    try {
      await fijarElInicioDeLaEmpresa({ ...e.base.siembras.cuenta, empresaId: otra.cuerpo.id as string }, INICIO);
      const respuestas = [
        await marcar(lineaId),
        await deshacer(id),
        await propietario().get(`${RUTA}/opciones/${lineaId}`),
      ];

      expect(respuestas.map(({ estado }) => estado)).toEqual([404, 404, 404]);
      expect((await propietario().get(RUTA)).cuerpo).toEqual([]);
    } finally {
      await activar(e.base.siembras.cuenta.empresaId);
    }
  });
});

describe('con Cultivos apagado la base defiende la compra', () => {
  const modulo = () => `/api/plataforma/cuentas/${e.base.siembras.cuenta.cuentaId}/modulos/cultivos`;
  const anular = (documentoId: string) =>
    propietario().post(`${RUTA_DOCUMENTOS}/${documentoId}/anular`, { causa: 'error_de_captura', motivo: 'Mal' });
  const eliminar = (documentoId: string) => propietario().delete(`${RUTA_DOCUMENTOS}/${documentoId}`);

  it('no se anula ni se elimina con la marca vigente; deshecha, se anula pero no se elimina', async () => {
    const { documentoId, lineaId } = await facturaDe(e, '2026-02-26');
    const id = await marcada(lineaId);
    expect((await entorno.soporte.delete(modulo())).estado).toBeLessThan(300);

    const anulada = await anular(documentoId);
    const eliminada = await eliminar(documentoId);

    expect(anulada.cuerpo.error?.codigo, JSON.stringify(anulada.cuerpo)).toBe('documento_con_asignaciones');
    expect(eliminada.estado, JSON.stringify(eliminada.cuerpo)).toBe(409);
    expect(eliminada.cuerpo.error.mensaje).toContain('marcada como ya contada');

    expect((await entorno.soporte.put(modulo())).estado).toBeLessThan(300);
    expect((await deshacer(id)).estado).toBe(200);
    const deshecha = await eliminar(documentoId);
    expect(deshecha.estado, JSON.stringify(deshecha.cuerpo)).toBe(409);
    expect(deshecha.cuerpo.error.mensaje).toContain('marcada como ya contada');
    expect((await anular(documentoId)).estado).toBe(200);
  });
});

describe('siembra cerrada y mes cerrado', () => {
  /** Una pérdida deja cerrar la siembra sin cosecha. */
  async function cerrarConPerdida(cicloId: string): Promise<void> {
    const ficha = (await propietario().get(`${RUTA_DE_CICLOS}/${cicloId}`)).cuerpo;
    const perdida = await propietario().post('/api/cultivos/perdidas', {
      ...{ cicloId, fecha: '2026-03-15', causa: 'granizo', porcentaje: '10', soporte: 'acta_notarial' },
      parcelas: [{ parcelaId: ficha.parcelas[0].parcelaId, superficieM2: '1000' }],
    });
    expect(perdida.estado, JSON.stringify(perdida.cuerpo)).toBe(201);
    const cierre = await propietario().post(`${RUTA_DE_CICLOS}/${cicloId}/cerrar`, {});
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
  }

  it('marca contra una siembra ya cerrada', async () => {
    await cerrarConPerdida(cicloACerrar);

    const respuesta = await marcar((await facturaDe(e, '2026-02-27')).lineaId, propietario(), cicloACerrar);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  });

  it('con marzo cerrado, la partida de la marca va al primer día abierto', async () => {
    const { lineaId } = await facturaDe(e, '2026-03-03');
    const cierre = await cerrarMes(propietario(), 3, { motivo: 'Prueba del mes cerrado' });
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);

    const id = await marcada(lineaId);

    expect(await fechaDeLaPartida(id)).toEqual(['2026-04-01']);
  });
});
