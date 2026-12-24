import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { AccesoDenegado, RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  AnulacionSoloDesdeElOrigen,
  VentaInvalida,
  VentaRegularizada,
  VentaYaAnulada,
} from '../../../dominio/errores-de-ventas.js';
import { RequiereCuentasPorCobrar, VentaConAbonos } from '../../../dominio/errores-de-credito.js';
import { AutoanulacionNoPermitida, AutorizadorSinPermiso } from '../../../dominio/errores-de-autorizaciones.js';
import { AutorizacionInvalida, AutorizacionRequerida } from '../../../dominio/errores-de-turnos.js';
import { EscenarioDeVentasEnMemoria, P } from '../../../pruebas/escenario-de-ventas.js';
import type { VentaDto } from '../../dto/venta.dto.js';
import { huellaDeAnulacionDirecta } from '../../apoyo/ventas/huella-de-anulacion-directa.js';
import { hashDeAutorizacionDeVenta } from '../../apoyo/ventas/hashes-de-venta.js';

let e: EscenarioDeVentasEnMemoria;
let venta: VentaDto;
const OTRO = randomUUID();

const MOTIVO = 'Se cobró dos veces';

/** La huella que se le exige: la de la fórmula común en la caja con turno y, sin caja, la que calcula el servidor. */
function huellaDe(ventaId: string, totalEnCentavos: number): string {
  if (e.ventas.paraAnular.claseDeCaja !== 'directa') {
    const operacion = { accion: 'anular_venta' as const, cajaId: e.cajaId, referencia: ventaId };
    return hashDeAutorizacionDeVenta({ ...operacion, montoEnCentavos: totalEnCentavos });
  }
  const { fechaDeEntrega } = e.ventas.paraAnular;
  return huellaDeAnulacionDirecta({
    ...{ accion: 'anular_venta', motivo: MOTIVO, mercaderia: null },
    venta: { id: ventaId, cajaId: e.cajaId, total: (totalEnCentavos / 100).toFixed(2) },
    devolucion: { recibio: null, partes: [] },
    delPasado: typeof fechaDeEntrega === 'string' && fechaDeEntrega < '2026-11-20',
  });
}

/** La autorización de otra persona para anular esa venta, ligada a la venta y a su total. */
async function autorizar(ventaId = venta.id, totalEnCentavos = 5000): Promise<string> {
  const emitida = await e.autorizaciones.emitir({
    empresaId: e.operador.empresaId,
    cajaId: e.cajaId,
    accion: 'anular_venta',
    hashDeOperacion: huellaDe(ventaId, totalEnCentavos),
    monto: (totalEnCentavos / 100).toFixed(2),
    solicitadaPor: e.operador.usuarioId,
    autorizadaPor: OTRO,
    autoaprobada: false,
  });
  return emitida.id;
}

const anular = async (cambios: { motivo?: string; autorizacionId?: string } = {}) =>
  e.anular.ejecutar(e.operador, {
    ventaId: venta.id,
    motivo: cambios.motivo ?? MOTIVO,
    autorizacionId: cambios.autorizacionId ?? (await autorizar()),
  });

beforeEach(async () => {
  e = await new EscenarioDeVentasEnMemoria().preparar();
  venta = await e.registrar.ejecutar(e.operador, e.solicitud());
  e.publicador.publicados.length = 0;
});

