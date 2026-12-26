/** Lo que se hace en vivo en los tres guiones, por las mismas rutas que las pantallas. */
import { randomUUID } from 'node:crypto';
import { aCentavos } from '../../modulos/core/compartido/dominio/centavos.js';
import type { SesionesDeDemo, ClienteDeDemo } from '../cliente.js';
import { CAJERA_DEL_COMERCIO, DUENO_DEL_COMERCIO } from '../comercio/datos.js';
import * as vivo from '../comercio/en-vivo.js';
import { q } from '../comunes.js';
import { CAPORAL_DE_LA_FINCA, DUENA_DE_LA_FINCA } from '../finca/datos.js';
import { CAJAS_POR_CORTADOR, horasDeRiego } from '../finca/dias.js';
import { cortadores, pantallaDe } from './cuadrilla.js';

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
  await cajera.post(`${VENTAS}/turnos/${turnoId}/arqueos`, {
    clase: 'de_cierre',
    conteo: vivo
      .desgloseDeBilletes(vivo.contadoAlCerrar())
      .map(({ denominacionCentavos, cantidad }) => ({ denominacion: q(denominacionCentavos), cantidad })),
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

type PantallaDeLaCuadrilla = Awaited<ReturnType<typeof pantallaDe>>;
type Tarjeta = PantallaDeLaCuadrilla['tarjetas'][number] & { cajas?: readonly number[]; porHora?: boolean };

/** Las tarjetas propuestas sin los cortadores y, después, el corte de papaya en P-1 con ellos. */
function tarjetasDelGuion({ personas, tarjetas, formas }: PantallaDeLaCuadrilla, cicloDeP1: string): Tarjeta[] {
  const corte = cortadores().map((nombre) => personas.find((uno) => uno.nombre === nombre)!.trabajadorId);
  const formaDe = (nombre: string) => formas.find(({ labor }) => labor === nombre)!.formaDeLaborId;
  const quedan = tarjetas.map((una) => ({
    ...una,
    personas: una.personas.filter((id) => !corte.includes(id)),
    porHora: formas.some((f) => f.formaDeLaborId === una.formaDeLaborId && f.forma === 'hora'),
  }));
  const formaDeLaborId = formaDe('Corte de papaya');
  const nueva = { formaDeLaborId, lugar: { cicloId: cicloDeP1 }, personas: corte, cajas: CAJAS_POR_CORTADOR };
  // Si la pantalla ya propone el corte del día anterior, su tarjeta queda vacía al sacar a los cortadores.
  return [...quedan.filter((una) => una.personas.length > 0), nueva];
}

const tarjetaAEnviar = ({ formaDeLaborId, lugar, personas, cajas, porHora }: Tarjeta, i: number, fecha: string) => ({
  ...{ formaDeLaborId, orden: i + 1, lugar: { cicloId: lugar!.cicloId, lugares: [] } },
  renglones: personas.map((persona, n) => ({
    persona,
    ...(cajas ? { cantidad: String(cajas[n]) } : {}),
    ...(porHora ? { horas: String(horasDeRiego(fecha)) } : {}),
  })),
});

/** Quien regó menos de su jornada lleva el motivo que la pantalla pide, el mismo que dice la hoja. */
function personasAEnviar({ personas }: PantallaDeLaCuadrilla, tarjetas: Tarjeta[], fecha: string) {
  const porHoras = new Set(tarjetas.filter((una) => una.porHora).flatMap((una) => una.personas));
  const conMotivo = horasDeRiego(fecha) < 8;
  return personas
    .filter(({ presente }) => presente)
    .map(({ trabajadorId }) => ({
      ...{ ref: trabajadorId, trabajadorId, situacion: 'presente' },
      ...(conMotivo && porHoras.has(trabajadorId) ? { causaDelDiaIncompleto: 'acordado' } : {}),
    }));
}

/**
 * «El día de la cuadrilla» del minuto 1 a 6: lo propuesto, menos los que cortan, y el corte de papaya. En asueto la
 * pantalla no propone a nadie presente: `comoEl` es el día del que se toma la gente que sí vino.
 */
export async function anotarElDiaDeLaFinca(sesiones: SesionesDeDemo, fecha: string, comoEl = fecha): Promise<void> {
  const caporal = await sesiones.de(CAPORAL_DE_LA_FINCA);
  const duena = await sesiones.de(DUENA_DE_LA_FINCA);
  const pantalla = await pantallaDe(caporal, comoEl);
  const ciclos = await duena.get<{ id: string; codigo: string }[]>('/api/cultivos/ciclos');
  const tarjetas = tarjetasDelGuion(pantalla, ciclos.find(({ codigo }) => codigo === 'P-1')!.id);
  await caporal.post('/api/planilla/dias-de-cuadrilla', {
    ...{ claveDeIdempotencia: randomUUID(), cuadrillaId: pantalla.cuadrilla.id },
    ...{ localidadId: pantalla.cuadrilla.localidadId, fecha },
    personas: personasAEnviar(pantalla, tarjetas, fecha),
    tarjetas: tarjetas.map((tarjeta, i) => tarjetaAEnviar(tarjeta, i, fecha)),
  });
}
