/** Ventas que se certifican desde la venta y todavía no tienen factura, sembradas como las dejará Ventas. */
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { formasDeVenta } from './formas-de-venta.tablas.js';
import { pagosDeVenta } from './pagos-de-venta.tablas.js';
import {
  comoPropietario,
  contextoDe,
  crearLocalidad,
  insertarVenta,
  ventaDeControl,
  type Escenario,
} from './escenario.soporte.js';
import type { ventas } from './ventas.tablas.js';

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
  if (pagado !== '0') {
    await enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
      tx.insert(pagosDeVenta).values({
        ...{ empresaId: e.empresaId, ventaId: venta!.id, cajaId: e.cajaId, turnoId: e.turnoId },
        ...{ claseDeCaja: 'con_turno' as const, medioId: e.medioId, monto: pagado, recibido: pagado, vuelto: '0' },
      }),
    );
  }
  return venta!.id;
}
