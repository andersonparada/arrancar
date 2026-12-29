/**
 * FEL-C12: nota de débito y rebaja de una venta que certificó el certificador. Nada se mueve hasta que la nota sale; el
 * interés por mora queda ligado a su nota; la venta de control no nota nada.
 */
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { archivoDeInstalacion } from '../modulos/core/configuracion/infraestructura/archivo-de-instalacion.js';
import { VERSION_DEL_AVISO } from '../modulos/cuentas-por-cobrar/dominio/intereses/aviso.js';
import { sumarDias } from '../modulos/cuentas-por-cobrar/dominio/intereses/fechas.js';
import { MotorDePrueba } from './facturacion-fel-motor.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { crearImagenPng } from './soporte/imagenes.js';
import { conFactura, REGISTRAR_CON_FACTURA, type EscenarioConFactura } from './ventas-con-factura.soporte.js';
import { darPorEntregadas, trabajar } from './ventas-anular-certificada.soporte.js';
import { existenciaDe } from './ventas-con-descarga.soporte.js';
import {
  prepararConCertificador,
  venderCertificada,
  type EscenarioConCertificador,
} from './ventas-con-certificador.soporte.js';
import { anular, deCien, vender as venderDeControl } from './ventas-vcj8.soporte.js';
import { VENTAS } from './ventas-y-cobros.soporte.js';

const INTERESES = '/api/cuentas-por-cobrar/intereses';
const REFERENCIA: Record<string, unknown> = {
  'cuentas-por-cobrar.intereses.promedio_de_referencia': 13.05,
  'cuentas-por-cobrar.intereses.fuente_de_referencia': 'Banco de Guatemala',
  'cuentas-por-cobrar.intereses.fecha_de_referencia': '2026-11-30',
};

const entorno = usarEntornoApi();
let e: EscenarioConCertificador;
let motor: MotorDePrueba;

beforeAll(async () => {
  e = await prepararConCertificador(entorno, 'notasdeventa');
});

beforeEach(async () => {
  await darPorEntregadas();
  motor = new MotorDePrueba();
});

const notasDe = (ventaId: string) => `${VENTAS}/${ventaId}/notas`;
const dueno = () => e.cuenta.propietario;

async function venderANit() {
  const respuesta = await venderCertificada(e, { clienteId: e.clienteId });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  await trabajar(motor);
  return respuesta.cuerpo as { id: string; total: string };
}

const contexto = async (ventaId: string) => (await dueno().get(notasDe(ventaId))).cuerpo;

async function nota(ventaId: string, cambios: Record<string, unknown> = {}) {
  const { conceptoSugeridoId } = await contexto(ventaId);
  const comun = { clase: 'debito', monto: '56.00', motivo: 'Flete que no se cobró', interes: false };
  return { ...comun, conceptoDeIngresoId: conceptoSugeridoId, ...cambios };
}

/** Lo que las notas dejaron en el libro, la cartera y las certificaciones. */
const rastroDeNotas = (ventaId: string) =>
  comoPropietario<Record<string, string | null>>(
    `select n.estado, c.origen, c.tipo_dte, l.tipo, l.total::text as total, l.iva::text as iva,
            d.clase as en_cartera, d.id as documento_id
       from cuentas_por_cobrar.notas_de_venta n
       left join cuentas_por_cobrar.certificaciones_fel c on c.id = n.certificacion_id
       left join libro_de_ventas.documentos l on l.id = c.documento_de_libro_id
       left join cuentas_por_cobrar.documentos d on d.id = n.documento_id
      where n.venta_id = $1 order by n.creado_en`,
    [ventaId],
  );

