/**
 * VCJ-4j con VCJ-6: anular con «no volvió» (merma o salida especial) reclasifica la salida de la venta y la de cada
 * línea que se descargó después, cada una por su origen, con su mes abierto o cerrado.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { sumarDias } from '../modulos/core/calendario/dominio/fecha-iso.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cerrarMes, reabrirMes } from './soporte/escenario-de-cierres.js';
import { HOY, primerDiaDelMes } from './soporte/escenario-de-documentos.js';
import { descargar, lineaPendiente } from './soporte/escenario-de-lotes-a-la-venta.js';
import { crearImagenPng } from './soporte/imagenes.js';
import {
  anular,
  anuladasConSalidaVigente,
  articuloALaVenta,
  darPermiso,
  estados,
  existenciaDe,
  ingresar,
  prepararDescarga,
  salidasDe,
  vender,
  type EscenarioConDescarga,
} from './ventas-con-descarga.soporte.js';
import { VENTAS } from './ventas-y-cobros.soporte.js';

const MERMA = { volvio: false, causa: 'merma' };
const DONACION = { volvio: false, causa: 'salida_especial', causaConcreta: 'donacion', soporte: 'Acta 1' };
const CASOS = [
  { nombre: 'merma', mercaderia: MERMA, clase: 'ajuste' },
  { nombre: 'salida especial', mercaderia: DONACION, clase: 'salida_especial' },
];
const MES_PASADO = primerDiaDelMes(-1);
const FIN_DEL_MES_PASADO = sumarDias(primerDiaDelMes(0), -1);
const ENERO = HOY.slice(5, 7) === '01';

const entorno = usarEntornoApi();
let e: EscenarioConDescarga;

beforeAll(async () => {
  e = await prepararDescarga(entorno, 'ReclasificaDespues');
  await darPermiso(e, e.encargadoId, 'inventarios.ajustes.aprobar');
  await darPermiso(e, e.encargadoId, 'inventarios.salidas-especiales.crear');
});

/** Una línea que sale al vender y otra que queda por descargar. */
async function ventaDeDosTiempos() {
  const [alVender, despues] = [await articuloALaVenta(e, 10), await articuloALaVenta(e, 0)];
  const venta = (await vender(e, [alVender.productoId, despues.productoId])).cuerpo;
  expect(estados(venta)).toEqual(['hecha', 'pendiente']);
  const { lineaId } = await lineaPendiente(e, venta.id);
  return { venta, lineaId, alVender: alVender.articuloId, despues: despues.articuloId };
}

/** Entra la mercadería que faltaba y la línea pendiente sale desde «Por descargar». */
async function descargarLaPendiente(
  { lineaId, despues }: { lineaId: string; despues: string },
  fecha = HOY,
): Promise<void> {
  await ingresar(e, { articuloId: despues, cantidad: 2, fecha });
  expect(await descargar(e, [{ lineaId }])).toMatchObject([{ descargada: true }]);
}

const fechar = (ventaId: string, fecha: string) =>
  comoPropietario('update cuentas_por_cobrar.ventas set fecha = $2, fecha_de_entrega = $2 where id = $1', [
    ventaId,
    fecha,
  ]);

const documentosPorOrigen = (origenes: string[]) =>
  comoPropietario<{ origen: string; clase: string; estado: string; fecha: string }>(
    `select documento_de_origen_id as origen, clase, estado, fecha::text from inventarios.documentos
      where documento_de_origen_id = any($1) order by creado_en, clase`,
    [origenes],
  );

async function comprobarReclasificada(
  anulada: Awaited<ReturnType<typeof anular>>,
  { venta, origenes, clase }: { venta: { id: string }; origenes: string[]; clase: string },
) {
  expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
  expect(anulada.cuerpo.documentosDeInventario).toEqual(
    origenes.map(() => expect.objectContaining({ clase, estado: 'vigente' })),
  );
  const reemplazos = (await documentosPorOrigen(origenes)).filter((documento) => documento.clase === clase);
  expect(reemplazos.map((documento) => documento.origen).sort()).toEqual([...origenes].sort());
  expect(reemplazos.every((documento) => documento.fecha === HOY)).toBe(true);
  expect(await anuladasConSalidaVigente(e.cuenta.empresaId)).toEqual([]);
  const ficha = (await e.vendedor.get(`${VENTAS}/${venta.id}`)).cuerpo;
  expect(ficha.documentosDeInventario).toHaveLength(origenes.length);
  expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
}

