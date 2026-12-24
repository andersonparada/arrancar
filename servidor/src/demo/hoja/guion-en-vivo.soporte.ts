/** Lo que se hace en vivo en los guiones del comercio y de la oficina, por las mismas rutas que las pantallas. */
import { randomUUID } from 'node:crypto';
import { aCentavos } from '../../modulos/core/compartido/dominio/centavos.js';
import type { SesionesDeDemo, ClienteDeDemo } from '../cliente.js';
import { CAJERA_DEL_COMERCIO, DUENO_DEL_COMERCIO } from '../comercio/datos.js';
import * as vivo from '../comercio/en-vivo.js';
import { q } from '../comunes.js';
import { sumar } from '../comparar.js';

const VENTAS = '/api/cuentas-por-cobrar';
const PAGAR = '/api/cuentas-por-pagar';

interface Fila {
  id: string;
  codigo: string;
  nombre: string;
  clase: string;
  claveDeSistema: string | null;
}

interface Cargo {
  id: string;
  clienteId: string;
  clienteNombre: string;
  saldo: string;
}

async function venderEnElMostrador(cajera: ClienteDeDemo, dueno: ClienteDeDemo): Promise<string> {
  const caja = (await cajera.get<Fila[]>(`${VENTAS}/cajas`)).find(({ clase }) => clase !== 'directa')!;
  const turno = await cajera.post<{ id: string }>(`${VENTAS}/turnos`, {
    cajaId: caja.id,
    fondoInicial: q(vivo.FONDO_DEL_TURNO),
  });
  const formas = await dueno.get<Fila[]>(`${VENTAS}/formas`);
  const medios = await dueno.get<Fila[]>(`${VENTAS}/medios-de-pago`);
  const productos = await dueno.get<Fila[]>(`${VENTAS}/productos`);
  await cajera.post(`${VENTAS}/ventas`, {
    ...{ cajaId: caja.id, formaId: formas.find(({ nombre }) => nombre === 'Mostrador')!.id, condicion: 'contado' },
    ...{ claveDeIdempotencia: randomUUID(), clienteId: null, motivoDeControl: 'pendiente_de_fel' },
    lineas: vivo.VENTA_EN_VIVO.map(({ codigo, cantidad }) => ({
      ...{ productoId: productos.find((uno) => uno.codigo === codigo)!.id, cantidad: String(cantidad) },
    })),
    pagos: [{ medioId: medios.find((m) => m.claveDeSistema === 'efectivo')!.id, monto: q(vivo.totalDeLaVenta()) }],
  });
  return turno.id;
}

async function cobrarUnaParte(dueno: ClienteDeDemo, dia: string): Promise<void> {
  const [cuenta] = await dueno.get<{ id: string }[]>('/api/bancos/cuentas-bancarias');
  const { elementos } = await dueno.get<{ elementos: Cargo[] }>(`${VENTAS}/documentos?limite=200`);
  const cargo = elementos.find(
    (uno) => uno.clienteNombre === vivo.COBRO_EN_VIVO.cliente && aCentavos(uno.saldo) >= vivo.COBRO_EN_VIVO.monto,
  )!;
  const monto = q(vivo.COBRO_EN_VIVO.monto);
  await dueno.post(`${VENTAS}/cobros`, {
    ...{ clienteId: cargo.clienteId, forma: 'deposito', medio: 'transferencia', fecha: dia, monto },
    ...{ cuentaBancariaId: cuenta!.id, referencia: 'Abono en vivo', claveDeIdempotencia: randomUUID() },
    aplicaciones: [{ cargoId: cargo.id, monto }],
  });
}

interface Proveedor {
  id: string;
  nit: string;
}

async function distribuidora(dueno: ClienteDeDemo): Promise<Proveedor> {
  const lista = await dueno.get<{ nombreMostrar: string; nit: string; proveedor: { id: string } }[]>(
    '/api/terceros?papel=proveedor',
  );
  const { nit, proveedor } = lista.find(({ nombreMostrar }) => nombreMostrar.startsWith('Distribuidora'))!;
  return { id: proveedor.id, nit };
}

