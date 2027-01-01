import { beforeAll, describe, expect, it } from 'vitest';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { AJUSTES, aprobarAjuste, registrarAjuste } from './soporte/escenario-de-ajustes.js';
import {
  abrirConteo,
  cerrarConteo,
  contar,
  prepararConteos,
  type EscenarioDeConteosApi,
} from './soporte/escenario-de-conteos.js';
import { crearArticulo, crearBodega, entrada } from './soporte/escenario-de-kardex.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { pdf } from './soporte/escenarios-de-estado-de-cuenta.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';

const MERMAS = '/api/inventarios/mermas';
const entorno = usarEntornoApi();
let c: EscenarioDeConteosApi;
let operador: Operador;

beforeAll(async () => {
  c = await prepararConteos(entorno, 'mermaconteo');
  operador = await operadorDeLaCuenta(c.e.cuenta);
});

const dueno = () => c.e.cuenta.propietario;

interface Caso {
  bodegaId: string;
  articuloId: string;
}

/** Una bodega con un artículo y 200 lb a Q2.00, ya contado una vez sin diferencias. */
async function prepararCaso(cambios: Record<string, unknown> = {}): Promise<Caso> {
  const bodegaId = await crearBodega(dueno());
  const articuloId = await crearArticulo(dueno(), c.e.referencias, cambios);
  await entrada(dueno(), {
    bodegaId,
    fecha: '2026-03-01',
    renglones: [{ articuloId, cantidad: '200', costoTotal: '400.00' }],
  });
  await contarYCerrar({ bodegaId, articuloId }, '200', '2026-03-05');
  return { bodegaId, articuloId };
}

async function contarYCerrar({ bodegaId, articuloId }: Caso, contado: string, fecha: string) {
  const abierto = await abrirConteo(dueno(), bodegaId, { fecha });
  expect(abierto.estado, JSON.stringify(abierto.cuerpo)).toBe(201);
  await contar(dueno(), abierto.cuerpo.id, { articuloId, contado });
  const cerrado = await cerrarConteo(dueno(), abierto.cuerpo.id);
  expect(cerrado.estado, JSON.stringify(cerrado.cuerpo)).toBe(200);
  return cerrado.cuerpo;
}

async function dictaminar({ articuloId }: Caso, porcentaje = '2') {
  const subido = await dueno().subirImagen('POST', `${MERMAS}/dictamenes`, pdf('dictamen.pdf'));
  const creado = await dueno().post(MERMAS, {
    respaldo: 'dictamen',
    emisor: 'Instituto de Alimentos',
    tipoDeEmisor: 'institucion',
    fechaDelDictamen: '2026-01-15',
    archivoId: subido.cuerpo.archivoId,
    valeDesde: '2026-02-01',
    articulos: [{ articuloId, porcentaje }],
  });
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
}

const vender = ({ bodegaId, articuloId }: Caso, cantidad: string, ventaId: string) =>
  mediador.enviar(operador, 'inventarios.registrar_salida_por_venta', {
    origen: { modulo: 'cuentas-por-cobrar', documentoId: ventaId },
    bodegaId,
    fecha: '2026-03-08',
    renglones: [{ articuloId, cantidad }],
  });

const anularVenta = (ventaId: string) =>
  mediador.enviar(operador, 'inventarios.anular_documento_de_origen', {
    origen: { modulo: 'cuentas-por-cobrar', documentoId: ventaId },
    clase: 'salida_por_venta',
    motivo: 'La venta se anuló',
  });

/** El ajuste por aprobar de la bodega. */
async function ajusteDe({ bodegaId }: Caso) {
  const lista = await dueno().get(`${AJUSTES}?bodegaId=${bodegaId}&estado=por_aprobar`);
  expect(lista.cuerpo).toHaveLength(1);
  return lista.cuerpo[0];
}

const cuadra = async () => expect(await cuadreDelKardex(c.e.cuenta.empresaId)).toEqual([]);

