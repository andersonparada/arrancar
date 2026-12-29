/**
 * FEL-C3: vender y entregar con el certificador de la empresa. La venta queda pendiente de certificar, sin cargo ni
 * recibo, con su solicitud; lo que no se puede facturar no se vende.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { registrarCliente } from './soporte/escenario-de-ventas.js';
import { hacerAgenteElCliente } from './soporte/escenario-de-retenciones-de-venta.js';
import { existenciaDe } from './ventas-con-descarga.soporte.js';
import { eventos } from './ventas-vcj8.soporte.js';
import { P, VENTAS } from './ventas-y-cobros.soporte.js';
import {
  prepararConCertificador,
  solicitudDe,
  venderCertificada,
  ventaCertificada,
  type EscenarioConCertificador,
} from './ventas-con-certificador.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConCertificador;

beforeAll(async () => {
  e = await prepararConCertificador(entorno, 'concertificador');
});

const vender = async (cambios: Record<string, unknown> = {}) => {
  const respuesta = await venderCertificada(e, cambios);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo;
};
const codigoDe = async (cambios: Record<string, unknown>) => (await venderCertificada(e, cambios)).cuerpo.error?.codigo;

/** Un cliente marcado como contribuyente especial, que retiene al pagar. */
async function clienteQueRetiene(nombre: string, nit: string) {
  const agente = await registrarCliente(e.cuenta, nombre, { nit });
  await hacerAgenteElCliente(
    { ...e, terceroId: agente.terceroId } as unknown as Parameters<typeof hacerAgenteElCliente>[0],
    { agenteDeRetencionIva: 'contribuyente_especial' },
  );
  return agente;
}

const rastroDe = async (ventaId: string) => {
  const [fila] = await comoPropietario<{ cargos: number; recibos: number; ventas: number }>(
    `select (select count(*)::int from cuentas_por_cobrar.documentos where venta_id = $1) as cargos,
            (select count(*)::int from cuentas_por_cobrar.cobros where venta_id = $1) as recibos,
            (select count(*)::int from cuentas_por_cobrar.ventas where id = $1) as ventas`,
    [ventaId],
  );
  return fila!;
};

describe('vender con el certificador', () => {
  it('de contado a consumidor final queda pendiente, sin ficha, sin cargo ni recibo y con su solicitud', async () => {
    const antes = await existenciaDe(e.articuloId);

    const venta = await vender({ nombreDelConsumidorFinal: 'Doña Marta' });

    expect(venta).toMatchObject({
      ...{ clase: 'formal', pendienteDeCertificar: true, clienteId: null, factura: null },
      ...{ numeroImpreso: null, nombreDelCliente: 'Doña Marta', total: '1120.00', recibos: [] },
    });
    expect(antes - (await existenciaDe(e.articuloId))).toBe(10);
    expect(await rastroDe(venta.id)).toMatchObject({ cargos: 0, recibos: 0 });
    const solicitud = await solicitudDe(venta.id);
    expect(solicitud).toMatchObject({ estado: 'pendiente', tipo_dte: 'FACT' });
    expect(solicitud!.documento).toMatchObject({
      receptor: { clase: 'cf', identificacion: 'CF', nombre: 'Doña Marta' },
      emisor: { codigoDeEstablecimiento: 1, regimenIva: 'general' },
      totalCentavos: 112_000,
      lineas: [{ cantidad: '10', precioUnitario: '112.00', totalCentavos: 112_000 }],
    });
    expect((await eventos('venta_registrada', 'ventaId', venta.id))[0]).toMatchObject({
      pendienteDeCertificar: true,
      cargoId: null,
    });
    expect((await e.dueno.get(`${VENTAS}/${venta.id}`)).cuerpo.pendienteDeCertificar).toBe(true);
  });

  it('al cliente con NIT le sale a su nombre; al crédito no deja cargo pero ocupa su límite', async () => {
    const { clienteId } = await registrarCliente(e.cuenta, 'Con Limite', { nit: '12345679' });
    await comoPropietario(
      `insert into cuentas_por_cobrar.condiciones_de_credito (empresa_id, cuenta_id, cliente_id, limite_de_credito)
       values ($1, $2, $3, 2000)`,
      [e.cuenta.empresaId, e.cuenta.cuentaId, clienteId],
    );
    const credito = () => ({ clienteId, condicion: 'credito', pagos: [] });

    const primera = await vender(credito());

    expect((await solicitudDe(primera.id))!.documento.receptor).toMatchObject({
      clase: 'nit',
      identificacion: '12345679',
    });
    expect(await rastroDe(primera.id)).toMatchObject({ cargos: 0 });
    const disponible = await e.dueno.get(`/api/${P}/mostrador/clientes/${clienteId}/credito`);
    expect(disponible.cuerpo).toMatchObject({ saldo: '1120.00', limite: '2000.00', disponible: '880.00' });
    const segunda = await vender(credito());
    expect(segunda.avisos.join(' ')).toMatch(/límite de crédito/);
  });

  it('la cambiaria lleva un abono por lo fiado y no existe de contado ni a consumidor final', async () => {
    const forma = { formaId: e.formaCambiariaId };

    const venta = await vender({ ...forma, clienteId: e.clienteId, condicion: 'credito', pagos: [] });

    expect((await solicitudDe(venta.id))!.documento.abonos).toMatchObject([{ montoCentavos: 112_000 }]);
    expect(await codigoDe({ ...forma, clienteId: e.clienteId })).toBe('factura_cambiaria_de_contado');
  });

  it('el reintento con la misma clave responde la misma venta y no pide otra factura', async () => {
    const pedido = ventaCertificada(e);

    const primera = await e.dueno.post(`${VENTAS}/con-certificador`, pedido);
    const segunda = await e.dueno.post(`${VENTAS}/con-certificador`, pedido);
    const otra = await e.dueno.post(`${VENTAS}/con-certificador`, { ...pedido, nombreDelConsumidorFinal: 'Otro' });

    expect(segunda.cuerpo.id).toBe(primera.cuerpo.id);
    expect(otra.cuerpo.error.codigo).toBe('clave_de_idempotencia_reutilizada');
    const [total] = await comoPropietario<{ n: number }>(
      'select count(*)::int as n from facturacion_fel.solicitudes where documento_dueno_id = $1',
      [primera.cuerpo.id],
    );
    expect(total!.n).toBe(1);
  });
});

