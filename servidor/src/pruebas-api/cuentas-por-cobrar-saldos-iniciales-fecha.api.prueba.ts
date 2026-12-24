/**
 * CXC-6: el cambio de la fecha de inicio avisa a Ventas y cobros, y el cierre de la carga avisa los turnos abiertos
 * anteriores a ella. Sin Bancos, que con una cuenta creada rechaza antes cualquier cambio.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { fijar, reiniciar } from './soporte/cuentas-por-cobrar-funciones.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CARTERA } from './soporte/escenario-de-cobros.js';
import {
  cargaDe,
  cargarSaldo,
  fijarElInicio,
  RUTA_DE_SALDOS_DE_CLIENTES,
  solicitudDeSaldo,
} from './soporte/escenario-de-saldos-de-clientes.js';
import { registrarCliente } from './soporte/escenario-de-ventas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const MODULOS = ['terceros', 'cuentas-por-cobrar'];

const preparar = async (nombre: string, usuario: string) => {
  const cuenta = await darDeAltaCuenta(entorno, { nombre, usuario, modulos: MODULOS });
  const { clienteId } = await registrarCliente(cuenta, 'Comercial Ochoa');
  await fijarElInicio(cuenta);
  // Sin Bancos ni caja se cobra directo; el tope de fábrica (cero) pediría una segunda persona.
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId });
  const tope = await entorno.soporte.put('/api/configuracion/cuentas-por-cobrar.cobros.tope_directo', {
    nivel: 'empresa',
    valor: 1000,
    motivo: 'Prueba',
  });
  expect(tope.estado, JSON.stringify(tope.cuerpo)).toBeLessThan(300);
  return { cuenta, clienteId };
};
const mover = (cuenta: CuentaDePrueba, fechaDeInicio: string) =>
  cuenta.propietario.put(cargaDe(cuenta), { fechaDeInicio });
const directo = (cuenta: CuentaDePrueba, cuerpo: Record<string, unknown>) =>
  cuenta.propietario.post(`${RUTA_DE_CARTERA}/cobros`, {
    forma: 'directo',
    medio: 'efectivo',
    monto: '10.00',
    fecha: '2026-01-15',
    ...cuerpo,
  });

describe('fecha de inicio con saldos iniciales de clientes', () => {
  it('no se mueve a una fecha igual o anterior a la de un saldo inicial, y sí a una posterior', async () => {
    const { cuenta, clienteId } = await preparar('Fecha de inicio', 'fechacartera');
    await cargarSaldo(
      cuenta.propietario,
      solicitudDeSaldo(clienteId, { tipo: 'otro_cargo', fechaEmision: '2025-12-31' }),
    );

    expect((await mover(cuenta, '2025-12-31')).cuerpo.error.codigo).toBe('saldo_inicial_posterior_al_inicio');
    expect((await mover(cuenta, '2026-02-01')).estado).toBeLessThan(300);
  });

  it('no salta un cobro de un saldo inicial, salvo el anulado al nuevo corte', async () => {
    const { cuenta, clienteId } = await preparar('Fecha con cobro', 'fechacobro');
    const cargoId = await cargarSaldo(cuenta.propietario, solicitudDeSaldo(clienteId));
    const cobro = await directo(cuenta, { clienteId, aplicaciones: [{ cargoId, monto: '10.00' }] });
    expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);

    const rechazo = await mover(cuenta, '2026-02-01');
    expect(rechazo.cuerpo.error.codigo).toBe('movimiento_anterior_al_nuevo_inicio');
    expect(rechazo.cuerpo.error.mensaje).toContain('15/01/2026');
    expect((await mover(cuenta, '2026-01-15')).estado).toBeLessThan(300);
    // Anulado antes del corte nuevo (anular por la API pide una segunda persona y lo fecharía hoy).
    await comoPropietario(
      `update cuentas_por_cobrar.cobros set estado = 'anulado', anulado_en = now(), anulado_por = creado_por,
         fecha_de_anulacion = '2026-01-20', motivo_de_anulacion = 'x' where id = $1`,
      [cobro.cuerpo.id],
    );
    await comoPropietario('update cuentas_por_cobrar.aplicaciones_de_cobros set vigente = false where cobro_id = $1', [
      cobro.cuerpo.id,
    ]);
    const movido = await mover(cuenta, '2026-02-01');
    expect(movido.estado, JSON.stringify(movido.cuerpo)).toBeLessThan(300);
  });

  it('no salta un anticipo sin aplicar', async () => {
    const { cuenta, clienteId } = await preparar('Fecha con anticipo', 'fechaanticipo');
    const anticipo = await directo(cuenta, {
      clienteId,
      aplicaciones: [],
      anticipo: { naturaleza: 'bien' },
      claseDelSaldoAFavor: 'pago_de_control',
    });
    expect(anticipo.estado, JSON.stringify(anticipo.cuerpo)).toBe(201);

    expect((await mover(cuenta, '2026-02-01')).cuerpo.error.codigo).toBe('movimiento_anterior_al_nuevo_inicio');
    expect((await mover(cuenta, '2026-01-15')).estado).toBeLessThan(300);
  });
});

describe('turnos abiertos al cerrar la carga', () => {
  let cuenta: CuentaDePrueba;

  const turno = async (
    empresaId: string,
    nombre: string,
    { fecha, numero = 1 }: { fecha: string; numero?: number },
  ) => {
    await comoPropietario(
      `with caja as (insert into cuentas_por_cobrar.cajas (empresa_id, nombre) values ($1, $2) returning id)
       insert into cuentas_por_cobrar.turnos (empresa_id, caja_id, numero, anio_de_numero, responsable_id, fecha_de_operacion, fondo_inicial)
       select $1, caja.id, $4, 2026, (select usuario_id from core.empresa_usuarios where empresa_id = $1 limit 1), $3, 100.00
       from caja`,
      [empresaId, nombre, fecha, numero],
    );
  };
  const mensajeDeTurnos = async (quien: CuentaDePrueba['propietario']) => {
    const cuadre = await quien.get(`${RUTA_DE_SALDOS_DE_CLIENTES}/cuadre`);
    const hallazgos = cuadre.cuerpo.revision.hallazgos as Array<{ codigo: string; mensaje: string }>;
    return hallazgos.find(({ codigo }) => codigo === 'turnos_abiertos')?.mensaje ?? null;
  };

  beforeAll(async () => {
    cuenta = (await preparar('Turnos de la carga', 'turnoscarga')).cuenta;
    const ajena = (await preparar('Turnos ajenos', 'turnosajenos')).cuenta;
    for (const { empresaId } of [cuenta, ajena]) {
      await reiniciar(empresaId);
      await fijar(empresaId, 'caja = true');
    }
    await turno(cuenta.empresaId, 'Vieja', { fecha: '2025-12-31' });
    await turno(cuenta.empresaId, 'Nueva', { fecha: '2026-01-01', numero: 2 });
    await turno(ajena.empresaId, 'De otra empresa', { fecha: '2025-12-31' });
  });

  it('cuenta solo los anteriores al inicio de la empresa, también los de cajas que no ve', async () => {
    const sinCajas = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Cuadra',
      apellidos: 'Cargas',
      permisos: ['cuentas-por-cobrar.saldos-iniciales.ver'],
    });

    expect(await mensajeDeTurnos(sinCajas)).toBe(
      '1 turno de caja anterior al 01/01/2026 sigue abierto (en una caja que usted no tiene asignada). Ciérrelo antes de cerrar la carga.',
    );
    expect(await mensajeDeTurnos(cuenta.propietario)).toContain('1 turno de caja anterior al 01/01/2026 sigue abierto');
  });

  it('la función que cuenta no la ejecuta cualquiera', async () => {
    const [fila] = await comoPropietario<{ puede: boolean }>(
      `select has_function_privilege('public', 'cuentas_por_cobrar.turnos_abiertos_antes_de(date)', 'execute') as puede`,
      [],
    );
    expect(fila!.puede).toBe(false);
  });
});
