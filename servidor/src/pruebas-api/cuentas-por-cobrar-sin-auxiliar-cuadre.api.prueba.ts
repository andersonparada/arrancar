/**
 * CXC-1s, las pruebas de cuadratura entre «Clientes sin auxiliar» y la cartera: fechas, notas ingresadas, anulaciones
 * con su rastro, lo que impide anular, «Reflejar anulación de la SAT» y lo que se cuenta por aclarar.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { busEventos } from '../modulos/core/eventos/bus-eventos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { haceDias, HOY } from './soporte/escenario-de-documentos.js';
import { filaDeEmitidos, subirEmitidos, xlsDeEmitidos } from './soporte/escenario-de-bandeja-de-ventas.js';
import { sinModulo } from './soporte/sin-modulo.js';
import { BANDEJA, porCobrar, RUTA, usarEscenarioSinAuxiliar } from './soporte/escenario-sin-auxiliar.js';

const s = usarEscenarioSinAuxiliar('sinauxcuadre');
const { facturar, deLaBandeja, ingresar, enCartera, anular, propietario, registrar, notaSobre } = s;
const RETENCIONES = '/api/libro-de-ventas/retenciones';
const anuladosEnElLibro: Array<{ documentoId: string; resueltoPorLaCartera: unknown[] }> = [];

beforeAll(async () => {
  await s.preparar();
  busEventos.suscribir('libro-de-ventas.documento_anulado', (datos) => void anuladosEnElLibro.push(datos));
});

const favor = (monto: string) => ({ clase: 'saldo_a_favor_sin_cartera', monto });
const rebaja = (monto: string) => ({ clase: 'rebaja_por_cobrar_sin_cartera', monto });

/** Una nota registrada con la cartera apagada sobre la factura. */
async function notaApagada(factura: string, total: string, cambios: Record<string, unknown>) {
  await s.cartera(false);
  const numero = `NAP-${total}-${factura.slice(0, 8)}`;
  const respuesta = await registrar(numero, notaSobre(factura, total, cambios));
  await s.cartera(true);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.documento.id as string;
}

const informar = async (documentoId: string, monto: string) =>
  (
    await propietario().post(RETENCIONES, {
      documentoId,
      regla: 'iva_sector_publico',
      base: '1000.00',
      monto,
    })
  ).cuerpo.resultado.id as string;

const liquidaciones = (documentoId: string) =>
  comoPropietario(
    `select momento, clase, monto::text from libro_de_ventas.liquidaciones_de_documento where documento_id = $1
     order by momento, clase`,
    [documentoId],
  );
const bajas = (documentoId: string) =>
  comoPropietario(
    `select clase, monto::text from libro_de_ventas.bajas_sin_cartera where documento_id = $1 and estado = 'vigente'`,
    [documentoId],
  );

async function ingresada(numero: string, cambios: Record<string, unknown> = {}) {
  const id = await facturar(numero, [porCobrar('1120.00')], cambios);
  await ingresar(id);
  const [cargo] = await enCartera(id);
  return { id, cargo: cargo as { id: string } };
}

