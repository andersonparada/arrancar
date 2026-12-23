/**
 * VCJ-4j (J-P1): el ajuste y la salida especial que dejó una venta anulada se anulan desde Inventarios, con los
 * controles de siempre. Nadie anula solo un ajuste que registró.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { P, VENTAS } from './ventas-y-cobros.soporte.js';
import {
  anular,
  anuladasConSalidaVigente,
  articuloALaVenta,
  darPermiso,
  existenciaDe,
  prepararDescarga,
  quitarPermiso,
  vender,
  type EscenarioConDescarga,
} from './ventas-con-descarga.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  AJUSTES,
  anularAjuste,
  aprobarAjuste,
  fijarVariable,
  registrarAjuste,
  salidaEspecial,
} from './soporte/escenario-de-ajustes.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { HOY } from './soporte/escenario-de-documentos.js';

const APROBAR = 'inventarios.ajustes.aprobar';
const ANULAR = 'inventarios.ajustes.anular';
const ESPECIAL = 'inventarios.salidas-especiales.crear';
const ANULAR_ESPECIAL = 'inventarios.salidas-especiales.anular';
const MERMA = { volvio: false, causa: 'merma' };
const DONACION = { volvio: false, causa: 'salida_especial', causaConcreta: 'donacion', soporte: 'Acta 1' };
const ESPECIALES = '/api/inventarios/salidas-especiales';

const entorno = usarEntornoApi();
let e: EscenarioConDescarga;
/** Alguien distinto de quien anula la venta, con los permisos de anular; y alguien que solo mira. */
let anulador: ClienteApi;
let anuladorId: string;
let soloMira: ClienteApi;

const darBodega = (usuarioId: string) =>
  comoPropietario(`insert into inventarios.accesos_a_bodegas (bodega_id, usuario_id, empresa_id) values ($1, $2, $3)`, [
    e.bodegaId,
    usuarioId,
    e.cuenta.empresaId,
  ]);

beforeAll(async () => {
  e = await prepararDescarga(entorno, 'Anulables');
  for (const permiso of [APROBAR, ESPECIAL]) await darPermiso(e, e.encargadoId, permiso);
  const usuario = (nombres: string, permisos: string[]) =>
    crearUsuarioConPermisos(entorno, e.cuenta, { nombres, apellidos: 'Anulables', permisos });
  const ver = ['inventarios.ajustes.ver'];
  anulador = await usuario('Anula documentos', [...ver, ANULAR, ANULAR_ESPECIAL]);
  soloMira = await usuario('Solo mira', ver);
  anuladorId = (await anulador.get('/api/sesion')).cuerpo.usuario.id as string;
  await darBodega(anuladorId);
});

async function anulada(mercaderia: Record<string, unknown>) {
  const { articuloId, productoId } = await articuloALaVenta(e, 10);
  const venta = (await vender(e, [productoId])).cuerpo;
  const respuesta = await anular(e, venta, { mercaderia });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return { articuloId, venta, documento: respuesta.cuerpo.documentosDeInventario[0] };
}

const ventaActual = async (id: string) => (await e.cuenta.propietario.get(`${VENTAS}/${id}`)).cuerpo;
const anularEspecial = (documentoId: string, motivo = 'La causa estaba mal', quien = e.cuenta.propietario) =>
  quien.post(`${ESPECIALES}/${documentoId}/anular`, { motivo });
const auditoriaDe = (registroId: string) =>
  comoPropietario<{ recurso: string }>(
    `select recurso from core.auditoria where registro_id = $1 and accion = 'anular' order by recurso`,
    [registroId],
  );