describe('AnularVenta: lo que hace', () => {
  it('avisa a los demás módulos antes de anular, con el id de la venta', async () => {
    await anular();

    expect(e.avisados).toEqual([venta.id]);
  });

  it('anula con la autorización de otra persona, deja la venta tal como estaba en la auditoría y avisa', async () => {
    const respuesta = await anular({ motivo: ' Error de registro ' });

    expect(respuesta).toMatchObject({
      estado: 'anulada',
      motivoDeAnulacion: 'Error de registro',
      fechaDeAnulacion: '2026-11-20',
    });
    expect(respuesta.pagos.every((pago) => !pago.vigente)).toBe(true);
    const [rastro] = e.auditoria.entradas;
    expect(rastro).toMatchObject({
      recurso: `${P}.ventas`,
      registroId: venta.id,
      accion: 'anular',
      motivo: 'Error de registro',
    });
    expect((rastro!.anterior as VentaDto).estado).toBe('vigente');
    expect(e.publicador.nombres()).toEqual(['cuentas-por-cobrar.venta_anulada']);
    expect(e.ventas.anuladas.get(venta.id)).toMatchObject({ anuladoPor: e.operador.usuarioId });
  });

  it('sin autorización, o con una que no es de esta venta, no se anula', async () => {
    const deOtra = await autorizar(randomUUID());

    await expect(anular({ autorizacionId: '' })).rejects.toThrow(AutorizacionRequerida);
    await expect(anular({ autorizacionId: deOtra })).rejects.toThrow(AutorizacionInvalida);
    await expect(anular({ autorizacionId: randomUUID() })).rejects.toThrow(AutorizacionInvalida);
    expect(e.ventas.anuladas.size).toBe(0);
  });

  it('la autorización se gasta una sola vez', async () => {
    const autorizacionId = await autorizar();
    await anular({ autorizacionId });

    await expect(anular({ autorizacionId })).rejects.toThrow(VentaYaAnulada);
  });

  it('el motivo es obligatorio y una venta que no existe no se anula', async () => {
    await expect(anular({ motivo: '   ' })).rejects.toThrow(VentaInvalida);
    await expect(
      e.anular.ejecutar(e.operador, { ventaId: randomUUID(), motivo: 'x', autorizacionId: randomUUID() }),
    ).rejects.toThrow(RecursoNoEncontrado);
  });
});

describe('AnularVenta: lo que no se anula aquí', () => {
  it('una venta formal va por su documento', async () => {
    e.ventas.paraAnular = { clase: 'formal' };

    await expect(anular()).rejects.toThrow(AnulacionSoloDesdeElOrigen);
  });

  it('una venta con cargo no se anula con la cartera apagada, para no dejar viva la deuda', async () => {
    e.ventas.paraAnular = { cargoId: randomUUID(), condicion: 'credito' };
    e.paraVender.funcionesDeLaEmpresa = { ...e.paraVender.funcionesDeLaEmpresa!, cartera: false };

    await expect(anular()).rejects.toThrow(RequiereCuentasPorCobrar);
  });

  it('una venta con abonos posteriores exige anular antes esos recibos', async () => {
    e.ventas.paraAnular = { cargoId: randomUUID(), condicion: 'credito' };
    e.carteraDeVentas.ajenos = ['recibo RP-000001'];

    await expect(anular()).rejects.toThrow(VentaConAbonos);
    expect(e.carteraDeVentas.anulados).toEqual([]);
  });

  it('una venta regularizada se anula después de anular su regularización', async () => {
    e.ventas.regularizadas.add(venta.id);

    await expect(anular()).rejects.toThrow(VentaRegularizada);
  });
});

