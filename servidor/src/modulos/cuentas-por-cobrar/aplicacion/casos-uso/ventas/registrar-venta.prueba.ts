import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { AccesoDenegado, RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { CajaInactiva } from '../../../dominio/errores-de-cajas.js';
import {
  CajaDirectaConCajaEncendida,
  DescuentoSinPermiso,
  FechaDeVentaInvalida,
  FormaInactiva,
  FormaNoPermitida,
  FuncionApagada,
  FuncionesSinConfigurar,
  MotivoDeControlObligatorio,
  NumeracionNoDisponible,
  TurnoNoAbierto,
  VentaInvalida,
} from '../../../dominio/errores-de-ventas.js';
import { AutorizacionRequerida } from '../../../dominio/errores-de-turnos.js';
import { Caja } from '../../../dominio/caja.js';
import { FormaDeVenta } from '../../../dominio/forma-de-venta.js';
import { EscenarioDeVentasEnMemoria, P } from '../../../pruebas/escenario-de-ventas.js';
import { ClaveDeIdempotenciaReutilizada, NumeracionCambiada } from '../../errores-de-ventas.js';
import { hashDeAutorizacionDeVenta, hashDelContenido } from '../../apoyo/ventas/hashes-de-venta.js';

let e: EscenarioDeVentasEnMemoria;
const OTRO = randomUUID();

const registrar = (cambios = {}) => e.registrar.ejecutar(e.operador, e.solicitud(cambios));

/** Una autorización concedida por otra persona, ligada a esta operación. */
async function autorizacion(
  accion: 'descuento' | 'retrofechar_a_anio_cerrado',
  solicitud: { claveDeIdempotencia: string },
  monto: string | null,
) {
  const emitida = await e.autorizaciones.emitir({
    empresaId: e.operador.empresaId,
    cajaId: e.cajaId,
    accion,
    hashDeOperacion: hashDeAutorizacionDeVenta({
      accion,
      cajaId: e.cajaId,
      referencia: solicitud.claveDeIdempotencia,
      montoEnCentavos: monto === null ? null : Number(monto.replace('.', '')),
    }),
    monto,
    solicitadaPor: e.operador.usuarioId,
    autorizadaPor: OTRO,
    autoaprobada: false,
  });
  return emitida.id;
}

beforeEach(async () => {
  e = await new EscenarioDeVentasEnMemoria().preparar();
});

describe('RegistrarVenta: lo que guarda', () => {
  it('guarda la venta con el precio del servidor, el número impreso y las fechas del servidor, y avisa', async () => {
    const venta = await registrar();

    expect(venta).toMatchObject({ numero: 1, numeroImpreso: 'CV-000001', total: '50.00', fecha: '2026-11-20' });
    expect(e.ventas.guardadas[0]).toMatchObject({
      vendidaEn: new Date('2026-11-20T15:30:00Z'),
      turnoId: e.paraVender.turno,
    });
    expect(e.publicador.nombres()).toEqual(['cuentas-por-cobrar.venta_registrada']);
    expect(e.auditoria.entradas).toEqual([]);
  });

  it('cada venta recibe el número siguiente', async () => {
    await registrar();

    expect((await registrar()).numeroImpreso).toBe('CV-000002');
  });

  it('el cliente elegido se copia a la venta; si no existe, se rechaza', async () => {
    const clienteId = randomUUID();
    e.paraVender.clientes.set(clienteId, { nombre: 'Ana Pérez' });

    expect((await registrar({ clienteId })).nombreDelCliente).toBe('Ana Pérez');
    await expect(registrar({ clienteId: randomUUID() })).rejects.toThrow(VentaInvalida);
  });
});

describe('RegistrarVenta: idempotencia', () => {
  it('un reintento con la misma clave y el mismo contenido responde la venta ya creada', async () => {
    const solicitud = e.solicitud();
    const primera = await e.registrar.ejecutar(e.operador, solicitud);

    const reintento = await e.registrar.ejecutar(e.operador, solicitud);

    expect(reintento.id).toBe(primera.id);
    expect(e.ventas.guardadas).toHaveLength(1);
    expect(e.publicador.publicados).toHaveLength(1);
  });

  it('la misma clave con otro contenido es un conflicto', async () => {
    const solicitud = e.solicitud();
    await e.registrar.ejecutar(e.operador, solicitud);

    const otra = e.registrar.ejecutar(e.operador, {
      ...solicitud,
      lineas: [{ productoId: e.servicioId, cantidad: '2', descuento: null }],
    });

    await expect(otra).rejects.toThrow(ClaveDeIdempotenciaReutilizada);
  });

  it('si otra transacción guarda la misma clave a la vez, responde con la que ganó', async () => {
    const solicitud = e.solicitud();
    const ganadora = await e.registrar.ejecutar(e.operador, e.solicitud());
    const guardada = e.ventas.guardadas[0]!;
    e.ventas.guardadas.length = 0;
    e.ventas.ganadora = {
      ...guardada,
      id: ganadora.id,
      claveDeIdempotencia: solicitud.claveDeIdempotencia,
      hashDelContenido: hashDelContenido(solicitud),
    };

    const respuesta = await e.registrar.ejecutar(e.operador, solicitud);

    expect(respuesta.id).toBe(ganadora.id);
  });
});

describe('RegistrarVenta: quién y dónde', () => {
  it('sin el permiso de vender con una forma de control no se vende', async () => {
    e.permisos.darPermisos(e.operador.usuarioId, [`${P}.ventas.crear`]);

    await expect(registrar()).rejects.toThrow(AccesoDenegado);
  });

  it('una caja que no existe, o que está inactiva, no vende', async () => {
    const inactiva = Caja.crear(e.empresa, { nombre: 'Vieja', localidadId: null, bodegaId: null, activa: false });
    await e.cajas.agregar(inactiva);

    await expect(registrar({ cajaId: randomUUID() })).rejects.toThrow(RecursoNoEncontrado);
    await expect(registrar({ cajaId: inactiva.id.valor })).rejects.toThrow(CajaInactiva);
  });

  it('la caja con turno bloquea la fila para compartir; la directa no', async () => {
    await registrar();

    expect(e.cajas.bloqueos).toEqual(['compartir']);
  });

  it('con turno exige la caja encendida y el turno abierto', async () => {
    e.paraVender.turno = null;
    await expect(registrar()).rejects.toThrow(TurnoNoAbierto);

    e.paraVender.funcionesDeLaEmpresa = { caja: false, credito: true, cartera: true, controlDeExistencias: false };
    await expect(registrar()).rejects.toThrow(FuncionApagada);

    e.paraVender.funcionesDeLaEmpresa = null;
    await expect(registrar()).rejects.toThrow(FuncionesSinConfigurar);
  });

  it('la caja directa pide su permiso y solo se usa con la caja apagada', async () => {
    const directa = Caja.reconstruir({
      ...Caja.crear(e.empresa, {
        nombre: 'Venta directa',
        localidadId: null,
        bodegaId: null,
        activa: true,
      }).instantanea(),
      clase: 'directa',
    });
    await e.cajas.agregar(directa);
    const cajaId = directa.id.valor;

    await expect(registrar({ cajaId })).rejects.toThrow(AccesoDenegado);
    e.darPermisos(`${P}.ventas.vender-sin-turno`);
    await expect(registrar({ cajaId })).rejects.toThrow(CajaDirectaConCajaEncendida);
    e.paraVender.funcionesDeLaEmpresa = { caja: false, credito: true, cartera: true, controlDeExistencias: false };
    e.paraVender.topeDirecto = 100_000;
    const venta = await registrar({ cajaId });

    expect(venta.turnoId).toBeNull();
    expect(e.cajas.bloqueos).toEqual([]);
  });

  it('una forma inexistente, inactiva o de otra caja no se ofrece', async () => {
    const inactiva = FormaDeVenta.crear(e.empresa, {
      nombre: 'Vieja',
      activa: false,
      tituloDelComprobante: 'Ticket',
      plantilla: 'ticket_58',
      admiteCredito: false,
      aplicaATodasLasCajas: true,
      aplicaATodosLosUsuarios: true,
      cajas: [],
      usuarios: [],
    });
    const deOtraCaja = FormaDeVenta.crear(e.empresa, {
      nombre: 'De otra',
      activa: true,
      tituloDelComprobante: 'Ticket',
      plantilla: 'ticket_58',
      admiteCredito: false,
      aplicaATodasLasCajas: false,
      aplicaATodosLosUsuarios: true,
      cajas: [{ cajaId: randomUUID(), predeterminada: false }],
      usuarios: [],
    });
    await e.formas.agregar(inactiva);
    await e.formas.agregar(deOtraCaja);

    await expect(registrar({ formaId: randomUUID() })).rejects.toThrow(RecursoNoEncontrado);
    await expect(registrar({ formaId: inactiva.id.valor })).rejects.toThrow(FormaInactiva);
    await expect(registrar({ formaId: deOtraCaja.id.valor })).rejects.toThrow(FormaNoPermitida);
  });
});

describe('RegistrarVenta: la numeración', () => {
  it('sin numeración activa no se vende', async () => {
    e.numeraciones.llamadas = 0;
    e.numeraciones.respuestas = [null];

    await expect(registrar()).rejects.toThrow(NumeracionNoDisponible);
  });

  it('si la elección cambia dos veces, falla con numeracion_cambiada y no guarda nada', async () => {
    const a = { id: randomUUID(), prefijo: 'AA' };
    const b = { id: randomUUID(), prefijo: 'BB' };
    e.numeraciones.respuestas = [a, b, a, b];

    await expect(registrar()).rejects.toThrow(NumeracionCambiada);
    expect(e.ventas.guardadas).toHaveLength(0);
  });

  it('si cambia una vez y luego se estabiliza, vende con la nueva', async () => {
    const vieja = { id: randomUUID(), prefijo: 'AA' };
    const nueva = { id: randomUUID(), prefijo: 'BB' };
    e.numeraciones.respuestas = [vieja, nueva, nueva, nueva];

    expect((await registrar()).numeroImpreso).toBe('BB-000001');
  });
});

describe('RegistrarVenta: motivo, fecha y descuento', () => {
  it('en una empresa inscrita falta el motivo', async () => {
    e.paraVender.inscrita = true;

    await expect(registrar()).rejects.toThrow(MotivoDeControlObligatorio);
    expect((await registrar({ motivoDeControl: 'contingencia' })).motivoDeControl).toBe('contingencia');
    expect(e.ventas.guardadas[0]!.inscritaAlVender).toBe(true);
  });

  it('otra fecha exige el permiso, el motivo y, si es de un año anterior con reinicio anual, una segunda persona', async () => {
    const pedida = { fecha: '2025-12-31', motivoDeRetrofecha: 'Libro atrasado' };
    await expect(registrar(pedida)).rejects.toThrow(AccesoDenegado);

    e.darPermisos(`${P}.ventas.retrofechar`);
    await expect(registrar({ fecha: '2025-12-31' })).rejects.toThrow(FechaDeVentaInvalida);
    expect((await registrar(pedida)).fecha).toBe('2025-12-31');
    expect(e.auditoria.acciones()).toEqual([`${P}.ventas:ajustar`]);

    e.reinicio.reinicia = true;
    await expect(registrar(pedida)).rejects.toThrow(AutorizacionRequerida);
    const solicitud = e.solicitud(pedida);
    const autorizacionDeRetrofechaId = await autorizacion('retrofechar_a_anio_cerrado', solicitud, null);
    const venta = await e.registrar.ejecutar(e.operador, { ...solicitud, autorizacionDeRetrofechaId });
    expect(venta.fecha).toBe('2025-12-31');
  });

  it('un descuento sobre el tope sin permiso exige la autorización de un encargado, que lo firma', async () => {
    const descuento = { tipo: 'porcentaje' as const, valor: '20' };
    const lineas = [{ productoId: e.servicioId, cantidad: '1', descuento }];
    const pagos = [{ medioId: e.efectivoId, monto: '40.00', recibido: null, referencia: null, bancoDelCheque: null }];
    await expect(registrar({ lineas, pagos })).rejects.toThrow(DescuentoSinPermiso);

    const solicitud = e.solicitud({ lineas, pagos });
    const autorizacionDeDescuentoId = await autorizacion('descuento', solicitud, '10.00');
    const venta = await e.registrar.ejecutar(e.operador, { ...solicitud, autorizacionDeDescuentoId });

    expect(venta.total).toBe('40.00');
    expect(e.ventas.guardadas[0]!.lineas[0]!.descuentoDadoPor).toBe(OTRO);
    expect(e.auditoria.acciones()).toEqual([`${P}.ventas:ajustar`]);
  });

  it('con el permiso de descontar no hace falta autorización, y el descuento queda a nombre de quien vende', async () => {
    e.darPermisos(`${P}.ventas.descontar`);
    const lineas = [
      { productoId: e.servicioId, cantidad: '1', descuento: { tipo: 'porcentaje' as const, valor: '20' } },
    ];

    await registrar({
      lineas,
      pagos: [{ medioId: e.efectivoId, monto: '40.00', recibido: null, referencia: null, bancoDelCheque: null }],
    });

    expect(e.ventas.guardadas[0]!.lineas[0]!.descuentoDadoPor).toBe(e.operador.usuarioId);
  });
});
