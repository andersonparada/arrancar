import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { sumarDias } from '../modulos/core/calendario/dominio/fecha-iso.js';
import { P, VENTAS, ventaDe } from './ventas-y-cobros.soporte.js';
import {
  anular,
  articuloALaVenta,
  autorizarVencido,
  crearProducto,
  existenciaDe,
  ingresar,
  prepararDescarga,
  salidasDe,
  vender,
  type EscenarioConDescarga,
} from './ventas-con-descarga.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { revisarMes } from './soporte/escenario-de-cierres.js';
import { HOY, primerDiaDelMes } from './soporte/escenario-de-documentos.js';
import { crearArticulo } from './soporte/escenario-de-kardex.js';

const entorno = usarEntornoApi();
const BANDEJA = `/api/${P}/por-descargar`;
let e: EscenarioConDescarga;

beforeAll(async () => {
  e = await prepararDescarga(entorno, 'Pendientes');
});

const bandeja = async (estado = 'pendiente') => (await e.cuenta.propietario.get(`${BANDEJA}?estado=${estado}`)).cuerpo;

async function lineaDeLaVenta(ventaId: string, estado = 'pendiente') {
  const lineas = (await bandeja(estado)).lineas as { ventaId: string; lineaId: string }[];
  return lineas.find((linea) => linea.ventaId === ventaId)!;
}

const descargar = async (lineas: Record<string, unknown>[]) =>
  (await e.cuenta.propietario.post(BANDEJA, { lineas })).cuerpo;

async function hallazgosDelMes(): Promise<string[]> {
  const revision = await revisarMes(e.cuenta.propietario, primerDiaDelMes(0));
  expect(revision.estado, JSON.stringify(revision.cuerpo)).toBe(200);
  return (revision.cuerpo.hallazgos as { codigo: string }[]).map((hallazgo) => hallazgo.codigo);
}

describe('la bandeja «Por descargar»', () => {
  it('muestra lo pendiente, bloquea el cierre y descarga cuando ya hay existencia', async () => {
    // Sin ningún movimiento de inventario no hay mes que cerrar.
    await articuloALaVenta(e, 1);
    const { articuloId, productoId } = await articuloALaVenta(e, 0);
    const venta = (await vender(e, [productoId])).cuerpo;
    const { lineaId } = await lineaDeLaVenta(venta.id);

    const antes = await lineaDeLaVenta(venta.id);
    const bloqueado = await hallazgosDelMes();
    const sinExistencia = await descargar([{ lineaId }]);
    await ingresar(e, { articuloId, cantidad: 5 });
    const hecha = await descargar([{ lineaId }]);

    expect(antes).toMatchObject({ dias: 0, fechaDeDescarga: HOY, disponible: '0.0000', problema: null });
    expect(bloqueado).toContain('descargas_pendientes');
    expect(sinExistencia).toMatchObject([{ descargada: false, codigo: 'sin_existencia' }]);
    expect(hecha).toMatchObject([{ descargada: true }]);
    expect(await existenciaDe(articuloId)).toBe(3);
    expect(await salidasDe(lineaId)).toHaveLength(1);
    expect(await hallazgosDelMes()).not.toContain('descargas_pendientes');
  });

  it('al anular, también vuelve lo que se descargó después', async () => {
    const con = await articuloALaVenta(e, 10);
    const sin = await articuloALaVenta(e, 0);
    const venta = (await vender(e, [con.productoId, sin.productoId])).cuerpo;
    const { lineaId } = await lineaDeLaVenta(venta.id);
    await ingresar(e, { articuloId: sin.articuloId, cantidad: 2 });
    await descargar([{ lineaId }]);

    const anulada = await anular(e, venta, { mercaderia: { volvio: true } });

    expect(anulada.estado).toBe(200);
    expect(await existenciaDe(con.articuloId)).toBe(10);
    expect(await existenciaDe(sin.articuloId)).toBe(2);
    expect(await salidasDe(lineaId)).toEqual([expect.objectContaining({ estado: 'anulado' })]);
    expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
  });

  it('lo que se anuló sin descargar queda a la vista', async () => {
    const { productoId } = await articuloALaVenta(e, 0);
    const venta = (await vender(e, [productoId])).cuerpo;
    const { lineaId } = await lineaDeLaVenta(venta.id);

    await anular(e, venta, { mercaderia: { volvio: true } });
    const resultado = await descargar([{ lineaId }]);

    expect(await lineaDeLaVenta(venta.id, 'sin_descargar')).toMatchObject({ lineaId });
    expect(resultado).toMatchObject([{ descargada: false, codigo: 'linea_no_pendiente' }]);
  });

  it('exige su permiso', async () => {
    const respuesta = await e.vendedor.post(BANDEJA, { lineas: [{ lineaId: randomUUID() }] });

    expect(respuesta.estado).toBe(403);
  });
});

describe('lote vencido al descargar', () => {
  it('se bloquea; con «autorizar» sale con otra persona, motivo y rastro', async () => {
    const articuloId = await crearArticulo(e.cuenta.propietario, e.referencias, {
      manejaLotes: true,
      manejaVencimiento: false,
    });
    const lote = async (codigo: string, fechaDeVencimiento: string) =>
      (
        await e.cuenta.propietario.post(`/api/inventarios/articulos/${articuloId}/lotes`, {
          codigo,
          fechaDeVencimiento,
        })
      ).cuerpo.id as string;
    const nuevo = await lote('NUEVO', sumarDias(HOY, 30));
    const loteId = await lote('VIEJO', sumarDias(HOY, -1));
    const productoId = await crearProducto(e, { articuloId });
    const venta = (
      await e.vendedor.post(
        VENTAS,
        ventaDe(e, {
          lineas: [{ productoId, loteId: nuevo, cantidad: '2' }],
          pagos: [{ medioId: e.medios.efectivo, monto: '20.00' }],
        }),
      )
    ).cuerpo;
    const { lineaId } = await lineaDeLaVenta(venta.id);
    await ingresar(e, { articuloId, cantidad: 5, loteId });

    const lotes = [{ loteId, cantidad: '2' }];
    const bloqueada = await descargar([{ lineaId, lotes }]);
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
    await entorno.soporte.put(`/api/configuracion/${P}.inventario.lote_vencido`, {
      nivel: 'empresa',
      valor: 'autorizar',
      motivo: 'Prueba',
    });
    const sinAutorizar = await descargar([{ lineaId, lotes }]);
    const motivo = { motivoDeLoteVencido: 'reproceso' };
    const autorizacion = await autorizarVencido(
      e,
      { tipo: 'descarga', lineaId, lotes, ...motivo },
      { quien: e.cuenta.propietario },
    );
    const autorizacionDeLoteVencidoId = autorizacion.cuerpo.autorizacionId as string;
    const hecha = await descargar([{ lineaId, lotes, autorizacionDeLoteVencidoId, ...motivo }]);

    expect(bloqueada).toMatchObject([{ codigo: 'lote_vencido' }]);
    expect(sinAutorizar).toMatchObject([{ codigo: 'autorizacion_de_lote_vencido_requerida' }]);
    expect(hecha).toMatchObject([{ descargada: true }]);
    const [rastro] = await comoPropietario<{ motivo: string }>(
      `select motivo from core.auditoria where registro_id = $1 and accion = 'ajustar'`,
      [venta.id],
    );
    expect(rastro!.motivo).toContain('Reproceso');
  });
});