describe('anular desde Inventarios lo que dejó una venta anulada', () => {
  it('el ajuste: vuelve la existencia, avisa, la venta no cambia y luego se registra el documento correcto', async () => {
    const { articuloId, venta, documento } = await anulada(MERMA);
    const antes = await ventaActual(venta.id);

    const respuesta = await anularAjuste(e.cuenta.propietario, documento.ajusteId, 'Se lo llevó el dueño');
    const despues = await ventaActual(venta.id);
    const correcto = await salidaEspecial(e.cuenta.propietario, {
      bodegaId: e.bodegaId,
      fecha: HOY,
      articuloId,
      cantidad: '2',
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.avisos.join(' ')).toContain('vuelve a contar como existencia');
    expect(despues).toMatchObject({
      estado: 'anulada',
      destinoDeLaMercaderia: antes.destinoDeLaMercaderia,
      causaDelDestino: antes.causaDelDestino,
      documentosDeInventario: [{ estado: 'anulado' }],
    });
    expect(await auditoriaDe(documento.ajusteId)).toEqual([{ recurso: 'inventarios.ajustes' }]);
    expect(await anuladasConSalidaVigente(e.cuenta.empresaId)).toEqual([]);
    expect(correcto.estado, JSON.stringify(correcto.cuerpo)).toBe(201);
    expect(await existenciaDe(articuloId)).toBe(8);
  });

  it('el reporte de un faltante anulado no dice «Pendiente»', async () => {
    const { documento } = await anulada(MERMA);
    await anularAjuste(e.cuenta.propietario, documento.ajusteId);

    const reporte = await e.cuenta.propietario.get(
      `/api/inventarios/reportes/ajustes-y-faltantes?desde=${HOY}&hasta=${HOY}`,
    );

    expect(JSON.stringify(reporte.cuerpo)).toContain('No aplica (anulado)');
  });

  it('la salida especial: vuelve la existencia, avisa y queda la auditoría', async () => {
    const { articuloId, venta, documento } = await anulada(DONACION);

    const respuesta = await anularEspecial(documento.documentoId);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.avisos.join(' ')).toContain('La venta sigue anulada.');
    expect(await existenciaDe(articuloId)).toBe(10);
    expect(await ventaActual(venta.id)).toMatchObject({
      estado: 'anulada',
      documentosDeInventario: [{ estado: 'anulado' }],
    });
    expect(await auditoriaDe(documento.documentoId)).toEqual([{ recurso: 'inventarios.salidas-especiales' }]);
  });
});

describe('nadie anula solo un ajuste que registró', () => {
  beforeAll(async () => {
    for (const permiso of [ANULAR, ANULAR_ESPECIAL]) await darPermiso(e, e.vendedorId, permiso);
    await darPermiso(e, e.encargadoId, ANULAR);
  });

  it('quien anuló la venta no anula su ajuste; quien la autorizó sí', async () => {
    await comoPropietario(
      `insert into inventarios.accesos_a_bodegas (bodega_id, usuario_id, empresa_id) values ($1, $2, $3)`,
      [e.bodegaId, e.encargadoId, e.cuenta.empresaId],
    );
    const { documento } = await anulada(MERMA);

    const propio = await anularAjuste(e.vendedor, documento.ajusteId);
    const otro = await anularAjuste(e.encargado, documento.ajusteId);

    expect(propio.cuerpo.error.codigo).toBe('anular_lo_propio');
    expect(propio.cuerpo.error.mensaje).toContain('Usted anuló esa venta');
    expect(otro.estado, JSON.stringify(otro.cuerpo)).toBe(200);
  });

  it.each([
    ['inventarios.ajustes.aprobar_lo_propio', true],
    ['inventarios.ajustes.requiere_aprobacion', false],
  ])('con %s = %s quien anuló la venta sí lo anula', async (clave, valor) => {
    const { documento } = await anulada(MERMA);
    await fijarVariable(entorno, e, { clave, valor });

    const respuesta = await anularAjuste(e.vendedor, documento.ajusteId);
    await fijarVariable(entorno, e, { clave, valor: null });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  });

  it('un sobrante manual tampoco lo anula quien lo registró', async () => {
    const { articuloId } = await articuloALaVenta(e, 10);
    await darPermiso(e, e.vendedorId, 'inventarios.ajustes.crear');
    const registrado = await registrarAjuste(e.vendedor, {
      bodegaId: e.bodegaId,
      fecha: HOY,
      lineas: [{ articuloId, cantidad: '1', costoTotal: '2.00' }],
    });
    expect((await aprobarAjuste(e.cuenta.propietario, registrado.cuerpo.id)).estado).toBe(200);

    const propio = await anularAjuste(e.vendedor, registrado.cuerpo.id);
    const otro = await anularAjuste(e.encargado, registrado.cuerpo.id);

    expect(propio.cuerpo.error.mensaje).toContain('Usted registró este ajuste');
    expect(otro.estado, JSON.stringify(otro.cuerpo)).toBe(200);
  });
});

