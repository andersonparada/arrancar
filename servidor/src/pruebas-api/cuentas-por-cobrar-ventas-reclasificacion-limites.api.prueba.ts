/**
 * VCJ-4j, pruebas de J.12 y del representante: lo que la orden rechaza sin dejar nada a medias, los artículos y líneas
 * especiales, y el mes cerrado.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { autorizarVenta, VENTAS } from './ventas-y-cobros.soporte.js';
import {
  anular,
  anularConMerma,
  articuloALaVenta,
  huellaDeMerma,
  crearProducto,
  darAccesoALaBodega,
  darPermiso,
  estados,
  existenciaDe,
  ingresar,
  prepararDescarga,
  quitarAccesoALaBodega,
  salidasDe,
  vender,
  type EscenarioConDescarga,
} from './ventas-con-descarga.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cerrarMes } from './soporte/escenario-de-cierres.js';
import { HOY, primerDiaDelMes } from './soporte/escenario-de-documentos.js';
import { crearArticulo, entrada } from './soporte/escenario-de-kardex.js';
import { crearImagenPng } from './soporte/imagenes.js';

const MERMA = { volvio: false, causa: 'merma' };
const DONACION = { volvio: false, causa: 'salida_especial', causaConcreta: 'donacion', soporte: 'Acta 1' };
const APROBAR = 'inventarios.ajustes.aprobar';

const entorno = usarEntornoApi();
let e: EscenarioConDescarga;

beforeAll(async () => {
  e = await prepararDescarga(entorno, 'Limites');
  for (const permiso of [APROBAR, 'inventarios.salidas-especiales.crear']) await darPermiso(e, e.encargadoId, permiso);
});

async function ventaConMercaderia() {
  const { articuloId, productoId } = await articuloALaVenta(e, 10);
  return { articuloId, productoId, venta: (await vender(e, [productoId])).cuerpo };
}

/** Todo sigue como antes: la venta vigente, su salida vigente y la existencia sin moverse. */
async function nadaCambio(venta: { id: string }, articuloId: string) {
  const [fila] = await comoPropietario<{ estado: string }>(
    'select estado from cuentas_por_cobrar.ventas where id = $1',
    [venta.id],
  );
  expect(fila!.estado).toBe('vigente');
  expect(await salidasDe(venta.id)).toEqual([expect.objectContaining({ estado: 'vigente' })]);
  expect(await existenciaDe(articuloId)).toBe(8);
}

describe('lo que se rechaza sin dejar nada a medias', () => {
  it('sin el permiso de aprobar, la autorización queda sin gastar', async () => {
    const { articuloId, venta } = await ventaConMercaderia();
    await comoPropietario('delete from core.usuario_permisos where usuario_id = $1 and permiso = $2', [
      e.encargadoId,
      APROBAR,
    ]);
    const autorizacionId = await autorizarVenta(e, huellaDeMerma(venta));

    const rechazada = await anularConMerma(e, venta, { autorizacionId });
    await nadaCambio(venta, articuloId);
    await darPermiso(e, e.encargadoId, APROBAR);
    const despues = await anularConMerma(e, venta, { autorizacionId });

    expect(rechazada.cuerpo.error.codigo).toBe('falta_permiso_para_reclasificar');
    expect(despues.estado, JSON.stringify(despues.cuerpo)).toBe(200);
  });

  it('quien no ve la bodega, con merma o con salida especial', async () => {
    const { articuloId, venta } = await ventaConMercaderia();
    await quitarAccesoALaBodega(e);

    const merma = await anular(e, venta, { mercaderia: MERMA });
    const donacion = await anular(e, venta, { mercaderia: DONACION });
    await darAccesoALaBodega(e);

    expect(merma.cuerpo.error.codigo).toBe('usuario_sin_bodega_de_la_caja');
    expect(donacion.cuerpo.error.codigo).toBe('usuario_sin_bodega_de_la_caja');
    await nadaCambio(venta, articuloId);
  });

  it('con la bodega inactiva o en conteo', async () => {
    const { articuloId, venta } = await ventaConMercaderia();
    const activar = (activo: boolean) =>
      comoPropietario('update inventarios.bodegas set activo = $2 where id = $1', [e.bodegaId, activo]);
    await activar(false);
    const inactiva = await anular(e, venta, { mercaderia: MERMA });
    await activar(true);
    const conteo = await e.cuenta.propietario.post('/api/inventarios/conteos', {
      bodegaId: e.bodegaId,
      categoriaId: null,
      fecha: HOY,
      participantes: null,
      observaciones: null,
    });
    const enConteo = await anular(e, venta, { mercaderia: MERMA });
    await e.cuenta.propietario.post(`/api/inventarios/conteos/${conteo.cuerpo.id}/anular`, { motivo: 'Prueba' });

    expect(inactiva.estado).toBeGreaterThanOrEqual(400);
    expect(enConteo.cuerpo.error.codigo).toBe('bodega_en_conteo');
    await nadaCambio(venta, articuloId);
  });

  it('con el mes de hoy cerrado', async () => {
    const { articuloId, venta } = await ventaConMercaderia();
    await comoPropietario(
      `insert into inventarios.cierres (empresa_id, periodo, estado, cerrado_en, cerrado_por, metodo, valor_total, articulos_con_existencia)
       values ($1, date_trunc('month', $2::date), 'cerrado', now(), $3, 'promedio_ponderado', 0, 0)`,
      [e.cuenta.empresaId, HOY, e.encargadoId],
    );

    const respuesta = await anular(e, venta, { mercaderia: MERMA });
    await comoPropietario('delete from inventarios.cierres where empresa_id = $1', [e.cuenta.empresaId]);

    expect(respuesta.cuerpo.error.codigo).toBe('mes_cerrado');
    await nadaCambio(venta, articuloId);
  });

  it('con el archivo de otro dueño o de otra empresa', async () => {
    const { articuloId, venta } = await ventaConMercaderia();
    const otra = await prepararDescarga(entorno, 'Ajena');
    const subir = async (escenario: EscenarioConDescarga) =>
      (await escenario.vendedor.subirImagen('POST', `${VENTAS}/soportes-de-merma`, await crearImagenPng())).cuerpo
        .archivoId as string;
    const deOtroDueno = await subir(e);
    await comoPropietario(`update core.archivos set recurso_dueno = 'bancos.movimientos' where id = $1`, [deOtroDueno]);
    const robo = { ...MERMA, causaConcreta: 'robo_o_hurto', soporteNumero: 'MP-9' };

    for (const soporteArchivoId of [deOtroDueno, await subir(otra)]) {
      const respuesta = await anular(e, venta, { mercaderia: { ...robo, soporteArchivoId } });
      expect(respuesta.cuerpo.error.codigo).toBe('soporte_no_valido');
    }
    await nadaCambio(venta, articuloId);
  });
});

