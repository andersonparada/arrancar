import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import { sumarDias } from '../../modulos/core/calendario/dominio/fecha-iso.js';
import { crearProducto, ingresar, type EscenarioConDescarga } from '../ventas-con-descarga.soporte.js';
import { P, VENTAS, ventaDe } from '../ventas-y-cobros.soporte.js';
import { comoPropietario } from './consultas-de-propietario.js';
import type { EntornoApi } from './entorno-api.js';
import { HOY } from './escenario-de-documentos.js';
import { crearArticulo } from './escenario-de-kardex.js';

export const AYER = sumarDias(HOY, -1);
export const BANDEJA = `/api/${P}/por-descargar`;

/** Un artículo con lotes y su producto de Q10.00; `lote` crea uno con su vencimiento y le mete existencia. */
export async function articuloConLotes(e: EscenarioConDescarga) {
  const articuloId = await crearArticulo(e.cuenta.propietario, e.referencias, {
    manejaLotes: true,
    manejaVencimiento: false,
  });
  const lote = async (fechaDeVencimiento: string | null, cantidad: number) => {
    const respuesta = await e.cuenta.propietario.post(`/api/inventarios/articulos/${articuloId}/lotes`, {
      codigo: `L-${randomUUID().slice(0, 8)}`,
      fechaDeVencimiento,
    });
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    const loteId = respuesta.cuerpo.id as string;
    if (cantidad > 0) await ingresar(e, { articuloId, cantidad, loteId, fecha: sumarDias(HOY, -2) });
    return loteId;
  };
  return { articuloId, productoId: await crearProducto(e, { articuloId }), lote };
}

/** La venta de contado de una línea, a Q10.00 la unidad. */
export const ventaDelLote = (
  e: EscenarioConDescarga,
  linea: { productoId: string; loteId: string; cantidad: number },
  cambios: Record<string, unknown> = {},
) =>
  ventaDe(e, {
    lineas: [{ ...linea, cantidad: String(linea.cantidad) }],
    pagos: [{ medioId: e.medios.efectivo, monto: `${linea.cantidad * 10}.00` }],
    ...cambios,
  });

export const venderDelLote = (e: EscenarioConDescarga, ...venta: [Parameters<typeof ventaDelLote>[1]]) =>
  e.vendedor.post(VENTAS, ventaDelLote(e, ...venta));

export async function permitirVencidos(entorno: EntornoApi, empresaId: string): Promise<void> {
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId });
  const cambio = await entorno.soporte.put(`/api/configuracion/${P}.inventario.lote_vencido`, {
    nivel: 'empresa',
    valor: 'autorizar',
    motivo: 'Prueba',
  });
  expect(cambio.estado, JSON.stringify(cambio.cuerpo)).toBe(204);
}

/** La primera línea de la venta que sigue en la bandeja. */
export async function lineaPendiente(e: EscenarioConDescarga, ventaId: string, estado = 'pendiente') {
  const bandeja = (await e.cuenta.propietario.get(`${BANDEJA}?estado=${estado}`)).cuerpo;
  const lineas = bandeja.lineas as { ventaId: string; lineaId: string }[];
  return lineas.find((linea) => linea.ventaId === ventaId)!;
}

export const descargar = async (e: EscenarioConDescarga, lineas: Record<string, unknown>[]) =>
  (await e.cuenta.propietario.post(BANDEJA, { lineas })).cuerpo;

/** Cuánto queda de un lote en las bodegas. */
export const enElLote = async (loteId: string) =>
  Number(
    (
      await comoPropietario<{ total: string }>(
        `select coalesce(sum(cantidad), 0)::text as total from inventarios.existencias where lote_id = $1`,
        [loteId],
      )
    )[0]!.total,
  );

/** Lo que la auditoría dice que salió vencido de esa venta. */
export const rastrosDeVencido = (ventaId: string) =>
  comoPropietario<{ motivo: string; anterior: { loteVencido: Record<string, unknown> } }>(
    `select motivo, anterior from core.auditoria
      where registro_id = $1 and accion = 'ajustar' and anterior ? 'loteVencido' order by creado_en`,
    [ventaId],
  );