describe('lo que no se puede facturar no se vende', () => {
  const sinDejarNada = async (cambios: Record<string, unknown>) => {
    const antes = await existenciaDe(e.articuloId);
    const codigo = await codigoDe(cambios);
    expect(await existenciaDe(e.articuloId)).toBe(antes);
    return codigo;
  };

  it('a consumidor final sobre el tope, una línea sin concepto y el establecimiento incompleto', async () => {
    const grande = {
      lineas: [{ productoId: e.maizId, cantidad: '30' }],
      pagos: [{ medioId: e.medios.efectivo, monto: '3360.00' }],
    };
    const sinConcepto = {
      lineas: [{ productoId: e.productos.corte, cantidad: '1' }],
      pagos: [{ medioId: e.medios.efectivo, monto: '50.00' }],
    };

    expect(await sinDejarNada(grande)).toBe('consumidor_final_no_admitido');
    expect(await codigoDe(sinConcepto)).toBe('linea_no_facturable');
    await comoPropietario('update empresas.localidades set codigo_postal = null where id = $1', [e.localidadId]);
    expect(await sinDejarNada({})).toBe('documento_no_valido');
    await comoPropietario(`update empresas.localidades set codigo_postal = '01001' where id = $1`, [e.localidadId]);
  });

  it('si la empresa obliga a identificar, a consumidor final no se vende', async () => {
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
    const ruta = '/api/configuracion/cuentas-por-cobrar.fel.nit_en_ventas_menores';
    const cambiado = await entorno.soporte.put(ruta, { nivel: 'empresa', valor: 'obligar' });
    expect(cambiado.estado, JSON.stringify(cambiado.cuerpo)).toBeLessThan(300);

    expect(await codigoDe({})).toBe('consumidor_final_no_admitido');
    expect((await venderCertificada(e, { clienteId: e.clienteId })).estado).toBe(201);

    await entorno.soporte.put(ruta, { nivel: 'empresa', valor: 'sugerir' });
  });

  it('a quien retiene no se le cobra más que el neto ni se le toma un pedido de contado', async () => {
    const agente = await clienteQueRetiene('Agente Retenedor', '11111119');
    const grande = {
      clienteId: agente.clienteId,
      lineas: [{ productoId: e.maizId, cantidad: '100' }],
      pagos: [{ medioId: e.medios.efectivo, monto: '11200.00' }],
    };

    expect(await sinDejarNada(grande)).toBe('cobro_sobre_el_neto_de_retencion');

    const pedido = {
      ...{ ...grande, entrega: 'pendiente', anticipo: { naturaleza: 'bien' } },
      pagos: [{ medioId: e.medios.efectivo, monto: '500.00' }],
    };
    expect(await sinDejarNada(pedido)).toBe('pedido_de_contado_con_retencion');
    expect((await venderCertificada(e, { ...pedido, condicion: 'mixto' })).estado).toBe(201);
  });

  it('el producto exento lleva su base legal al documento', async () => {
    await comoPropietario(
      `update cuentas_por_cobrar.productos set clase_fiscal = 'exenta', escenario_de_exencion = 5 where id = $1`,
      [e.maizId],
    );

    const venta = await vender();

    expect((await solicitudDe(venta.id))!.documento.lineas[0]!.escenarioDeExencion).toBe(5);
    await comoPropietario(
      `update cuentas_por_cobrar.productos set clase_fiscal = 'gravada', escenario_de_exencion = null where id = $1`,
      [e.maizId],
    );
  });
});