describe('nota de débito', () => {
  it('caso E: se revisa, se pide y solo al certificarse anota libro y cartera, sin tocar inventario', async () => {
    const venta = await venderANit();
    const existencia = await existenciaDe(e.articuloId);
    expect(await contexto(venta.id)).toMatchObject({ puedeCrear: true, tipoDeRebaja: 'NCRE', interesPendiente: null });
    const cuerpo = await nota(venta.id);

    const revision = await dueno().post(`${notasDe(venta.id)}/revisar`, cuerpo);
    expect(revision.cuerpo, JSON.stringify(revision.cuerpo)).toMatchObject({
      ...{ tipoDte: 'NDEB', total: '56.00', iva: '6.00' },
    });
    expect(await rastroDeNotas(venta.id)).toEqual([]);

    const pedida = await dueno().post(notasDe(venta.id), cuerpo);
    expect(pedida.estado, JSON.stringify(pedida.cuerpo)).toBe(201);
    expect(await rastroDeNotas(venta.id)).toMatchObject([{ estado: 'en_tramite', tipo: null }]);
    expect((await dueno().post(notasDe(venta.id), cuerpo)).cuerpo.error.codigo).toBe('nota_de_venta_no_admitida');
    const ficha = (await e.dueno.get(`${VENTAS}/${venta.id}`)).cuerpo.facturaElectronica;
    expect(ficha.acciones.anular).toBe(false);
    expect(ficha.puedeDevolver).toBeUndefined();
    const anulacion = await anular(e, venta, { solicita: e.dueno, cambios: { mercaderia: { volvio: true } } });
    expect(anulacion.cuerpo.error.codigo).toBe('nota_en_tramite');

    await trabajar(motor);

    expect(motor.fallos).toEqual([]);
    expect(await rastroDeNotas(venta.id)).toMatchObject([
      {
        ...{ estado: 'hecha', origen: 'nota_de_venta', tipo_dte: 'NDEB', tipo: 'nota_de_debito' },
        ...{ total: '56.00', iva: '6.00', en_cartera: 'cargo' },
      },
    ]);
    expect(await existenciaDe(e.articuloId)).toBe(existencia);
    const [hecha] = (await contexto(venta.id)).notas;
    expect(hecha).toMatchObject({ estado: 'hecha', monto: '56.00', tieneXml: true });
    expect((await dueno().get(`${notasDe(venta.id)}/${hecha.id}/xml`)).estado).toBe(200);
  });

  it('rechazada no cambia nada y se puede pedir otra vez', async () => {
    const venta = await venderANit();
    const cuerpo = await nota(venta.id);
    expect((await dueno().post(notasDe(venta.id), cuerpo)).estado).toBe(201);
    motor.certificador.emitir = async () => ({
      resultado: 'rechazado',
      ...{ codigo: 'SIM-RECHAZO', mensaje: 'La SAT no la admite.', respuesta: Buffer.from('{}') },
    });

    await trabajar(motor);

    expect((await contexto(venta.id)).notas).toMatchObject([{ estado: 'rechazada', rechazo: 'La SAT no la admite.' }]);
    expect(await rastroDeNotas(venta.id)).toMatchObject([{ tipo: null, en_cartera: null }]);
    motor = new MotorDePrueba();
    expect((await dueno().post(notasDe(venta.id), cuerpo)).estado).toBe(201);
    await trabajar(motor);
    expect((await contexto(venta.id)).notas[0]).toMatchObject({ estado: 'hecha' });
  });
});

describe('rebaja sin devolver', () => {
  it('pide la nota de crédito, abona y deja a favor lo ya cobrado; no pasa de la factura', async () => {
    const venta = await venderANit();
    const excedida = await dueno().post(notasDe(venta.id), await nota(venta.id, { clase: 'rebaja', monto: '2000' }));
    expect(excedida.estado).toBeGreaterThanOrEqual(400);
    expect(await rastroDeNotas(venta.id)).toEqual([]);

    const pedida = await dueno().post(notasDe(venta.id), await nota(venta.id, { clase: 'rebaja', monto: '112.00' }));
    expect(pedida.estado, JSON.stringify(pedida.cuerpo)).toBe(201);
    await trabajar(motor);

    expect(await rastroDeNotas(venta.id)).toMatchObject([
      { tipo_dte: 'NCRE', tipo: 'nota_de_credito', total: '112.00', iva: '12.00', en_cartera: 'abono' },
    ]);
  });

  it('pide permiso, motivo y ficha de cliente', async () => {
    const venta = await venderANit();
    const cuerpo = await nota(venta.id);
    const soloVer = await crearUsuarioConPermisos(entorno, e.cuenta, {
      ...{ nombres: 'Luis', apellidos: 'Lector' },
      permisos: ['cuentas-por-cobrar.ventas.ver', 'cuentas-por-cobrar.cajas.ver-todas'],
    });
    expect((await soloVer.post(notasDe(venta.id), cuerpo)).estado).toBe(403);
    expect((await dueno().post(notasDe(venta.id), { ...cuerpo, motivo: 'x' })).estado).toBe(400);
    const interesEnRebaja = { ...cuerpo, clase: 'rebaja', interes: true };
    expect((await dueno().post(notasDe(venta.id), interesEnRebaja)).cuerpo.error.codigo).toBe(
      'interes_no_va_en_la_nota',
    );

    const sinFicha = (await venderCertificada(e)).cuerpo;
    await trabajar(motor);
    expect((await contexto(sinFicha.id)).puedeCrear).toBe(false);
    expect((await dueno().post(notasDe(sinFicha.id), cuerpo)).cuerpo.error.codigo).toBe('nota_de_venta_no_admitida');
  });
});

