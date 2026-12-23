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
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { AJUSTES, registrarAjuste } from './soporte/escenario-de-ajustes.js';
import { HOY } from './soporte/escenario-de-documentos.js';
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

const subir = async (quien: ClienteApi = e.vendedor) =>
  (await quien.subirImagen('POST', `${VENTAS}/soportes-de-merma`, await crearImagenPng())).cuerpo.archivoId as string;

/** Anula una venta de dos líneas con su acta: el ajuste queda con dos líneas que comparten el archivo. */
async function mermaConActaCompartida(numero: string) {
  const { venta } = await ventaConMercaderia(2);
  const archivoId = await subir();
  const anulada = await anular(e, venta, {
    mercaderia: { ...ROBO, soporteNumero: numero, soporteArchivoId: archivoId },
  });
  expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
  const ajusteId = anulada.cuerpo.documentosDeInventario[0].ajusteId as string;
  const ajuste = (await e.cuenta.propietario.get(`${AJUSTES}/${ajusteId}`)).cuerpo;
  return { ajusteId, archivoId, lineaIds: (ajuste.lineas as { id: string }[]).map(({ id }) => id) };
}

/** Quien no registró el ajuste sube otro archivo y cambia el soporte de la primera línea. */
async function corregirLaPrimera(
  { ajusteId, lineaIds }: { ajusteId: string; lineaIds: string[] },
  tambienLasQueLoComparten: boolean,
) {
  const ruta = `${AJUSTES}/${ajusteId}`;
  const nuevo = await e.cuenta.propietario.subirImagen('POST', `${ruta}/soportes`, await crearImagenPng());
  const corregida = await e.cuenta.propietario.post(`${ruta}/lineas/${lineaIds[0]}/corregir-soporte`, {
    motivo: 'Se subió el acta equivocada',
    soporteNumero: 'MP-NUEVA',
    soporteFecha: null,
    soporteArchivoId: nuevo.cuerpo.archivoId,
    tambienLasQueLoComparten,
  });
  expect(corregida.estado, JSON.stringify(corregida.cuerpo)).toBe(200);
  return nuevo.cuerpo.archivoId as string;
}

const archivosDe = async (lineaIds: string[]) => {
  const filas = await comoPropietario<{ id: string; archivo: string }>(
    'select id, soporte_archivo_id as archivo from inventarios.lineas_de_ajuste where id = any($1)',
    [lineaIds],
  );
  return lineaIds.map((id) => filas.find((fila) => fila.id === id)!.archivo);
};

const desligadosDe = (archivoId: string) =>
  comoPropietario<{ linea: string }>(
    'select linea_de_ajuste_id as linea from inventarios.archivos_desligados where archivo_id = $1',
    [archivoId],
  );

describe('soporte de la merma', () => {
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

describe('el acta que comparten varias líneas', () => {
  it('corregir una línea no cambia la otra', async () => {
    const merma = await mermaConActaCompartida('MP-5');

    const nuevo = await corregirLaPrimera(merma, false);

    expect(await archivosDe(merma.lineaIds)).toEqual([nuevo, merma.archivoId]);
    expect(await desligadosDe(merma.archivoId)).toEqual([{ linea: merma.lineaIds[0] }]);
  });

  it('pedirlo para las que lo comparten las cambia todas, y el archivo no vuelve a servir', async () => {
    const merma = await mermaConActaCompartida('MP-6');

    const nuevo = await corregirLaPrimera(merma, true);
    const { venta } = await ventaConMercaderia();
    const reusado = await anular(e, venta, {
      mercaderia: { ...ROBO, soporteNumero: 'MP-7', soporteArchivoId: merma.archivoId },
    });

    expect(await archivosDe(merma.lineaIds)).toEqual([nuevo, nuevo]);
    expect(await desligadosDe(merma.archivoId)).toHaveLength(2);
    expect(reusado.cuerpo.error.codigo).toBe('soporte_no_valido');
  });

  it('no sirve el archivo que subió otra persona, aunque sea quien autoriza', async () => {
    const ajeno = await subir(e.encargado);
    const { venta } = await ventaConMercaderia();

    const respuesta = await anular(e, venta, {
      mercaderia: { ...ROBO, soporteNumero: 'MP-8', soporteArchivoId: ajeno },
    });

    expect(respuesta.cuerpo.error.codigo).toBe('soporte_no_valido');
  });

  it('reemplazar el archivo de una línea que espera no borra el que otra usa', async () => {
    const merma = await mermaConActaCompartida('MP-9');
    const registrado = await registrarAjuste(e.cuenta.propietario, {
      bodegaId: (await e.cuenta.propietario.get(`${AJUSTES}/${merma.ajusteId}`)).cuerpo.bodegaId,
      fecha: HOY,
      lineas: [{ articuloId: (await articuloALaVenta(e, 10)).articuloId, cantidad: '-1', soporteNumero: 'MP-9' }],
    });
    const lineaId = registrado.cuerpo.lineas[0].id as string;
    await comoPropietario('update inventarios.lineas_de_ajuste set soporte_archivo_id = $1 where id = $2', [
      merma.archivoId,
      lineaId,
    ]);

    const subido = await e.cuenta.propietario.subirImagen(
      'POST',
      `${AJUSTES}/${registrado.cuerpo.id}/lineas/${lineaId}/soporte`,
      await crearImagenPng(),
    );

    expect(subido.estado, JSON.stringify(subido.cuerpo)).toBe(200);
    expect(await archivosDe(merma.lineaIds)).toEqual([merma.archivoId, merma.archivoId]);
    expect(await comoPropietario('select 1 from core.archivos where id = $1', [merma.archivoId])).toHaveLength(1);
  });
});
