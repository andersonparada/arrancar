/** FEL-C12: el interés por mora cobrado con nota de débito queda ligado a su nota y no se cobra ni perdona dos veces. */
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { archivoDeInstalacion } from '../modulos/core/configuracion/infraestructura/archivo-de-instalacion.js';
import { VERSION_DEL_AVISO } from '../modulos/cuentas-por-cobrar/dominio/intereses/aviso.js';
import { sumarDias } from '../modulos/cuentas-por-cobrar/dominio/intereses/fechas.js';
import type { MotorDePrueba } from './facturacion-fel-motor.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { crearImagenPng } from './soporte/imagenes.js';
import { darPorEntregadas, trabajar } from './ventas-anular-certificada.soporte.js';
import type { EscenarioConCertificador } from './ventas-con-certificador.soporte.js';
import { notasDe, usarNotasDeVentaCertificada } from './ventas-notas-de-venta.soporte.js';

const INTERESES = '/api/cuentas-por-cobrar/intereses';
const REFERENCIA: Record<string, unknown> = {
  'cuentas-por-cobrar.intereses.promedio_de_referencia': 13.05,
  'cuentas-por-cobrar.intereses.fuente_de_referencia': 'Banco de Guatemala',
  'cuentas-por-cobrar.intereses.fecha_de_referencia': '2026-11-30',
};

const entorno = usarEntornoApi();
const notas = usarNotasDeVentaCertificada(entorno);
const { dueno, venderANit, contexto, nota, rastroDeNotas } = notas;
let e: EscenarioConCertificador;
let motor: MotorDePrueba;

beforeAll(async () => {
  e = await notas.preparar('notasdeinteres');
});

beforeEach(async () => {
  await darPorEntregadas();
  motor = notas.motorNuevo();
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

  const cargoDe = async (ventaId: string) => {
    const [fila] = await comoPropietario<{ cargo_id: string }>(
      'select cargo_id from cuentas_por_cobrar.ventas where id = $1',
      [ventaId],
    );
    return fila!.cargo_id;
  };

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

  let sinCajaCreado: ReturnType<typeof crearUsuarioConPermisos> | undefined;
  /** Perdona intereses y no tiene ninguna caja. */
  const carteraSinCaja = () =>
    (sinCajaCreado ??= crearUsuarioConPermisos(entorno, e.cuenta, {
      ...{ nombres: 'Carla', apellidos: 'Cartera' },
      permisos: ['cuentas-por-cobrar.intereses.ver', 'cuentas-por-cobrar.intereses.condonar'],
    }));

  it('quien perdona sin la caja de la venta, o a la vez que se pide la nota, no lo cobra dos veces', async () => {
    const venta = await venderANit();
    await atrasar(venta.id);
    const cargoId = await cargoDe(venta.id);
    const sinCaja = await carteraSinCaja();
    const { interesPendiente } = await contexto(venta.id);
    const perdon = { clienteId: e.clienteId, cargoId, importe: interesPendiente, motivo: 'Se perdona' };
    const cuerpo = await nota(venta.id, { interes: true, monto: interesPendiente, motivo: 'Mora de la venta' });

    const juntas = await Promise.all([
      dueno().post(notasDe(venta.id), cuerpo),
      sinCaja.post(`${INTERESES}/condonar`, perdon),
    ]);

    expect(juntas.filter((una) => una.estado < 300)).toHaveLength(1);
    if (juntas[0]!.estado >= 300) return;
    const despues = await sinCaja.post(`${INTERESES}/condonar`, perdon);
    expect(despues.cuerpo.error.codigo).toBe('interes_excede_lo_pendiente');
  });

  it('con la nota en trámite, quien no tiene la caja tampoco lo perdona', async () => {
    const venta = await venderANit();
    await atrasar(venta.id);
    const { interesPendiente } = await contexto(venta.id);
    const cuerpo = await nota(venta.id, { interes: true, monto: interesPendiente, motivo: 'Mora de la venta' });
    expect((await dueno().post(notasDe(venta.id), cuerpo)).estado).toBe(201);
    const sinCaja = await carteraSinCaja();

    const perdon = await sinCaja.post(`${INTERESES}/condonar`, {
      ...{ clienteId: e.clienteId, cargoId: await cargoDe(venta.id), importe: interesPendiente },
      motivo: 'Se perdona',
    });

    expect(perdon.cuerpo.error.codigo).toBe('interes_excede_lo_pendiente');
  });
});