/** La compra de la hoja, tal como se copia, y su entrada a bodega. */
async function comprar(dueno: ClienteDeDemo, proveedor: Proveedor, fecha: string): Promise<void> {
  const { codigo, cantidad, serie, numero, autorizacion } = vivo.COMPRA_EN_VIVO;
  const conceptos = await dueno.get<Fila[]>('/api/libro-de-compras/conceptos-de-gasto');
  const { total, aBodega } = vivo.compraEnVivo();
  const conceptoId = conceptos.find(({ nombre }) => nombre === 'Mercadería para la venta')!.id;
  const descripcion = vivo.articuloDe(codigo).nombre;
  await dueno.post('/api/libro-de-compras/documentos', {
    ...{ tipo: 'factura', tipoDte: 'FACT', proveedorId: proveedor.id, destino: 'cuentas-por-pagar' },
    ...{ nitEmisor: proveedor.nit, serie, numero, autorizacionFel: autorizacion },
    ...{ fechaEmision: fecha, fechaRecepcion: fecha },
    lineas: [{ conceptoId, descripcion, total: q(total), esInventario: true }],
  });
  const porRecibir = await dueno.get<{ lineas: { lineaId: string }[] }>(
    `/api/inventarios/por-recibir?proveedorId=${proveedor.id}`,
  );
  const [bodega] = await dueno.get<{ id: string }[]>('/api/inventarios/bodegas');
  const articulos = await dueno.get<{ elementos?: Fila[] } & Fila[]>('/api/inventarios/articulos');
  const articuloId = (articulos.elementos ?? articulos).find((uno) => uno.codigo === codigo)!.id;
  const renglon = { lineaId: porRecibir.lineas[0]!.lineaId, articuloId, cantidad: String(cantidad), monto: q(aBodega) };
  await dueno.post('/api/inventarios/recepciones', { fecha, bodegaId: bodega!.id, renglones: [renglon] });
}

/** «Nuevo pago» de lo que ya esperaba en la contraseña, por transferencia. */
async function pagarLaFacturaLista(dueno: ClienteDeDemo, proveedorId: string, fecha: string): Promise<void> {
  const [cuenta] = await dueno.get<{ id: string }[]>('/api/bancos/cuentas-bancarias');
  const { elementos } = await dueno.get<{ elementos: { id: string; saldo: string; estado: string }[] }>(
    `${PAGAR}/documentos?proveedorId=${proveedorId}&conSaldo=true&limite=200`,
  );
  const listos = elementos.filter(({ estado, saldo }) => estado === 'autorizado' && aCentavos(saldo) > 0);
  await dueno.post(`${PAGAR}/pagos`, {
    ...{ forma: 'nota_de_debito', proveedorId, cuentaBancariaId: cuenta!.id, fecha, referencia: 'Pago en vivo' },
    aplicaciones: listos.map(({ id, saldo }) => ({ cargoId: id, monto: q(aCentavos(saldo)) })),
  });
}

async function contarYCerrar(cajera: ClienteDeDemo, turnoId: string): Promise<void> {
  const contado = vivo.FONDO_DEL_TURNO + vivo.totalDeLaVenta() - vivo.FALTANTE_AL_CONTAR;
  const billetes = [20_000, 20_000, 5_000, 500];
  if (sumar(billetes.map(q)) !== contado) throw new Error('Los billetes no dan lo que se cuenta.');
  await cajera.post(`${VENTAS}/turnos/${turnoId}/arqueos`, {
    clase: 'de_cierre',
    conteo: [
      { denominacion: '200.00', cantidad: 2 },
      { denominacion: '50.00', cantidad: 1 },
      { denominacion: '5.00', cantidad: 1 },
    ],
    motivoDeDiferencia: 'Vuelto mal dado',
  });
  await cajera.post(`${VENTAS}/turnos/${turnoId}/cerrar`);
}

export async function hacerElGuionDelComercio(sesiones: SesionesDeDemo, dia: string): Promise<void> {
  const [dueno, cajera] = [await sesiones.de(DUENO_DEL_COMERCIO), await sesiones.de(CAJERA_DEL_COMERCIO)];
  const turnoId = await venderEnElMostrador(cajera, dueno);
  await cobrarUnaParte(dueno, dia);
  const proveedor = await distribuidora(dueno);
  await comprar(dueno, proveedor, dia);
  // La compra nueva queda «Por completar»: solo se paga lo que ya estaba autorizado.
  await pagarLaFacturaLista(dueno, proveedor.id, dia);
  await contarYCerrar(cajera, turnoId);
}

/** El documento del arrendante que espera en la bandeja de la SAT, registrado desde su solicitud. */
export async function registrarElDelArrendante(contadora: ClienteDeDemo, nombreDelArrendante: string): Promise<void> {
  const RUTA = '/api/libro-de-compras';
  const { elementos } = await contadora.get<{ elementos: { id: string; nombreEmisor: string }[] }>(
    `${RUTA}/dte-recibidos?estado=pendiente`,
  );
  const dte = elementos.find(({ nombreEmisor }) => nombreEmisor === nombreDelArrendante)!;
  const { solicitud } = await contadora.get<{ solicitud: Record<string, unknown> & { lineas: object[] } }>(
    `${RUTA}/dte-recibidos/${dte.id}/solicitud`,
  );
  await contadora.post(`${RUTA}/documentos`, {
    ...solicitud,
    destino: 'cuentas-por-pagar',
    fechaRecepcion: solicitud['fechaEmision'],
  });
}
