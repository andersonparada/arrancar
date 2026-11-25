import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { CuentaInactiva, CuentaNoEsDeDetalle } from '../../../dominio/errores.js';
import {
  CuentaDeControlSinPermiso,
  EstadoDePartidaInvalido,
  FechaFutura,
  LineaSinAuxiliar,
  PartidaInvalida,
  PeriodoContableCerrado,
  PeriodoDefinitivo,
  TipoNoPermitidoEnElPeriodo13,
} from '../../../dominio/errores-de-partida.js';
import { SIN_PERMISOS, armarEscenarioDePartidas, operador } from '../../../pruebas/escenario-de-partidas.soporte.js';

let e: Awaited<ReturnType<typeof armarEscenarioDePartidas>>;
const pedido = (cambios = {}) => ({ solicitud: e.solicitud(cambios), permisos: SIN_PERMISOS });

beforeEach(async () => {
  e = await armarEscenarioDePartidas();
});

describe('escribir una partida manual', () => {
  it('la deja en borrador, sin número, con su período y el total en texto', async () => {
    const partida = await e.crear.ejecutar(operador, pedido());

    expect(partida).toMatchObject({
      estado: 'borrador',
      numero: null,
      tipo: 'diario',
      ejercicio: 2026,
      mes: 9,
      total: '100.00',
      esConciliatoria: false,
    });
    expect(partida.lineas.map(({ cuentaCodigo, debe, haber }) => [cuentaCodigo, debe, haber])).toEqual([
      ['1.1', '100.00', '0.00'],
      ['1.2', '0.00', '100.00'],
    ]);
    expect(e.auditoria.entradas).toEqual([]);
  });

  it('acepta un borrador que todavía no cuadra: se revisa al contabilizar', async () => {
    const partida = await e.crear.ejecutar(
      operador,
      pedido({ lineas: [{ cuentaId: e.banco.id, debe: '100.00', haber: '0' }] }),
    );

    expect(partida.estado).toBe('borrador');
  });

  it('rechaza la fecha futura, la glosa vacía y una línea con Debe y Haber a la vez', async () => {
    await expect(e.crear.ejecutar(operador, pedido({ fecha: '2026-09-30' }))).rejects.toBeInstanceOf(FechaFutura);
    await expect(e.crear.ejecutar(operador, pedido({ glosa: '  ' }))).rejects.toBeInstanceOf(PartidaInvalida);
    await expect(
      e.crear.ejecutar(operador, pedido({ lineas: [{ cuentaId: e.banco.id, debe: '5', haber: '5' }] })),
    ).rejects.toBeInstanceOf(PartidaInvalida);
  });

  it('la de apertura lleva la fecha de inicio de la contabilidad', async () => {
    await expect(e.crear.ejecutar(operador, pedido({ tipo: 'apertura' }))).rejects.toBeInstanceOf(PartidaInvalida);
    const apertura = await e.crear.ejecutar(operador, pedido({ tipo: 'apertura', fecha: '2026-01-01' }));
    expect(apertura.tipo).toBe('apertura');
  });

  it('el período 13 solo recibe ajuste, cierre y corrección, con fecha 31 de diciembre', async () => {
    e.reloj.fecha = '2027-02-01';
    await expect(e.crear.ejecutar(operador, pedido({ fecha: '2026-12-31', periodo13: true }))).rejects.toBeInstanceOf(
      TipoNoPermitidoEnElPeriodo13,
    );
    await expect(
      e.crear.ejecutar(operador, pedido({ tipo: 'ajuste', fecha: '2026-12-30', periodo13: true })),
    ).rejects.toBeInstanceOf(PartidaInvalida);
    const ajuste = await e.crear.ejecutar(operador, pedido({ tipo: 'ajuste', fecha: '2026-12-31', periodo13: true }));
    expect(ajuste).toMatchObject({ ejercicio: 2026, mes: 13 });
  });

  it('no escribe en un mes cerrado ni en uno definitivo', async () => {
    e.periodos.poner(2026, 9, 'cerrado');
    await expect(e.crear.ejecutar(operador, pedido())).rejects.toBeInstanceOf(PeriodoContableCerrado);
    e.periodos.poner(2026, 9, 'definitivo');
    await expect(e.crear.ejecutar(operador, pedido())).rejects.toBeInstanceOf(PeriodoDefinitivo);
  });
});

