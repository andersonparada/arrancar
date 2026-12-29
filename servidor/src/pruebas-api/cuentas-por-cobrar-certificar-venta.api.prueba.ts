/**
 * FEL-C4: al certificar nacen el documento del Libro (con el IVA del XML), la certificación, el cargo y los recibos; si
 * el mes ya se declaró, la factura espera a que alguien pida registrarla en ese mes.
 */
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import { dependenciasDelMotor } from '../modulos/facturacion-fel/composicion/motor.js';
import { filaDe, MotorDePrueba } from './facturacion-fel-motor.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { registrarCliente } from './soporte/escenario-de-ventas.js';
import { hacerAgenteElCliente } from './soporte/escenario-de-retenciones-de-venta.js';
import {
  prepararConCertificador,
  rastroDe,
  venderCertificada,
  type EscenarioConCertificador,
} from './ventas-con-certificador.soporte.js';
import { auditoria, crearPersona, eventos } from './ventas-vcj8.soporte.js';
import { VENTAS } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConCertificador;
let motor: MotorDePrueba;

beforeAll(async () => {
  e = await prepararConCertificador(entorno, 'certificalaventa');
});

/** Lo que dejó una prueba no lo vuelve a tomar el motor en la siguiente. */
const darPorEntregadas = () =>
  comoPropietario(
    'update facturacion_fel.solicitudes set entregada_al_dueno_en = now() where entregada_al_dueno_en is null',
    [],
  );

beforeEach(async () => {
  await darPorEntregadas();
  motor = new MotorDePrueba();
});

/** El motor con el aviso de verdad al dueño de la solicitud. */
async function trabajar(): Promise<void> {
  const { dueno } = dependenciasDelMotor(dependenciasCompartidas(), () => undefined);
  await motor.vuelta({ dueno });
  await motor.vuelta({ dueno });
}

const vender = async (cambios: Record<string, unknown> = {}) => {
  const respuesta = await venderCertificada(e, cambios);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo;
};

async function solicitudDeLaVenta(ventaId: string) {
  const [{ id }] = (await comoPropietario<{ id: string }>(
    'select id from facturacion_fel.solicitudes where documento_dueno_id = $1',
    [ventaId],
  )) as [{ id: string }];
  return filaDe(id).then((fila) => ({ ...fila, id }));
}

const saldoDelCargo = async (cargoId: string) =>
  (await e.dueno.get(`/api/cuentas-por-cobrar/documentos/${cargoId}`)).cuerpo.saldo;

const eventoDelLibro = async (documentoId: string) =>
  (
    await comoPropietario<{ datos: Record<string, unknown> }>(
      `select datos from core.registro_de_eventos
        where nombre = 'libro-de-ventas.documento_registrado' and datos->>'documentoId' = $1`,
      [documentoId],
    )
  ).map((fila) => fila.datos);

