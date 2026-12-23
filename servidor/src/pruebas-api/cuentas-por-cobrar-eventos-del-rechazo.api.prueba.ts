/**
 * CXC-5: lo que publica el rechazo de un cheque, sumado, devuelve a Clientes y saca de Bancos el monto del cheque sin
 * dejar nada en Anticipos; cada reversa sale cuando corresponde y cuadra con la cartera a cada fecha.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import {
  documentoDeVentaDePrueba,
  prepararEscenarioDeVentas,
  RUTA_DOCUMENTOS_DE_VENTA,
} from './soporte/escenario-de-ventas.js';
import { prepararChequesEnCaja, type ChequesEnCaja } from './soporte/escenario-de-cheques-en-caja.js';
import { fijarTopeDeCobroDirecto, P, VENTAS, ventaDe } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let c: ChequesEnCaja;

beforeAll(async () => {
  c = await prepararChequesEnCaja(entorno, 'Eventos del rechazo');
});

const api = () => c.e.cuenta.propietario;
const haceDias = (dias: number) =>
  new Date(Date.parse(`${HOY}T12:00:00Z`) - dias * 86_400_000).toISOString().slice(0, 10);

type Datos = Record<string, any>;

/** Los eventos de Ventas y cobros de la empresa que tocan el cobro o sus cargos. */
async function eventos(cobroId: string, cargos: string[]): Promise<Array<{ nombre: string; datos: Datos }>> {
  const filas = await comoPropietario<{ nombre: string; datos: Datos }>(
    `select replace(nombre, 'cuentas-por-cobrar.', '') as nombre, datos from core.registro_de_eventos
     where datos->>'empresaId' = $1 and (datos->>'cobroId' = $2 or datos->>'documentoId' = any($3))`,
    [c.e.cuenta.empresaId, cobroId, cargos],
  );
  return filas;
}

const sumar = (montos: number[]) => montos.reduce((suma, monto) => suma + monto, 0);
const montosDe = (lineas: Datos[]) => sumar(lineas.map((linea) => linea.montoCentavos as number));