describe('fechas y saldos al corte', () => {
  it('un saldo a favor ingresado no se aplica con fecha anterior; al corte, el neto es 700', async () => {
    const normal = await registrar('N1', {
      fechaEmision: haceDias(20),
      lineas: [{ conceptoDeIngresoId: s.escenario().conceptoId, total: '1000.00' }],
    });
    const aFavor = await facturar('N2', [{ clase: 'valores_por_depositar', monto: '300.00' }], {
      fechaEmision: haceDias(20),
      lineas: [{ conceptoDeIngresoId: s.escenario().conceptoId, total: '300.00' }],
    });
    await anular(aFavor, { liquidacion: { destinoDelDinero: 'saldo_a_favor' } });
    await ingresar(aFavor, 'saldo_a_favor_sin_cartera');
    const [abono] = await enCartera(aFavor);
    const [cargo] = await enCartera(normal.cuerpo.documento.id);
    const alAyer = await s.saldosAlCorte(haceDias(1));

    const antes = await propietario().post(`${RUTA}/abonos/${abono.id}/aplicar`, {
      fecha: haceDias(1),
      aplicaciones: [{ cargoId: cargo.id, monto: '300.00' }],
    });

    expect(antes.cuerpo.error.codigo, JSON.stringify(antes.cuerpo)).toBe('fecha_de_aplicacion_invalida');
    expect(alAyer.cargos.find(({ id }) => id === cargo.id)?.saldo).toBe('1000.00');
    expect(alAyer.abonos.map(({ id }) => id)).not.toContain(abono.id);
    expect(
      await comoPropietario('select fecha::text from libro_de_ventas.bajas_sin_cartera where documento_id = $1', [
        aFavor,
      ]),
    ).toEqual([{ fecha: HOY }]);
  });

  it('la nota fechada antes del ingreso y registrada después se aplica desde el día del ingreso', async () => {
    const { id, cargo } = await ingresada('N3', { fechaEmision: haceDias(20) });

    const nota = await registrar('NN3', notaSobre(id, '112.00', { fechaEmision: haceDias(5) }));

    expect(nota.estado, JSON.stringify(nota.cuerpo)).toBe(201);
    const [abono] = await enCartera(nota.cuerpo.documento.id);
    const aplicaciones = await comoPropietario(
      'select fecha::text from cuentas_por_cobrar.aplicaciones_de_abonos where cargo_id = $1',
      [cargo.id],
    );
    expect(aplicaciones).toEqual([{ fecha: HOY }]);
    const alAyer = await s.saldosAlCorte(haceDias(1));
    expect(alAyer.abonos.find(({ id }) => id === abono.id)?.saldo).toBe('112.00');
    expect(alAyer.cargos.map(({ id }) => id)).not.toContain(cargo.id);
  });
});

describe('lo que vuelve al anular', () => {
  it('la nota previa anulada reaparece como segundo cargo; la retención anulada, por Q100', async () => {
    const conNota = await facturar('V1', [porCobrar('1120.00')]);
    const nota = await notaApagada(conNota, '112.00', { liquidacion: [rebaja('112.00')] });
    await ingresar(conNota);
    await anular(nota);
    const conRetencion = await facturar('V2', [porCobrar('1120.00')]);
    const retencionId = await informar(conRetencion, '100.00');
    await ingresar(conRetencion);
    await propietario().post(`${RETENCIONES}/${retencionId}/anular`, { motivo: 'Prueba' });

    expect((await enCartera(conNota)).map((d: { total: string }) => d.total)).toEqual(['1008.00']);
    expect(await deLaBandeja(conNota)).toEqual([expect.objectContaining({ saldo: '112.00' })]);
    expect((await enCartera(conRetencion)).map((d: { total: string }) => d.total)).toEqual(['1020.00']);
    expect(await deLaBandeja(conRetencion)).toEqual([expect.objectContaining({ saldo: '100.00' })]);
  });

  it('la nota a favor ingresada y anulada no escribe contrapartida: las cuentas puente quedan en cero', async () => {
    const factura = await facturar('V3', [{ clase: 'valores_por_depositar', monto: '1120.00' }]);
    const nota = await notaApagada(factura, '300.00', { liquidacion: [favor('300.00')] });
    await ingresar(nota, 'saldo_a_favor_sin_cartera');

    const respuesta = await anular(nota);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(await liquidaciones(nota)).toEqual([{ momento: 'registro', clase: favor('').clase, monto: '300.00' }]);
    expect(await bajas(nota)).toEqual([{ clase: favor('').clase, monto: '300.00' }]);
    expect(await enCartera(nota)).toEqual([expect.objectContaining({ estado: 'anulado' })]);
  });
});