describe('certificar la venta', () => {
  it('de contado a consumidor final deja el documento del Libro con el IVA del XML, sin cargo ni recibo', async () => {
    const venta = await vender();

    await trabajar();

    const rastro = await rastroDe(venta.id);
    expect(rastro).toMatchObject({
      ...{ estado_fiscal: 'certificado', fecha_de_emision: HOY, cargo_id: null, recibos: [] },
      ...{ medio: 'certificador', captura: 'automatica', verificacion: 'verificado' },
      ...{ total: '1120.00', iva: '120.00', cliente_del_libro: null, destino: null },
    });
    expect(rastro.xml_archivo_id).not.toBeNull();
    expect((await solicitudDeLaVenta(venta.id)).entregada_al_dueno_en).not.toBeNull();
    expect((await eventoDelLibro(rastro.documento_id))[0]).toMatchObject({
      cobradoEnLaVenta: [{ montoCentavos: 112_000 }],
    });
    expect((await eventos('venta_certificada', 'ventaId', venta.id))[0]).toMatchObject({
      fecha: HOY,
      fechaDeLaEntrega: HOY,
    });
    expect((await e.dueno.get(`${VENTAS}/${venta.id}`)).cuerpo).not.toHaveProperty('pendienteDeCertificar');
  });

  it('avisar otra vez la misma solicitud no duplica nada', async () => {
    const venta = await vender({ clienteId: e.clienteId });
    await trabajar();
    await comoPropietario(
      `update facturacion_fel.solicitudes
          set entregada_al_dueno_en = null, proximo_intento_en = now() - interval '1 minute'
        where documento_dueno_id = $1`,
      [venta.id],
    );

    await trabajar();

    expect((await rastroDe(venta.id)).recibos).toHaveLength(1);
    expect(await eventos('venta_certificada', 'ventaId', venta.id)).toHaveLength(1);
    expect((await solicitudDeLaVenta(venta.id)).entregada_al_dueno_en).not.toBeNull();
  });

  it('la cambiaria mixta deja el cargo por el total y el recibo de lo cobrado', async () => {
    const venta = await vender({
      ...{ formaId: e.formaCambiariaId, clienteId: e.clienteId, condicion: 'mixto' },
      pagos: [{ medioId: e.medios.efectivo, monto: '400.00' }],
    });

    await trabajar();

    const rastro = await rastroDe(venta.id);
    expect(rastro).toMatchObject({ estado_fiscal: 'certificado', destino: 'cuentas-por-cobrar' });
    expect(rastro.recibos).toEqual([{ monto: '400.00', fecha: HOY, aplicado: '400.00' }]);
    expect(await saldoDelCargo(rastro.cargo_id)).toBe('720.00');
    const [cobro] = await comoPropietario<{ datos: Record<string, unknown> }>(
      `select datos from core.registro_de_eventos
        where nombre = 'cuentas-por-cobrar.cobro_registrado' and datos->>'ventaId' = $1`,
      [venta.id],
    );
    expect(cobro!.datos).toMatchObject({ fechaContable: HOY, montoCentavos: 40_000 });
  });

  it('el anticipo del pedido se aplica y lo cobrado al entregar deja su recibo', async () => {
    const pedido = await vender({
      ...{ clienteId: e.clienteId, entrega: 'pendiente', anticipo: { naturaleza: 'bien' } },
      pagos: [{ medioId: e.medios.efectivo, monto: '500.00' }],
    });
    const entregado = await e.dueno.post(`${VENTAS}/${pedido.id}/entregar`, {
      pagos: [{ medioId: e.medios.efectivo, monto: '620.00' }],
    });
    expect(entregado.estado, JSON.stringify(entregado.cuerpo)).toBe(200);

    await trabajar();

    const rastro = await rastroDe(pedido.id);
    expect(rastro.recibos.map((recibo: { aplicado: string }) => recibo.aplicado)).toEqual(['500.00', '620.00']);
    expect(await saldoDelCargo(rastro.cargo_id)).toBe('0.00');
    expect(await eventos('saldo_a_favor_aplicado', 'cargoId', rastro.cargo_id)).toMatchObject([
      { montoCentavos: 50_000, fecha: HOY },
    ]);
  });

  it('certificada, su anticipo queda libre: se quita y lo vuelve a aplicar quien no tiene la caja', async () => {
    const pedido = await vender({
      ...{ clienteId: e.clienteId, entrega: 'pendiente', anticipo: { naturaleza: 'bien' }, condicion: 'mixto' },
      pagos: [{ medioId: e.medios.efectivo, monto: '500.00' }],
    });
    await e.dueno.post(`${VENTAS}/${pedido.id}/entregar`, { pagos: [] });
    await trabajar();
    const { cargo_id: cargoId } = await rastroDe(pedido.id);
    const [aplicacion] = await comoPropietario<{ id: string; cobro_id: string }>(
      `select id, cobro_id from cuentas_por_cobrar.aplicaciones_de_cobros where cargo_id = $1 and vigente`,
      [cargoId],
    );
    const { cliente } = await crearPersona(entorno, e, {
      nombres: 'Ajena',
      permisos: ['cobros.ver', 'cobros.aplicar'],
    });
    const quitada = await cliente.post(`/api/cuentas-por-cobrar/aplicaciones-de-cobros/${aplicacion!.id}/quitar`, {
      motivo: 'Iba a otra factura',
    });
    expect(quitada.estado, JSON.stringify(quitada.cuerpo)).toBe(204);

    const repuesta = await cliente.post(`/api/cuentas-por-cobrar/cobros/${aplicacion!.cobro_id}/aplicar`, {
      aplicaciones: [{ cargoId, monto: '500.00' }],
    });

    expect(repuesta.estado, JSON.stringify(repuesta.cuerpo)).toBe(200);
    expect(await saldoDelCargo(cargoId)).toBe('620.00');
  });

  it('a quien retiene y paga el neto el cargo le queda debiendo solo la retención', async () => {
    const agente = await registrarCliente(e.cuenta, 'Exportadora Retiene', { nit: '11111119' });
    await hacerAgenteElCliente(
      { ...e, terceroId: agente.terceroId } as unknown as Parameters<typeof hacerAgenteElCliente>[0],
      { agenteDeRetencionIva: 'contribuyente_especial' },
    );
    const venta = await vender({
      clienteId: agente.clienteId,
      condicion: 'mixto',
      lineas: [{ productoId: e.maizId, cantidad: '100' }],
      pagos: [{ medioId: e.medios.efectivo, monto: '11020.00' }],
    });

    await trabajar();

    const rastro = await rastroDe(venta.id);
    const [{ retenido }] = (await comoPropietario<{ retenido: string }>(
      `select coalesce(sum(monto), 0)::text as retenido from libro_de_ventas.retenciones_recibidas
        where documento_id = $1`,
      [rastro.documento_id],
    )) as [{ retenido: string }];
    expect(retenido).toBe('180.00');
    expect(rastro.recibos).toEqual([{ monto: '11020.00', fecha: HOY, aplicado: '11020.00' }]);
    expect(await saldoDelCargo(rastro.cargo_id)).toBe('180.00');
  });

  it('rechazada, la venta queda rechazada y sin factura', async () => {
    const [{ nit }] = (await comoPropietario<{ nit: string }>('select nit from core.empresas where id = $1', [
      e.cuenta.empresaId,
    ])) as [{ nit: string }];
    const venta = await vender({ clienteId: e.clienteId });
    motor.certificador.elegirRespuesta(nit.replace('-', ''), 'rechaza');

    await trabajar();

    expect(await rastroDe(venta.id)).toMatchObject({ estado_fiscal: 'rechazado', cargo_id: null, recibos: [] });
    expect((await solicitudDeLaVenta(venta.id)).entregada_al_dueno_en).not.toBeNull();
  });
});