async function cheque(monto: string, aplicaciones: Array<[string, string]>, cambios: Datos = {}): Promise<string> {
  const respuesta = await api().post(`/api/${P}/cobros`, {
    clienteId: c.clienteId,
    forma: 'deposito',
    medio: 'cheque',
    monto,
    referencia: '9911',
    cuentaBancariaId: c.cuentaBancariaId,
    aplicaciones: aplicaciones.map(([cargoId, abono]) => ({ cargoId, monto: abono })),
    claseDelSaldoAFavor: 'cobro',
    ...cambios,
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
}

async function enviar(ruta: string, cuerpo: Datos, estado = 200): Promise<void> {
  const respuesta = await api().post(`/api/${P}/${ruta}`, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);
}

const aplicar = (cobroId: string, cargoId: string, monto: string) =>
  enviar(`cobros/${cobroId}/aplicar`, { aplicaciones: [{ cargoId, monto }] });

/** La fila nueva en la factura, como la deja el traslado de la deuda. */
const trasladar = (cobroId: string, desde: string, hacia: string) =>
  comoPropietario(
    `with vieja as (update cuentas_por_cobrar.aplicaciones_de_cobros set vigente = false
       where cobro_id = $1 and cargo_id = $2 and vigente returning *)
     insert into cuentas_por_cobrar.aplicaciones_de_cobros
       (empresa_id, cobro_id, cargo_id, cliente_id, monto, fecha, trasladada_de_id)
     select empresa_id, cobro_id, $3, cliente_id, monto, fecha, id from vieja`,
    [cobroId, desde, hacia],
  );

/** Rechaza y suma lo que publicó el rechazo: lo que sube Clientes, lo que queda en Anticipos y lo que sale de Bancos. */
async function rechazarYSumar(cobroId: string, monto: number) {
  await enviar(`cobros/${cobroId}/rechazar`, { motivo: 'Sin fondos' });
  const publicados = await eventos(cobroId, []);
  const rechazado = publicados.find(({ nombre }) => nombre === 'cobro_rechazado')!.datos;
  const desaplicados = publicados.filter(({ nombre }) => nombre === 'saldo_a_favor_desaplicado').map((x) => x.datos);
  const aplicaciones = montosDe(rechazado.aplicaciones);
  expect(aplicaciones + rechazado.saldoAFavorCentavos).toBe(monto);
  return {
    rechazado,
    desaplicados,
    clientes: aplicaciones + montosDe(desaplicados),
    anticipos: rechazado.saldoAFavorCentavos - montosDe(desaplicados),
    bancos: -rechazado.montoCentavos,
  };
}

const completo = (monto: number) => ({ clientes: monto, anticipos: 0, bancos: -monto });

describe('los eventos del rechazo sumados', () => {
  it('con saldo cruzado', async () => {
    const venta = await c.e.vendedor.post(VENTAS, ventaDe(c.e, { clienteId: c.clienteId }));
    const fiscal = await c.sembrarCargo('100.00', null);
    const control = await c.sembrarCargo('50.00', venta.cuerpo.id as string);
    const cobro = await cheque('150.00', [[fiscal, '100.00']]);
    await enviar(`cobros/${cobro}/cruzar`, { cargoId: control, monto: '50.00', motivo: 'Venta de control' });

    const suma = await rechazarYSumar(cobro, 15_000);

    expect(suma).toMatchObject(completo(15_000));
    expect(suma.rechazado.aplicaciones).toEqual([{ cargoId: fiscal, montoCentavos: 10_000, fecha: HOY }]);
    expect(suma.desaplicados).toEqual([expect.objectContaining({ cargoId: control, montoCentavos: 5000 })]);
  });

  it('con saldo aplicado sin cruce', async () => {
    const [primero, segundo] = [await c.sembrarCargo('100.00', null), await c.sembrarCargo('50.00', null)];
    const cobro = await cheque('150.00', [[primero, '100.00']]);
    await aplicar(cobro, segundo, '50.00');

    const suma = await rechazarYSumar(cobro, 15_000);

    expect(suma).toMatchObject(completo(15_000));
    expect(suma.desaplicados).toEqual([expect.objectContaining({ cargoId: segundo, cruceId: null })]);
  });

  it('con lo que nació con el cobro trasladado a una factura', async () => {
    const [comprobante, factura] = [await c.sembrarCargo('100.00', null), await c.sembrarCargo('100.00', null)];
    const cobro = await cheque('100.00', [[comprobante, '100.00']]);
    await trasladar(cobro, comprobante, factura);

    const suma = await rechazarYSumar(cobro, 10_000);

    expect(suma).toMatchObject(completo(10_000));
    expect(suma.rechazado.aplicaciones).toEqual([{ cargoId: factura, montoCentavos: 10_000, fecha: HOY }]);
    expect(suma.desaplicados).toEqual([]);
  });

  it('con saldo aplicado después y luego trasladado', async () => {
    const [primero, segundo, factura] = [
      await c.sembrarCargo('100.00', null),
      await c.sembrarCargo('50.00', null),
      await c.sembrarCargo('50.00', null),
    ];
    const cobro = await cheque('150.00', [[primero, '100.00']]);
    await aplicar(cobro, segundo, '50.00');
    await trasladar(cobro, segundo, factura);

    const suma = await rechazarYSumar(cobro, 15_000);

    expect(suma).toMatchObject(completo(15_000));
    expect(suma.desaplicados).toEqual([expect.objectContaining({ cargoId: factura })]);
  });
});

/** Cómo mueve Clientes cada evento (lo que sube en positivo): cada aplicación, desde su propia fecha. */
type Movimiento = [fecha: string, centavos: number];
const lineas = (datos: Datos, signo: 1 | -1): Movimiento[] =>
  (datos.aplicaciones as Datos[]).map((linea) => [linea.fecha, signo * linea.montoCentavos]);
const EN_CLIENTES: Record<string, (datos: Datos) => Movimiento[]> = {
  cobro_registrado: (d) => lineas(d, -1),
  ajuste_registrado: (d) => [[d.fecha, -d.montoCentavos]],
  saldo_a_favor_aplicado: (d) => [[d.fecha, -d.montoCentavos]],
  cobro_rechazado: (d) => lineas(d, 1),
  ajuste_anulado: (d) => [[d.fechaDeAnulacion, d.montoCentavos]],
  saldo_a_favor_desaplicado: (d) => [[d.fecha, d.montoCentavos]],
};

const segunEventos = (publicados: Array<{ nombre: string; datos: Datos }>, corte: string): number =>
  sumar(
    publicados
      .flatMap(({ nombre, datos }) => EN_CLIENTES[nombre]?.(datos) ?? [])
      .filter(([fecha]) => fecha <= corte)
      .map(([, centavos]) => centavos),
  );

async function saldoDeLaCartera(cargos: string[], corte: string): Promise<number> {
  const respuesta = await api().get(`/api/${P}/clientes/${c.clienteId}/saldos?corte=${corte}`);
  const suyos = (respuesta.cuerpo.cargos as Array<{ id: string; saldo: string }>).filter(({ id }) =>
    cargos.includes(id),
  );
  return sumar(suyos.map(({ saldo }) => Math.round(Number(saldo) * 100)));
}

describe('las fechas de las reversas', () => {
  it('ninguna sale antes de lo que revierte y los eventos cuadran con la cartera en cada corte', async () => {
    const [primero, segundo] = [await c.sembrarCargo('101.00', null), await c.sembrarCargo('50.00', null)];
    const cobro = await cheque('150.00', [[primero, '100.00']], {
      fecha: haceDias(8),
      diferenciasMenores: [{ cargoId: primero, monto: '1.00' }],
    });
    await aplicar(cobro, segundo, '50.00');
    const rechazo = haceDias(5);

    await enviar(`cobros/${cobro}/rechazar`, { motivo: 'Sin fondos', fecha: rechazo });

    const publicados = await eventos(cobro, [primero, segundo]);
    const de = (nombre: string) => publicados.find((evento) => evento.nombre === nombre)!.datos;
    expect(de('cobro_rechazado').fechaDeRechazo).toBe(rechazo);
    expect(de('ajuste_anulado').fechaDeAnulacion).toBe(rechazo);
    expect(de('saldo_a_favor_desaplicado').fecha).toBe(HOY);
    for (const corte of [haceDias(6), rechazo, haceDias(1), HOY]) {
      const esperado = 15_100 + segunEventos(publicados, corte);
      expect(await saldoDeLaCartera([primero, segundo], corte), corte).toBe(esperado);
    }
  });

  it('quitar una aplicación un mes después se publica con el día en que se quitó', async () => {
    const [primero, segundo] = [await c.sembrarCargo('10.00', null), await c.sembrarCargo('5.00', null)];
    const cobro = await cheque('15.00', [[primero, '10.00']]);
    await aplicar(cobro, segundo, '5.00');
    const [fila] = await comoPropietario<{ id: string }>(
      `update cuentas_por_cobrar.aplicaciones_de_cobros set fecha = $3
       where cobro_id = $1 and cargo_id = $2 returning id`,
      [cobro, segundo, haceDias(35)],
    );

    await enviar(`aplicaciones-de-cobros/${fila!.id}/quitar`, { motivo: 'Era de otra' }, 204);

    const publicados = await eventos(cobro, []);
    const desaplicado = publicados.find(({ nombre }) => nombre === 'saldo_a_favor_desaplicado')!.datos;
    expect(desaplicado).toMatchObject({ cargoId: segundo, fecha: HOY });
  });
});

/** Una factura que entró hoy desde «Por cobrar sin cartera», en una empresa aparte con Libro de ventas. */
async function cargoIngresadoHoy() {
  const escenario = await prepararEscenarioDeVentas(entorno, 'rechazosinaux', [
    ...['terceros', 'libro-de-compras', 'libro-de-ventas', 'cuentas-por-cobrar'],
  ]);
  const { empresaId, propietario } = escenario.cuenta;
  await fijarTopeDeCobroDirecto(entorno, empresaId, 100000);
  const cartera = (encendida: boolean) =>
    comoPropietario(
      'update cuentas_por_cobrar.funciones_de_empresa set cartera = $2, credito = $2 where empresa_id = $1',
      [empresaId, encendida],
    );
  await cartera(false);
  const factura = await propietario.post(
    RUTA_DOCUMENTOS_DE_VENTA,
    documentoDeVentaDePrueba(escenario, {
      ...{ serie: 'SC', numero: 'R1', fechaEmision: haceDias(20) },
      liquidacion: [{ clase: 'por_cobrar_sin_cartera', monto: '1120.00' }],
    }),
  );
  expect(factura.estado, JSON.stringify(factura.cuerpo)).toBe(201);
  await cartera(true);
  const documentoId = factura.cuerpo.documento.id as string;
  await propietario.post(`/api/${P}/sin-cartera/ingresar`, {
    documentos: [{ documentoId, clase: 'por_cobrar_sin_cartera' }],
  });
  const [cargo] = await comoPropietario<{ id: string }>(
    'select id from cuentas_por_cobrar.documentos where documento_id = $1',
    [documentoId],
  );
  return { escenario, cargoId: cargo!.id };
}

describe('un cargo que entró desde «sin auxiliar» después del rechazo del banco', () => {
  it('la aplicación del rechazo sale con el día del ingreso y los eventos cuadran en cada corte', async () => {
    const { escenario, cargoId } = await cargoIngresadoHoy();
    const { propietario, empresaId } = escenario.cuenta;
    const cobro = await propietario.post(`/api/${P}/cobros`, {
      ...{ clienteId: escenario.clienteId, forma: 'directo', medio: 'cheque', monto: '1120.00' },
      ...{ referencia: '31', bancoDelCheque: 'Industrial', fecha: haceDias(10) },
      aplicaciones: [{ cargoId, monto: '1120.00' }],
    });
    expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);

    const rechazo = await propietario.post(`/api/${P}/cobros/${cobro.cuerpo.id}/rechazar`, {
      ...{ motivo: 'Sin fondos', fecha: haceDias(5) },
    });

    expect(rechazo.estado, JSON.stringify(rechazo.cuerpo)).toBe(200);
    const publicados = await comoPropietario<{ nombre: string; datos: Datos }>(
      `select replace(nombre, 'cuentas-por-cobrar.', '') as nombre, datos from core.registro_de_eventos
       where datos->>'empresaId' = $1 and datos->>'cobroId' = $2`,
      [empresaId, cobro.cuerpo.id],
    );
    const rechazado = publicados.find(({ nombre }) => nombre === 'cobro_rechazado')!.datos;
    expect(rechazado.fechaDeRechazo).toBe(haceDias(5));
    expect(rechazado.aplicaciones).toEqual([{ cargoId, montoCentavos: 112_000, fecha: HOY }]);
    for (const corte of [haceDias(10), haceDias(5), haceDias(1), HOY]) {
      const saldos = await propietario.get(`/api/${P}/clientes/${escenario.clienteId}/saldos?corte=${corte}`);
      const cargo = (saldos.cuerpo.cargos as Array<{ id: string; saldo: string }>).find(({ id }) => id === cargoId);
      const enCartera = Math.round(Number(cargo?.saldo ?? 0) * 100);
      expect(enCartera, corte).toBe((corte >= HOY ? 112_000 : 0) + segunEventos(publicados, corte));
    }
  });
});