describe('artículos y líneas especiales', () => {
  it('con lotes e inactivo: la pérdida sí se registra, del mismo lote', async () => {
    const articuloId = await crearArticulo(e.cuenta.propietario, e.referencias, { manejaLotes: true });
    const lote = await e.cuenta.propietario.post(`/api/inventarios/articulos/${articuloId}/lotes`, {
      codigo: 'L-1',
      fechaDeVencimiento: null,
    });
    await ingresar(e, { articuloId, cantidad: 10, loteId: lote.cuerpo.id });
    const productoId = await crearProducto(e, { articuloId });
    const venta = await e.vendedor.post(VENTAS, {
      ...{ cajaId: e.cajaId, formaId: e.formaId, claveDeIdempotencia: crypto.randomUUID() },
      lineas: [{ productoId, loteId: lote.cuerpo.id, cantidad: '2' }],
      pagos: [{ medioId: e.medios.efectivo, monto: '20.00' }],
    });
    await comoPropietario('update inventarios.articulos set activo = false where id = $1', [articuloId]);

    const anulada = await anular(e, venta.cuerpo, { mercaderia: MERMA });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(await existenciaDe(articuloId)).toBe(8);
    const movimientos = await comoPropietario<{ lote_id: string }>(
      `select m.lote_id from inventarios.movimientos m join inventarios.documentos d on d.id = m.documento_id
        where d.clase = 'ajuste' and d.documento_de_origen_id = $1`,
      [venta.cuerpo.id],
    );
    expect(movimientos).toEqual([{ lote_id: lote.cuerpo.id }]);
  });

  it('líneas descargadas y pendientes mezcladas: solo lo descargado deja documento', async () => {
    const con = await articuloALaVenta(e, 10);
    const sin = await articuloALaVenta(e, 0);
    const venta = (await vender(e, [con.productoId, sin.productoId])).cuerpo;

    const anulada = await anular(e, venta, { mercaderia: MERMA });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(estados(anulada.cuerpo).sort()).toEqual(['no_aplica', 'revertida']);
    expect(anulada.cuerpo.documentosDeInventario).toHaveLength(1);
    expect(await existenciaDe(con.articuloId)).toBe(8);
    expect(await existenciaDe(sin.articuloId)).toBe(0);
  });

  it('salida especial con el mes de la venta cerrado: devolución y salida de hoy, misma existencia', async () => {
    const mesAnterior = primerDiaDelMes(-1);
    const { articuloId, productoId } = await articuloALaVenta(e, 0);
    await entrada(e.cuenta.propietario, {
      bodegaId: e.bodegaId,
      fecha: mesAnterior,
      renglones: [{ articuloId, cantidad: '10', costoTotal: '20.00' }],
    });
    const venta = await e.cuenta.propietario.post(VENTAS, {
      ...{ cajaId: e.cajaId, formaId: e.formaId, claveDeIdempotencia: crypto.randomUUID() },
      lineas: [{ productoId, cantidad: '2' }],
      pagos: [{ medioId: e.medios.efectivo, monto: '20.00' }],
      fecha: mesAnterior,
      motivoDeRetrofecha: 'Se anotó en papel',
    });
    expect((await cerrarMes(e.cuenta.propietario, mesAnterior)).estado).toBeLessThan(300);

    const anulada = await anular(e, venta.cuerpo, { mercaderia: DONACION, quien: e.cuenta.propietario });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    const documentos = await comoPropietario<{ clase: string; fecha: string }>(
      `select clase, fecha::text from inventarios.documentos
        where documento_de_origen_id = $1 and clase <> 'salida_por_venta' order by clase`,
      [venta.cuerpo.id],
    );
    expect(documentos).toEqual([
      { clase: 'devolucion_de_venta', fecha: HOY },
      { clase: 'salida_especial', fecha: HOY },
    ]);
    expect(await existenciaDe(articuloId)).toBe(8);
    expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
  });
});