describe('merma normal al cerrar un conteo', () => {
  it('sin porcentaje, el faltante queda como siempre', async () => {
    const caso = await prepararCaso({ esPerecedero: true });
    await vender(caso, '118', crypto.randomUUID());
    await contarYCerrar(caso, '79.5', '2026-03-10');

    const ajuste = await ajusteDe(caso);
    expect(ajuste.mermas).toEqual([]);
    expect(ajuste.lineas).toMatchObject([{ cantidad: '-2.5000', causa: 'sin_causa_exceptuada' }]);
    const aprobado = (await aprobarAjuste(c.aprobador, ajuste.id)).cuerpo;
    expect(aprobado.lineas).toMatchObject([{ requiereFactura: true, ivaPorConfirmar: false }]);
    expect(aprobado.lineas[0].costoTotal).toBe('5.00');
  });

  it('separa hasta el porcentaje de lo vendido y deja el resto como faltante', async () => {
    const caso = await prepararCaso({ esPerecedero: true });
    await dictaminar(caso);
    await vender(caso, '118', crypto.randomUUID());
    await contarYCerrar(caso, '79.5', '2026-03-10');

    const ajuste = await ajusteDe(caso);
    expect(ajuste.lineas).toMatchObject([
      { cantidad: '-2.3600', causa: 'merma_normal' },
      { cantidad: '-0.1400', causa: 'sin_causa_exceptuada' },
    ]);
    expect(ajuste.mermas).toMatchObject([
      { porcentaje: '2.000', vendido: '118.0000', falto: '2.5000', tope: '2.3600', sinMermaPor: null },
    ]);
    const aprobado = (await aprobarAjuste(c.aprobador, ajuste.id)).cuerpo;
    expect(aprobado.lineas).toMatchObject([
      { requiereFactura: false, ivaPorConfirmar: true, costoTotal: '4.72' },
      { requiereFactura: true, ivaPorConfirmar: false, costoTotal: '0.28' },
    ]);
    await cuadra();

    const reporte = await dueno().get(
      '/api/inventarios/reportes/faltantes-en-conteos?desde=2026-03-01&hasta=2026-03-31',
    );
    expect(reporte.estado, JSON.stringify(reporte.cuerpo)).toBe(200);
    expect(JSON.stringify(reporte.cuerpo)).toContain('118.0000');

    const periodo = 'desde=2026-03-01&hasta=2026-03-31';
    const ajustes = (await dueno().get(`/api/inventarios/reportes/ajustes-y-faltantes?${periodo}`)).cuerpo;
    // 12 % de Q4.72 de la merma de este caso.
    expect(JSON.stringify(ajustes)).toContain('"ivaPorConfirmar":"0.57"');
    const mira = await crearUsuarioConPermisos(entorno, c.e.cuenta, {
      nombres: 'Mira',
      apellidos: 'Reportes',
      permisos: ['inventarios.reportes.ver', 'inventarios.bodegas.ver-todas'],
    });
    const sinCostos = await mira.get(`/api/inventarios/reportes/ajustes-y-faltantes?${periodo}`);
    expect(sinCostos.estado, JSON.stringify(sinCostos.cuerpo)).toBe(200);
    expect(JSON.stringify(sinCostos.cuerpo)).not.toContain('ivaPorConfirmar');
  });

  it('un artículo que no es perecedero queda con «Requiere factura» aunque haya dictamen', async () => {
    const caso = await prepararCaso();
    await dictaminar(caso);
    await vender(caso, '100', crypto.randomUUID());
    await contarYCerrar(caso, '99', '2026-03-10');

    const ajuste = await ajusteDe(caso);
    expect(ajuste.lineas).toMatchObject([{ cantidad: '-1.0000', causa: 'merma_normal' }]);
    const aprobado = (await aprobarAjuste(c.aprobador, ajuste.id)).cuerpo;
    expect(aprobado.lineas).toMatchObject([{ requiereFactura: true, ivaPorConfirmar: false }]);
  });

  it('si la venta se anula antes de aprobar, pide volver a calcular y solo baja', async () => {
    const caso = await prepararCaso({ esPerecedero: true });
    await dictaminar(caso);
    const ventaId = crypto.randomUUID();
    await vender(caso, '100', ventaId);
    await vender(caso, '50', crypto.randomUUID());
    await contarYCerrar(caso, '46', '2026-03-10');
    await anularVenta(ventaId);

    const ajuste = await ajusteDe(caso);
    const rechazado = await aprobarAjuste(c.aprobador, ajuste.id);
    expect(rechazado.cuerpo.error.codigo).toBe('merma_cambio');
    const recalculado = await c.aprobador.post(`${AJUSTES}/${ajuste.id}/recalcular-merma`, {});
    expect(recalculado.estado, JSON.stringify(recalculado.cuerpo)).toBe(200);
    expect(recalculado.cuerpo.lineas).toMatchObject([
      { cantidad: '-1.0000', causa: 'merma_normal' },
      { cantidad: '-1.0000', causa: 'sin_causa_exceptuada' },
      { cantidad: '-2.0000', causa: 'sin_causa_exceptuada' },
    ]);
    expect((await aprobarAjuste(c.aprobador, ajuste.id)).estado).toBe(200);
    await cuadra();
  });

  it('la merma no se elige a mano', async () => {
    const caso = await prepararCaso();
    const manual = await registrarAjuste(dueno(), {
      bodegaId: caso.bodegaId,
      fecha: '2026-03-10',
      lineas: [{ articuloId: caso.articuloId, cantidad: '-1', causa: 'merma_normal' }],
    });
    expect(manual.estado).toBe(400);
  });
});