describe('anular la factura ingresada', () => {
  it('con un cruce y una diferencia perdonada al cobrar, quedan anulados con su rastro', async () => {
    const { id, cargo } = await ingresada('X1');
    await s.cobrar(cargo.id, '499.50', { diferenciasMenores: [{ cargoId: cargo.id, monto: '0.50' }] });
    const anticipo = await s.cobrar(cargo.id, '100.00', {
      aplicaciones: [],
      anticipo: { naturaleza: 'bien' },
      claseDelSaldoAFavor: 'pago_de_control',
    });
    const cruce = await propietario().post(`${RUTA}/cobros/${anticipo.id}/cruzar`, {
      cargoId: cargo.id,
      monto: '100.00',
      motivo: 'Prueba',
    });
    expect(cruce.estado, JSON.stringify(cruce.cuerpo)).toBeLessThan(300);

    const respuesta = await anular(id);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    const estados = await comoPropietario(
      `select 'cruce' as que, estado from cuentas_por_cobrar.cruces_de_saldo where cargo_id = $1
       union all select 'ajuste', estado from cuentas_por_cobrar.ajustes_de_saldo where documento_id = $1 order by que`,
      [cargo.id],
    );
    expect(estados).toEqual([
      { que: 'ajuste', estado: 'anulado' },
      { que: 'cruce', estado: 'anulado' },
    ]);
  });

  it('una diferencia perdonada aparte o un castigo impiden anular', async () => {
    const perdonada = await ingresada('X2');
    const ajuste = await propietario().post(`${RUTA}/ajustes`, {
      documentoId: perdonada.cargo.id,
      monto: '0.50',
      motivo: 'Centavos',
    });
    expect(ajuste.estado, JSON.stringify(ajuste.cuerpo)).toBe(201);
    const castigada = await ingresada('X3');
    await comoPropietario(
      `insert into cuentas_por_cobrar.castigos (empresa_id, numero, anio_de_numero, cliente_id, cargo_id, fecha, monto,
         causa, motivo, respaldo, regimen_isr_de_la_empresa)
       values ($1, 1, 0, $2, $3, $4, 100, 'otra', 'Prueba', 'Acta', 'utilidades')`,
      [s.escenario().cuenta.empresaId, s.escenario().clienteId, castigada.cargo.id, HOY],
    );

    for (const { id } of [perdonada, castigada]) {
      const respuesta = await anular(id);
      expect(respuesta.cuerpo.error.codigo, JSON.stringify(respuesta.cuerpo)).toBe('cargo_con_movimientos');
      expect(await enCartera(id)).toEqual([expect.objectContaining({ estado: 'vigente' })]);
    }
  });

  it('el evento de la anulación dice cuánto resuelve la cartera', async () => {
    const { id } = await ingresada('X4');

    await anular(id);

    expect(anuladosEnElLibro.find((e) => e.documentoId === id)?.resueltoPorLaCartera).toEqual([
      expect.objectContaining({ clase: 'por_cobrar_sin_cartera', montoCentavos: 112000 }),
    ]);
  });

  it('«Reflejar anulación de la SAT» escribe la contrapartida de lo que volvió a quedar sin cartera', async () => {
    const fila = filaDeEmitidos({ 'Marca de anulado': 'Si' });
    const subida = await subirEmitidos(propietario(), xlsDeEmitidos([fila]));
    expect(subida.estado, JSON.stringify(subida.cuerpo)).toBe(200);
    const id = await facturar('X5', [porCobrar('1120.00')], {
      tipoDte: 'FACT',
      tipo: undefined,
      autorizacionFel: fila[1],
    });
    const retencionId = await informar(id, '100.00');
    await ingresar(id);
    await propietario().post(`${RETENCIONES}/${retencionId}/anular`, { motivo: 'Prueba' });
    const { cuentaId } = s.escenario().cuenta;

    await sinModulo({ entorno: s.entorno, cuentaId, modulo: 'cuentas-por-cobrar' }, async () => {
      const respuesta = await propietario().post(`/api/libro-de-ventas/documentos/${id}/reflejar-anulacion-sat`, {});
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    });

    expect((await liquidaciones(id)).filter((l) => l.momento === 'anulacion')).toEqual([
      { momento: 'anulacion', clase: 'rebaja_por_cobrar_sin_cartera', monto: '100.00' },
    ]);
  });
});

describe('notas que no dicen cómo se cobraron', () => {
  it('las de débito y las de abono se cuentan cada una en su grupo', async () => {
    const porAclarar = async () => (await propietario().get(`${BANDEJA}/por-aclarar`)).cuerpo;
    const factura = await facturar('P1', [porCobrar('1120.00')]);
    const antes = await porAclarar();

    await notaApagada(factura, '112.00', { tipo: 'nota_de_debito' });
    await notaApagada(factura, '56.00', { tipo: 'nota_de_abono' });

    const despues = await porAclarar();
    expect(despues.notasDeDebito.cantidad).toBe(antes.notasDeDebito.cantidad + 1);
    expect(despues.notasDeAbono.cantidad).toBe(antes.notasDeAbono.cantidad + 1);
    expect(despues.facturas).toEqual(antes.facturas);
  });
});
