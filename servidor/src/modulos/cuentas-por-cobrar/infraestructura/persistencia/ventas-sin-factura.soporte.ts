/** Ventas que se certifican desde la venta y todavía no tienen factura, sembradas como las dejará Ventas. */
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { formasDeVenta } from './formas-de-venta.tablas.js';
import { lineasDeVenta } from './lineas-de-venta.tablas.js';
import { productos } from './productos.tablas.js';
import { pagosDeVenta } from './pagos-de-venta.tablas.js';
import {
  comoPropietario,
  contextoDe,
  crearLocalidad,
  HOY,
  insertarVenta,
  ventaDeControl,
  type Escenario,
} from './escenario.soporte.js';
import { ventas } from './ventas.tablas.js';

export async function sembrarFormaConCertificador(e: Escenario): Promise<string> {
  await comoPropietario('insert into facturacion_fel.datos_del_emisor (empresa_id) values ($1)', [e.empresaId]);
  const [conexion] = await comoPropietario<{ id: string }>(
    `insert into facturacion_fel.conexiones (empresa_id, nombre, certificador, uso, es_de_practica, estado, nit_del_emisor)
     values ($1, 'Certificador', 'infile', 'operacion', false, 'activa', '12345679') returning id`,
    [e.empresaId],
  );
  const localidadId = await crearLocalidad(e);
  const [forma] = await enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
    tx
      .insert(formasDeVenta)
      .values({
        ...{ empresaId: e.empresaId, nombre: 'Factura del mostrador', plantilla: 'ticket_80' as const, localidadId },
        ...{ modoFel: 'certificador' as const, tipoDte: 'FACT', conexionFelId: conexion!.id },
      })
      .returning({ id: formasDeVenta.id }),
  );
  return forma!.id;
}

interface VentaPendiente {
  formaId: string;
  pagado: string;
  cambios?: Partial<typeof ventas.$inferInsert>;
}

let numero = 500;

/** Entregada, sin certificar y con lo que se pagó en ella. */
export async function sembrarVentaPendiente(e: Escenario, { formaId, pagado, cambios = {} }: VentaPendiente) {
  numero += 1;
  const [venta] = await insertarVenta(
    e,
    ventaDeControl(e, {
      ...{ clase: 'formal', formaId, numeracionId: null, numeroImpreso: null, numero },
      ...{ estadoFiscal: 'por_certificar', clienteId: e.clienteId, nombreDelCliente: 'La finca vecina' },
      ...cambios,
    }),
  );
  await sembrarLinea(e, venta!.id, venta!.total);
  if (pagado !== '0') {
    await enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
      tx.insert(pagosDeVenta).values(pago(e, venta!.id, pagado)),
    );
  }
  return venta!.id;
}

const pago = (e: Escenario, ventaId: string, monto: string) => ({
  ...{ empresaId: e.empresaId, ventaId, cajaId: e.cajaId, turnoId: e.turnoId },
  ...{ claseDeCaja: 'con_turno' as const, medioId: e.medioId, monto, recibido: monto, vuelto: '0' },
});

/**
 * Un pedido con anticipo ya entregado, como lo deja Ventas: la venta y su anticipo en una transacción y, después, en
 * otra, lo cobrado al entregar.
 */
export async function sembrarPedidoEntregado(
  e: Escenario,
  { formaId, total, anticipo, alEntregar }: { formaId: string; total: string; anticipo: string; alEntregar: string },
): Promise<void> {
  numero += 1;
  const valores = ventaDeControl(e, {
    ...{ clase: 'formal', formaId, numeracionId: null, numeroImpreso: null, numero },
    ...{ estadoFiscal: 'por_certificar', clienteId: e.clienteId, nombreDelCliente: 'La finca vecina' },
    ...{ condicion: 'mixto', total, subtotal: total, vendidaEn: new Date(`${HOY}T09:00:00Z`) },
  });
  const ventaId = await enTransaccionSegura(contextoDe(e, e.usuarioA), async (tx) => {
    const [venta] = await tx.insert(ventas).values(valores).returning({ id: ventas.id });
    await tx.insert(pagosDeVenta).values(pago(e, venta!.id, anticipo));
    return venta!.id;
  });
  await enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
    tx.insert(pagosDeVenta).values(pago(e, ventaId, alEntregar)),
  );
}

/** Una línea gravada por el total de la venta, de un producto propio. */
async function sembrarLinea(e: Escenario, ventaId: string, total: string): Promise<void> {
  await enTransaccionSegura(contextoDe(e, e.usuarioA), async (tx) => {
    const nombre = `Maíz ${ventaId.slice(0, 8)}`;
    const [producto] = await tx
      .insert(productos)
      .values({ empresaId: e.empresaId, nombre, tipo: 'servicio', descarga: 'ninguna', precio: total })
      .returning({ id: productos.id });
    await tx.insert(lineasDeVenta).values({
      ...{ empresaId: e.empresaId, ventaId, cajaId: e.cajaId, orden: 1, productoId: producto!.id },
      ...{ descripcion: nombre, tipo: 'bien_sin_existencia' as const, descarga: 'ninguna' as const },
      ...{ cantidad: '1', precioUnitario: total, total, claseFiscal: 'gravada' as const },
      estadoDeDescarga: 'no_aplica' as const,
    });
  });
}