describe('interés por mora', () => {
  /** El cargo de la venta, como si hubiera vencido hace cuarenta días. */
  async function atrasar(ventaId: string) {
    const tabla = 'cuentas_por_cobrar.documentos';
    await comoPropietario(`alter table ${tabla} disable trigger user`, []);
    await comoPropietario(
      `update ${tabla} set fecha_emision = fecha_emision - 40, vencimiento = vencimiento - 40
        where id = (select cargo_id from cuentas_por_cobrar.ventas where id = $1)`,
      [ventaId],
    );
    await comoPropietario(`alter table ${tabla} enable trigger user`, []);
    // Que todavía se deba: el recibo del contado no cuenta.
    await comoPropietario(
      `update cuentas_por_cobrar.aplicaciones_de_cobros set vigente = false
        where cargo_id = (select cargo_id from cuentas_por_cobrar.ventas where id = $1)`,
      [ventaId],
    );
  }

  async function encenderConPacto() {
    vi.spyOn(archivoDeInstalacion, 'valor').mockImplementation((clave) => REFERENCIA[clave]);
    const encendido = await dueno().post(`${INTERESES}/encender`, {
      ...{ motivo: 'Lo pide el dueño', versionDelAviso: VERSION_DEL_AVISO },
    });
    expect(encendido.estado, JSON.stringify(encendido.cuerpo)).toBeLessThan(300);
    const imagen = await crearImagenPng(80, 60);
    const subido = await dueno().subirImagen('POST', `${INTERESES}/pactos/archivos`, imagen);
    const pactado = await dueno().post(`${INTERESES}/pactos`, {
      ...{ clienteId: e.clienteId, archivoId: subido.cuerpo.archivoId, tasaAnual: 18, desde: sumarDias(HOY, -120) },
      ...{ usoDelCliente: 'reventa', justificacionDelUso: 'Revende', entregoCopia: true },
      motivoDeLaTasa: 'Costo del dinero',
    });
    expect(pactado.estado, JSON.stringify(pactado.cuerpo)).toBeLessThan(300);
  }

  it('la nota de débito del interés queda ligada al certificarse', async () => {
    const venta = await venderANit();
    await encenderConPacto();
    await atrasar(venta.id);
    const { interesPendiente } = await contexto(venta.id);
    expect(Number(interesPendiente)).toBeGreaterThan(0);
    const demas = await nota(venta.id, { interes: true, monto: (Number(interesPendiente) + 1).toFixed(2) });
    expect((await dueno().post(notasDe(venta.id), demas)).cuerpo.error.codigo).toBe('interes_no_va_en_la_nota');

    const cuerpo = await nota(venta.id, { interes: true, monto: interesPendiente, motivo: 'Mora de la venta' });
    expect((await dueno().post(notasDe(venta.id), cuerpo)).estado).toBe(201);
    const [cargo] = await comoPropietario<{ cargo_id: string }>(
      'select cargo_id from cuentas_por_cobrar.ventas where id = $1',
      [venta.id],
    );
    const condonada = await dueno().post(`${INTERESES}/condonar`, {
      ...{ clienteId: e.clienteId, cargoId: cargo!.cargo_id, importe: interesPendiente, motivo: 'Se perdona' },
    });
    expect(condonada.cuerpo.error.codigo).toBe('interes_excede_lo_pendiente');

    await trabajar(motor);

    expect(motor.fallos).toEqual([]);
    const [deLaNota] = await rastroDeNotas(venta.id);
    const liquidado = await comoPropietario<Record<string, string>>(
      `select tipo, importe::text as importe, documento_de_interes_id from cuentas_por_cobrar.intereses_liquidados
        where cargo_id = $1`,
      [cargo!.cargo_id],
    );
    expect(liquidado).toEqual([
      { tipo: 'documentado', importe: interesPendiente, documento_de_interes_id: deLaNota!.documento_id },
    ]);
    expect((await contexto(venta.id)).interesPendiente).toBeNull();
  });
});

describe('sin factura del certificador no cambia nada', () => {
  it('la venta de control no tiene notas ni factura electrónica', async () => {
    const { id } = await venderDeControl(e, deCien(e, '100.00', { motivoDeControl: 'contingencia' }));

    expect((await dueno().get(notasDe(id))).estado).toBe(404);
    expect((await dueno().get(`${VENTAS}/${id}`)).cuerpo.facturaElectronica).toBeFalsy();
  });

  it('la venta facturada por el portal tampoco, aunque haya certificador', async () => {
    const datos = { ...e, productoId: e.maizId } as unknown as EscenarioConFactura;
    const venta = await e.dueno.post(REGISTRAR_CON_FACTURA, conFactura(datos, { serie: 'POR' }));
    expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
    const { id } = venta.cuerpo;

    expect((await dueno().get(notasDe(id))).estado).toBe(404);
    expect((await dueno().post(`${notasDe(id)}/revisar`, await nota((await venderANit()).id))).estado).toBe(404);
  });
});