describe('AnularVenta: turno cerrado o día anterior', () => {
  it('una venta al crédito de un turno cerrado exige el permiso propio en los dos y no pide turno', async () => {
    e.ventas.paraAnular = { estadoDelTurno: 'cerrado' };
    await expect(anular()).rejects.toThrow(AccesoDenegado);

    e.darPermisos(`${P}.ventas.anular-turno-cerrado`);
    e.permisos.darPermisos(OTRO, [`${P}.ventas.anular`, `${P}.ventas.anular-turno-cerrado`]);
    expect((await anular()).estado).toBe('anulada');
  });

  it('un pedido sin entregar y sin pagos no pide el permiso especial, aunque su turno se cerrara', async () => {
    e.ventas.paraAnular = { estadoDelTurno: 'cerrado', esPedido: true, fechaDeEntrega: null };

    expect((await anular()).estado).toBe('anulada');
  });

  it('una venta directa de un día anterior se trata igual', async () => {
    e.ventas.paraAnular = { claseDeCaja: 'directa', estadoDelTurno: null, fechaDeEntrega: '2026-11-19' };

    await expect(anular()).rejects.toThrow(AccesoDenegado);
  });

  it('una venta directa de un día anterior se anula con el permiso: no hay turno que revertir', async () => {
    e.ventas.paraAnular = { claseDeCaja: 'directa', estadoDelTurno: null, fechaDeEntrega: '2026-11-19' };
    e.darPermisos(`${P}.ventas.anular-turno-cerrado`);
    e.permisos.darPermisos(OTRO, [`${P}.ventas.anular-turno-cerrado`]);

    expect((await anular()).estado).toBe('anulada');
  });

  it('quien autoriza también necesita el permiso del momento', async () => {
    e.ventas.paraAnular = { claseDeCaja: 'directa', estadoDelTurno: null, fechaDeEntrega: '2026-11-19' };
    e.darPermisos(`${P}.ventas.anular-turno-cerrado`);
    e.permisos.darPermisos(OTRO, [`${P}.ventas.anular`]);

    await expect(anular()).rejects.toThrow(AutorizadorSinPermiso);
    expect(e.ventas.anuladas.size).toBe(0);

    e.permisos.darPermisos(OTRO, [`${P}.ventas.anular`, `${P}.ventas.anular-turno-cerrado`]);
    expect((await anular()).estado).toBe('anulada');
  });

  it('una venta directa de hoy se anula como una del turno abierto', async () => {
    e.ventas.paraAnular = { claseDeCaja: 'directa', estadoDelTurno: null };

    expect((await anular()).estado).toBe('anulada');
  });
});

describe('AnularVenta: la autoaprobación se vuelve a comprobar con la venta real', () => {
  const ANULAR = `${P}.ventas.anular`;
  const DEL_PASADO = `${P}.ventas.anular-turno-cerrado`;

  /** Una autorización que el propio operador se dio a sí mismo, como cuando es el único que puede autorizar. */
  async function autoaprobada(): Promise<string> {
    const emitida = await e.autorizaciones.emitir({
      empresaId: e.operador.empresaId,
      cajaId: e.cajaId,
      accion: 'anular_venta',
      hashDeOperacion: huellaDe(venta.id, 5000),
      monto: '50.00',
      solicitadaPor: e.operador.usuarioId,
      autorizadaPor: e.operador.usuarioId,
      autoaprobada: true,
    });
    return emitida.id;
  }

  beforeEach(() => {
    e.autorizantes.activos = [e.operador.usuarioId, OTRO];
    e.accesos.dar(e.cajaId, { usuarioId: OTRO, usuario: 'otro' });
  });

  it('una venta de hoy no se autoaprueba si otra persona podía autorizarla, aunque la solicitud dijera que era del pasado', async () => {
    e.darPermisos(DEL_PASADO);
    e.permisos.darPermisos(OTRO, [ANULAR]);

    await expect(anular({ autorizacionId: await autoaprobada() })).rejects.toThrow(AutoanulacionNoPermitida);
    expect(e.ventas.anuladas.size).toBe(0);
  });

  it('una venta del pasado no se autoaprueba si otra persona tiene el permiso del pasado', async () => {
    e.ventas.paraAnular = { claseDeCaja: 'directa', estadoDelTurno: null, fechaDeEntrega: '2026-11-19' };
    e.darPermisos(DEL_PASADO);
    e.permisos.darPermisos(OTRO, [DEL_PASADO]);

    await expect(anular({ autorizacionId: await autoaprobada() })).rejects.toThrow(AutoanulacionNoPermitida);
  });

  it('en un negocio de una sola persona, la autoaprobación sigue valiendo', async () => {
    e.autorizantes.activos = [e.operador.usuarioId];

    expect((await anular({ autorizacionId: await autoaprobada() })).estado).toBe('anulada');
  });
});