describe('cuando el mes ya se declaró', () => {
  const RUTA_FEL = '/api/facturacion-fel/solicitudes';

  beforeAll(async () => {
    await darPorEntregadas();
    await comoPropietario(
      `insert into libro_de_compras.periodos (empresa_id, periodo, estado, declarado_en, declarado_por)
       select $1, date_trunc('month', $2::date)::date, 'declarado', now(), id from core.usuarios limit 1
       on conflict (empresa_id, periodo) do update set estado = 'declarado', declarado_en = now(),
         declarado_por = excluded.declarado_por`,
      [e.cuenta.empresaId, HOY],
    );
    const encendido = await e.cuenta.propietario.post('/api/libro-de-compras/periodos/control/encender', {
      motivo: 'Ya se declaró',
    });
    expect(encendido.estado, JSON.stringify(encendido.cuerpo)).toBeLessThan(300);
  });

  it('no registra nada, y quien resuelve la registra en ese mes con su motivo', async () => {
    const venta = await vender({ clienteId: e.clienteId });
    await trabajar();

    const detenida = await solicitudDeLaVenta(venta.id);
    expect(detenida).toMatchObject({
      estado: 'certificada',
      entregada_al_dueno_en: null,
      codigo_de_error_de_entrega: 'periodo_declarado',
    });
    expect(await rastroDe(venta.id)).toMatchObject({ estado_fiscal: 'por_certificar', cargo_id: null });
    const fila = await e.cuenta.propietario.get(`${RUTA_FEL}/${detenida.id}`);
    expect(fila.cuerpo, JSON.stringify(fila.cuerpo)).toMatchObject({ puede: { registrarEnSuMes: true } });

    const sinMotivo = await e.cuenta.propietario.post(`${RUTA_FEL}/${detenida.id}/registrar-en-su-mes`, {});
    expect(sinMotivo.estado).toBe(400);
    const pedido = await e.cuenta.propietario.post(`${RUTA_FEL}/${detenida.id}/registrar-en-su-mes`, {
      motivo: 'El certificador respondió después de declarar',
    });
    expect(pedido.estado, JSON.stringify(pedido.cuerpo)).toBe(204);
    await trabajar();

    const rastro = await rastroDe(venta.id);
    expect(rastro).toMatchObject({ estado_fiscal: 'certificado', fecha_de_emision: HOY });
    expect((await auditoria(rastro.documento_id)).map((entrada) => entrada.motivo)).toContain(
      'mes_declarado: El certificador respondió después de declarar',
    );
    const repetido = await e.cuenta.propietario.post(`${RUTA_FEL}/${detenida.id}/registrar-en-su-mes`, {
      motivo: 'Otra vez lo mismo',
    });
    expect(repetido.estado).toBe(422);
  });
});
