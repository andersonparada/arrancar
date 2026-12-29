import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import { comoPropietario } from './consultas-de-propietario.js';
import type { EscenarioDeVentas } from './escenario-de-ventas.js';
import { CAJAS, P, TURNOS, VENTAS } from '../ventas-y-cobros.soporte.js';

export interface Mostrador {
  cajaId: string;
  turnoId: string;
  efectivo: string;
  formaId: string;
  productoId: string;
}

/** Una caja con turno abierto, una forma de venta y un servicio de Q50.00. */
export async function armarMostrador(e: EscenarioDeVentas): Promise<Mostrador> {
  const { propietario } = e.cuenta;
  const caja = await propietario.post(CAJAS, { nombre: 'Caja', localidadId: null, bodegaId: null, activa: true });
  const cajaId = caja.cuerpo.id as string;
  const turno = await propietario.post(TURNOS, { cajaId, fondoInicial: '0.00' });
  const medios = (await propietario.get(`/api/${P}/medios-de-pago`)).cuerpo as {
    id: string;
    claveDeSistema: string | null;
  }[];
  const forma = await propietario.post(`/api/${P}/formas`, {
    ...{ nombre: 'Mostrador', activa: true, tituloDelComprobante: 'Comprobante de venta', plantilla: 'ticket_80' },
    ...{ admiteCredito: false, aplicaATodasLasCajas: true, aplicaATodosLosUsuarios: true },
    ...{ cajas: [], usuarios: [], prefijo: 'CV' },
  });
  const producto = await propietario.post(`/api/${P}/productos`, {
    ...{ nombre: 'Flete', codigo: null, tipo: 'servicio', articuloId: null, descarga: null, precio: '50.00' },
    ...{ categoriaDeVenta: null, conceptoDeIngresoId: null, claseFiscal: 'gravada', activo: true, componentes: [] },
  });
  return {
    cajaId,
    turnoId: turno.cuerpo.id,
    efectivo: medios.find(({ claveDeSistema }) => claveDeSistema === 'efectivo')!.id,
    formaId: forma.cuerpo.id,
    productoId: producto.cuerpo.id,
  };
}

export interface ComprobanteDePrueba {
  total: string;
  numero: string;
  emision: string;
  vencimiento: string;
}

/** La venta de control al crédito llega con VCJ-8: el cargo se siembra sobre una venta de contado. */
export async function sembrarComprobante(
  e: EscenarioDeVentas,
  mostrador: Mostrador,
  { total, numero, emision, vencimiento }: ComprobanteDePrueba,
): Promise<string> {
  const venta = await e.cuenta.propietario.post(VENTAS, {
    ...{ cajaId: mostrador.cajaId, formaId: mostrador.formaId, clienteId: e.clienteId },
    ...{ claveDeIdempotencia: randomUUID(), motivoDeControl: 'contingencia' },
    lineas: [{ productoId: mostrador.productoId, cantidad: '1' }],
    pagos: [{ medioId: mostrador.efectivo, monto: '50.00' }],
  });
  expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
  const [fila] = await comoPropietario<{ id: string }>(
    `insert into cuentas_por_cobrar.documentos
       (empresa_id, cuenta_id, origen, clase, tipo, cliente_id, venta_id, numero, fecha_emision, vencimiento, total)
     values ($1, $2, 'venta_de_control', 'cargo', 'comprobante_interno', $3, $4, $5, $6, $7, $8) returning id`,
    [e.cuenta.empresaId, e.cuenta.cuentaId, e.clienteId, venta.cuerpo.id, numero, emision, vencimiento, total],
  );
  return fila!.id;
}