describe('un pedido con certificador', () => {
  const pedido = () => ({
    clienteId: e.clienteId,
    entrega: 'pendiente',
    anticipo: { naturaleza: 'bien' },
    pagos: [{ medioId: e.medios.efectivo, monto: '500.00' }],
  });

  it('deja el anticipo y pide la factura solo al entregarse, sin cargo', async () => {
    const tomado = await vender(pedido());
    expect(await solicitudDe(tomado.id)).toBeNull();
    expect(await rastroDe(tomado.id)).toMatchObject({ cargos: 0, recibos: 1 });

    const entregado = await e.dueno.post(`${VENTAS}/${tomado.id}/entregar`, {
      pagos: [{ medioId: e.medios.efectivo, monto: '620.00' }],
    });

    expect(entregado.estado, JSON.stringify(entregado.cuerpo)).toBe(200);
    expect(entregado.cuerpo).toMatchObject({ entrega: 'entregada', pendienteDeCertificar: true });
    expect(await rastroDe(tomado.id)).toMatchObject({ cargos: 0, recibos: 1 });
    expect((await solicitudDe(tomado.id))!.documento.emitidoEn.slice(0, 10)).toBe(HOY);
    expect((await eventos('venta_entregada', 'ventaId', tomado.id))[0]).toMatchObject({
      pendienteDeCertificar: true,
      cargoId: null,
    });
  });
});

describe('un pedido cuyo anticipo rebotó', () => {
  it('la cambiaria sale con el abono por todo lo que el cliente debe', async () => {
    const cheque = { medioId: e.medios.cheque, monto: '500.00', referencia: '8812', bancoDelCheque: 'Industrial' };
    const tomado = await vender({
      ...{ formaId: e.formaCambiariaId, clienteId: e.clienteId, condicion: 'mixto', pagos: [cheque] },
      ...{ entrega: 'pendiente', anticipo: { naturaleza: 'bien' } },
    });
    const [recibo] = await comoPropietario<{ id: string }>(
      'select id from cuentas_por_cobrar.cobros where venta_id = $1',
      [tomado.id],
    );
    const rechazo = await e.dueno.post(`/api/${P}/cobros/${recibo!.id}/rechazar`, {
      ...{ motivo: 'Sin fondos', yaSalioDeLaCaja: true },
    });
    expect(rechazo.estado, JSON.stringify(rechazo.cuerpo)).toBe(200);

    const entregado = await e.dueno.post(`${VENTAS}/${tomado.id}/entregar`, { pagos: [] });

    expect(entregado.estado, JSON.stringify(entregado.cuerpo)).toBe(200);
    expect((await solicitudDe(tomado.id))!.documento.abonos).toMatchObject([{ montoCentavos: 112_000 }]);
  });
});

describe('quien no vende con certificador no nota nada', () => {
  it('la venta de control sigue igual en la misma empresa', async () => {
    const control = await e.dueno.post(VENTAS, {
      ...ventaCertificada(e, { formaId: e.formaId }),
      motivoDeControl: 'contingencia',
    });

    expect(control.estado, JSON.stringify(control.cuerpo)).toBe(201);
    expect(control.cuerpo.clase).toBe('control');
    expect(control.cuerpo).not.toHaveProperty('pendienteDeCertificar');
    expect(await solicitudDe(control.cuerpo.id)).toBeNull();
    expect((await e.dueno.post(VENTAS, ventaCertificada(e))).estado).toBe(404);
  });
});