type Documento = { documentoId: string; ajusteId: string };

/** Las dos clases van por casos de uso distintos (`AnularAjuste` y `AnularDocumento`): los controles, en las dos. */
const CLASES = [
  {
    clase: 'el ajuste',
    mercaderia: MERMA,
    anular: (quien: ClienteApi, documento: Documento, motivo = 'La causa estaba mal') =>
      anularAjuste(quien, documento.ajusteId, motivo),
  },
  {
    clase: 'la salida especial',
    mercaderia: DONACION,
    anular: (quien: ClienteApi, documento: Documento, motivo = 'La causa estaba mal') =>
      anularEspecial(documento.documentoId, motivo, quien),
  },
];

describe.each(CLASES)('los controles de siempre en $clase', ({ mercaderia, anular: anularDocumento }) => {
  it('sin permiso, sin motivo, con la bodega ajena o en conteo no se anula', async () => {
    const { articuloId, documento } = await anulada(mercaderia);
    const sinPermiso = await anularDocumento(soloMira, documento);
    const sinMotivo = await anularDocumento(anulador, documento, ' ');
    await comoPropietario('delete from inventarios.accesos_a_bodegas where usuario_id = $1', [anuladorId]);
    const sinBodega = await anularDocumento(anulador, documento);
    await darBodega(anuladorId);
    const conteo = await e.cuenta.propietario.post('/api/inventarios/conteos', {
      ...{ bodegaId: e.bodegaId, categoriaId: null, fecha: HOY, participantes: null, observaciones: null },
    });
    expect(conteo.estado, JSON.stringify(conteo.cuerpo)).toBe(201);

    const enConteo = await anularDocumento(anulador, documento);
    await e.cuenta.propietario.post(`/api/inventarios/conteos/${conteo.cuerpo.id}/anular`, { motivo: 'Prueba' });

    expect(sinPermiso.estado).toBe(403);
    expect(sinMotivo.estado).toBe(400);
    expect(sinBodega.estado).toBe(404);
    expect(enConteo.cuerpo.error.codigo).toBe('bodega_en_conteo');
    expect(await existenciaDe(articuloId)).toBe(8);
  });

  it('con el mes del documento cerrado no se anula', async () => {
    const { articuloId, documento } = await anulada(mercaderia);
    await comoPropietario(
      `insert into inventarios.cierres (empresa_id, periodo, estado, cerrado_en, cerrado_por, metodo, valor_total, articulos_con_existencia)
       values ($1, date_trunc('month', $2::date), 'cerrado', now(), $3, 'promedio_ponderado', 0, 0)`,
      [e.cuenta.empresaId, HOY, e.encargadoId],
    );

    const respuesta = await anularDocumento(anulador, documento);
    await comoPropietario('delete from inventarios.cierres where empresa_id = $1', [e.cuenta.empresaId]);

    expect(respuesta.cuerpo.error.codigo).toBe('mes_cerrado');
    expect(await existenciaDe(articuloId)).toBe(8);
  });
});

describe('los módulos apagados', () => {
  it('con Ventas y cobros apagado se anula; con Inventarios apagado, no', async () => {
    const primera = await anulada(DONACION);
    const segunda = await anulada(DONACION);
    const modulo = (clave: string) => `/api/plataforma/cuentas/${e.cuenta.cuentaId}/modulos/${clave}`;
    expect((await entorno.soporte.delete(modulo(P))).estado).toBeLessThan(300);
    const sinVentas = await anularEspecial(primera.documento.documentoId);
    expect((await entorno.soporte.delete(modulo('inventarios'))).estado).toBeLessThan(300);
    const sinInventarios = await anularEspecial(segunda.documento.documentoId);
    for (const clave of ['inventarios', P]) await entorno.soporte.put(modulo(clave), {});

    expect(sinVentas.estado, JSON.stringify(sinVentas.cuerpo)).toBe(200);
    expect(sinInventarios.estado).toBe(403);
    await quitarPermiso(e, e.vendedorId, ANULAR_ESPECIAL);
    const vigente = await e.cuenta.propietario.get(`${AJUSTES}`);
    expect(vigente.estado).toBe(200);
  });
});
