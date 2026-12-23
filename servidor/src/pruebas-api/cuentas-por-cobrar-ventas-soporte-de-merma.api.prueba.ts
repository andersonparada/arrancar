/**
 * El acta o la denuncia de una merma al anular una venta (VCJ-4j): se sube antes, todas las líneas del ajuste la
 * comparten y, si falta el archivo, se completa después en Inventarios (CT-INV-b).
 */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { VENTAS } from './ventas-y-cobros.soporte.js';
import {
  anular,
  articuloALaVenta,
  darPermiso,
  prepararDescarga,
  vender,
  type EscenarioConDescarga,
} from './ventas-con-descarga.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { AJUSTES } from './soporte/escenario-de-ajustes.js';
import { crearImagenPng } from './soporte/imagenes.js';

const ROBO = { volvio: false, causa: 'merma', causaConcreta: 'robo_o_hurto' };

const entorno = usarEntornoApi();
let e: EscenarioConDescarga;

beforeAll(async () => {
  e = await prepararDescarga(entorno, 'Soportes');
  await darPermiso(e, e.encargadoId, 'inventarios.ajustes.aprobar');
});

/** Una venta de dos unidades de un artículo con diez en la bodega. */
async function ventaConMercaderia(lineas = 1) {
  const { productoId } = await articuloALaVenta(e, 10);
  return { venta: (await vender(e, Array<string>(lineas).fill(productoId))).cuerpo };
}

describe('soporte de la merma', () => {
  const subir = async () =>
    (await e.vendedor.subirImagen('POST', `${VENTAS}/soportes-de-merma`, await crearImagenPng())).cuerpo
      .archivoId as string;

  it('con número y archivo, todas las líneas comparten el acta y no requiere factura', async () => {
    const { venta } = await ventaConMercaderia(2);
    const soporteArchivoId = await subir();

    const anulada = await anular(e, venta, {
      mercaderia: { ...ROBO, soporteNumero: 'MP-1', soporteArchivoId },
    });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(anulada.cuerpo.documentosDeInventario).toMatchObject([{ requiereFactura: false }]);
    const lineas = await comoPropietario<{ con_soporte: boolean }>(
      'select con_soporte from inventarios.lineas_de_ajuste where soporte_archivo_id = $1',
      [soporteArchivoId],
    );
    expect(lineas).toEqual([{ con_soporte: true }, { con_soporte: true }]);
  });

  it('un archivo sin número o ya usado se rechaza', async () => {
    const usado = await subir();
    const primera = await ventaConMercaderia();
    await anular(e, primera.venta, { mercaderia: { ...ROBO, soporteNumero: 'MP-2', soporteArchivoId: usado } });
    const { venta } = await ventaConMercaderia();

    const sinNumero = await anular(e, venta, { mercaderia: { ...ROBO, soporteArchivoId: await subir() } });
    const repetido = await anular(e, venta, {
      mercaderia: { ...ROBO, soporteNumero: 'MP-3', soporteArchivoId: usado },
    });
    const inexistente = await anular(e, venta, {
      mercaderia: { ...ROBO, soporteNumero: 'MP-3', soporteArchivoId: randomUUID() },
    });

    expect(sinNumero.cuerpo.error.codigo).toBe('soporte_sin_numero');
    expect(repetido.cuerpo.error.codigo).toBe('soporte_no_valido');
    expect(inexistente.cuerpo.error.codigo).toBe('soporte_no_valido');
  });

  it('sin el archivo se avisa y se completa después en Inventarios', async () => {
    const { venta } = await ventaConMercaderia();
    const anulada = await anular(e, venta, { mercaderia: { ...ROBO, soporteNumero: 'MP-4' } });
    const { ajusteId } = anulada.cuerpo.documentosDeInventario[0];
    const ajuste = (await e.cuenta.propietario.get(`${AJUSTES}/${ajusteId}`)).cuerpo;

    const completado = await e.cuenta.propietario.subirImagen(
      'POST',
      `${AJUSTES}/${ajusteId}/lineas/${ajuste.lineas[0].id}/soporte-posterior?soporteNumero=MP-4`,
      await crearImagenPng(),
    );

    expect(anulada.cuerpo.avisos.join(' ')).toContain('consulte a su contador');
    expect(completado.estado, JSON.stringify(completado.cuerpo)).toBe(200);
    expect(completado.cuerpo).toMatchObject({ requiereFactura: true, lineas: [{ conSoporte: true }] });
  });
});