describe('una salida al vender y otra después, con el mes abierto', () => {
  it.each(CASOS)('$nombre: reclasifica las dos sin mover la existencia', async ({ mercaderia, clase }) => {
    const caso = await ventaDeDosTiempos();
    await descargarLaPendiente(caso);

    const anulada = await anular(e, caso.venta, { mercaderia });

    expect(estados(anulada.cuerpo)).toEqual(['revertida', 'revertida']);
    await comprobarReclasificada(anulada, { ...caso, origenes: [caso.venta.id, caso.lineaId], clase });
    expect([await existenciaDe(caso.alVender), await existenciaDe(caso.despues)]).toEqual([8, 0]);
    const salidas = [...(await salidasDe(caso.venta.id)), ...(await salidasDe(caso.lineaId))];
    expect(salidas.map((salida) => salida.estado)).toEqual(['anulado', 'anulado']);
  });

  it.each(CASOS)('$nombre: si todo salió desde «Por descargar», reclasifica la de la línea', async (datos) => {
    const articulo = await articuloALaVenta(e, 0);
    const venta = (await vender(e, [articulo.productoId])).cuerpo;
    const { lineaId } = await lineaPendiente(e, venta.id);
    await descargarLaPendiente({ lineaId, despues: articulo.articuloId });

    const anulada = await anular(e, venta, { mercaderia: datos.mercaderia });

    await comprobarReclasificada(anulada, { venta, origenes: [lineaId], clase: datos.clase });
    expect(await existenciaDe(articulo.articuloId)).toBe(0);
  });

  it('las dos mermas comparten el número y el archivo del acta', async () => {
    const caso = await ventaDeDosTiempos();
    await descargarLaPendiente(caso);
    const subida = await e.vendedor.subirImagen('POST', `${VENTAS}/soportes-de-merma`, await crearImagenPng());
    const soporte = { soporteNumero: 'MP-1', soporteArchivoId: subida.cuerpo.archivoId as string };

    const anulada = await anular(e, caso.venta, {
      mercaderia: { ...MERMA, causaConcreta: 'robo_o_hurto', ...soporte },
    });

    await comprobarReclasificada(anulada, { ...caso, origenes: [caso.venta.id, caso.lineaId], clase: 'ajuste' });
  });
});

describe('una salida en un mes cerrado y otra en el abierto', () => {
  it.skipIf(ENERO).each(CASOS)('$nombre: la del mes cerrado vuelve con una devolución de hoy', async (datos) => {
    await reabrirMes(e.cuenta.propietario, MES_PASADO);
    const caso = await ventaDeDosTiempos();
    await fechar(caso.venta.id, FIN_DEL_MES_PASADO);
    await descargarLaPendiente(caso, MES_PASADO);
    expect((await cerrarMes(e.cuenta.propietario, MES_PASADO)).estado).toBeLessThan(300);

    const anulada = await anular(e, caso.venta, { mercaderia: datos.mercaderia });

    await comprobarReclasificada(anulada, { ...caso, origenes: [caso.venta.id, caso.lineaId], clase: datos.clase });
    expect([await existenciaDe(caso.alVender), await existenciaDe(caso.despues)]).toEqual([8, 0]);
    const deLaLinea = await documentosPorOrigen([caso.lineaId]);
    expect(deLaLinea).toContainEqual(expect.objectContaining({ clase: 'salida_por_venta', estado: 'vigente' }));
    expect(deLaLinea).toContainEqual(expect.objectContaining({ clase: 'devolucion_de_venta', fecha: HOY }));
    expect(await salidasDe(caso.venta.id)).toEqual([expect.objectContaining({ estado: 'anulado' })]);
  });
});