describe('las cuentas de las líneas', () => {
  it('solo recibe cuentas de detalle y activas', async () => {
    const [raiz] = await e.cuentas.listar();
    const inactiva = await e.crearDetalle({ codigo: '1.3', nombre: 'Vieja', activo: false });

    await expect(
      e.crear.ejecutar(operador, pedido({ lineas: [{ cuentaId: raiz!.id, debe: '5', haber: '0' }] })),
    ).rejects.toBeInstanceOf(CuentaNoEsDeDetalle);
    await expect(
      e.crear.ejecutar(operador, pedido({ lineas: [{ cuentaId: inactiva.id, debe: '5', haber: '0' }] })),
    ).rejects.toBeInstanceOf(CuentaInactiva);
    await expect(
      e.crear.ejecutar(operador, pedido({ lineas: [{ cuentaId: crypto.randomUUID(), debe: '5', haber: '0' }] })),
    ).rejects.toBeInstanceOf(PartidaInvalida);
  });

  it('pide el tercero que la cuenta exige y revisa que exista', async () => {
    const clientes = await e.crearDetalle({ codigo: '1.3', nombre: 'Clientes', pideTercero: true });
    const sinTercero = [{ cuentaId: clientes.id, debe: '5', haber: '0' }];
    const tercero = crypto.randomUUID();

    await expect(e.crear.ejecutar(operador, pedido({ lineas: sinTercero }))).rejects.toBeInstanceOf(LineaSinAuxiliar);
    await expect(
      e.crear.ejecutar(operador, pedido({ lineas: [{ ...sinTercero[0]!, terceroId: tercero }] })),
    ).rejects.toBeInstanceOf(PartidaInvalida);
    e.auxiliares.existen.terceros.push(tercero);
    const partida = await e.crear.ejecutar(operador, pedido({ lineas: [{ ...sinTercero[0]!, terceroId: tercero }] }));
    expect(partida.lineas[0]?.terceroId).toBe(tercero);
  });

  it('la cuenta de control pide el permiso y marca la partida como conciliatoria', async () => {
    const control = await e.crearDetalle({ codigo: '1.3', nombre: 'Proveedores', esDeControl: true });
    const lineas = [
      { cuentaId: control.id, debe: '5', haber: '0' },
      { cuentaId: e.caja.id, debe: '0', haber: '5' },
    ];

    await expect(e.crear.ejecutar(operador, pedido({ lineas }))).rejects.toBeInstanceOf(CuentaDeControlSinPermiso);
    const permisos = { ...SIN_PERMISOS, enCuentasDeControl: true };
    const partida = await e.crear.ejecutar(operador, { solicitud: e.solicitud({ lineas }), permisos });
    expect(partida.esConciliatoria).toBe(true);
  });
});

describe('cambiar y eliminar el borrador', () => {
  it('cambia los datos y las líneas mientras es borrador', async () => {
    const { id } = await e.crear.ejecutar(operador, pedido());

    const cambiada = await e.editar.ejecutar(operador, id, pedido({ glosa: 'Otra glosa', fecha: '2026-08-02' }));

    expect(cambiada).toMatchObject({ glosa: 'Otra glosa', mes: 8, numero: null });
  });

  it('no cambia lo que ya se contabilizó', async () => {
    const { id } = await e.crear.ejecutar(operador, pedido());
    await e.contabilizar.ejecutar(operador, id, SIN_PERMISOS);

    await expect(e.editar.ejecutar(operador, id, pedido())).rejects.toBeInstanceOf(EstadoDePartidaInvalido);
    await expect(e.eliminar.ejecutar(operador, id)).rejects.toBeInstanceOf(EstadoDePartidaInvalido);
  });

  it('elimina el borrador y deja la partida como estaba en la auditoría', async () => {
    const { id } = await e.crear.ejecutar(operador, pedido());

    await e.eliminar.ejecutar(operador, id);

    expect(e.auditoria.entradas).toMatchObject([
      { recurso: 'contabilidad.partidas', registroId: id, accion: 'eliminar' },
    ]);
    expect(e.auditoria.entradas[0]?.anterior).toMatchObject({ glosa: 'Pago de alquiler de septiembre' });
    await expect(e.obtener.ejecutar(operador, id)).rejects.toBeInstanceOf(RecursoNoEncontrado);
  });
});
