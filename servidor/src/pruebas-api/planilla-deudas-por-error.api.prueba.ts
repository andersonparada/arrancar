/**
 * PL-8d, revisión (diseño de Planilla §37.15, decisiones 2 y 3): el subtipo de la deuda con el patrono y anularla por error de
 * registro, sin condonar.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  PERMISOS_BASE_DE_DESCUENTOS,
  RUTA_DE_DESCUENTOS,
  crearDescuento,
  prestamoDe,
} from './planilla-descuentos.soporte.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { fijarVariableDePlanilla } from './planilla-pagos.soporte.js';

const entorno = usarEntornoApi();
const MOTIVO = 'Se anotó en la persona equivocada';
const BASE = [
  ...PERMISOS_BASE_DE_DESCUENTOS,
  'planilla.descuentos.ver',
  'planilla.descuentos.anular',
  'planilla.montos.ver',
];
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let condona: ClienteApi;
let sinCondonar: ClienteApi;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Deudas por error',
    usuario: 'deudasporerror',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  condona = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Otro',
    apellidos: 'Que condona',
    permisos: [...BASE, 'planilla.anticipos.condonar'],
  });
  sinCondonar = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Sin',
    apellidos: 'Condonar deudas',
    permisos: BASE,
  });
});

const separacion = (valor: 'bloquear' | 'avisar') =>
  fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave: 'planilla.anticipos.separacion_de_funciones', valor });

const cuerpoDe = (cambios: Record<string, unknown> = {}) =>
  prestamoDe(escenario, { clase: 'deuda_con_el_patrono', cuota: '20.00', montoTotal: '200.00', ...cambios });

const DANOS = { subtipoDeDeuda: 'danos', constanciaTipo: 'aceptacion_escrita', constanciaNumero: 'D-1' };
const TIENDA = {
  subtipoDeDeuda: 'tienda_o_comisariato',
  constanciaTipo: 'documento_de_venta',
  constanciaNumero: 'T-1',
};

const deuda = async (cambios: Record<string, unknown> = {}) =>
  (await crearDescuento(cuenta.propietario, cuerpoDe(cambios))).id;

const editar = (id: string, cambios: Record<string, unknown>) =>
  cuenta.propietario.put(`${RUTA_DE_DESCUENTOS}/${id}`, cuerpoDe(cambios));

const anular = (cliente: ClienteApi, id: string, causa?: string) =>
  cliente.post(`${RUTA_DE_DESCUENTOS}/${id}/anular`, { motivo: MOTIVO, causa });

const codigos = (cuerpo: { advertencias: Array<{ codigo: string }> }) => cuerpo.advertencias.map((a) => a.codigo);
const estadoDe = async (id: string) => (await cuenta.propietario.get(`${RUTA_DE_DESCUENTOS}/${id}`)).cuerpo.estado;
const filasDe = async (tabla: string, id: string) =>
  (await comoPropietario(`select 1 from planilla.${tabla} where descuento_id = $1`, [id])).length;

describe('el subtipo de la deuda', () => {
  it.each([
    ['desde daños', DANOS, {}],
    ['hacia daños', {}, DANOS],
  ])('no se cambia %s', async (_, inicial, nuevo) => {
    const id = await deuda(inicial);

    const respuesta = await editar(id, { ...nuevo, motivo: MOTIVO });

    expect(respuesta.cuerpo.error.codigo, JSON.stringify(respuesta.cuerpo)).toBe('subtipo_de_danos_no_se_cambia');
  });

  it('entre préstamo y tienda se cambia con motivo, sin tocar el monto, y queda como corrección', async () => {
    const id = await deuda();

    const sinMotivo = await editar(id, TIENDA);
    const conMonto = await editar(id, { ...TIENDA, montoTotal: '150.00', motivo: MOTIVO });
    const cambiado = await editar(id, { ...TIENDA, motivo: MOTIVO });

    expect(sinMotivo.cuerpo.error.codigo).toBe('descuento_invalido');
    expect(conMonto.cuerpo.error.codigo).toBe('subtipo_con_cambio_de_monto');
    expect(cambiado.estado, JSON.stringify(cambiado.cuerpo)).toBe(200);
    expect(codigos(cambiado.cuerpo)).toContain('subtipo_de_deuda_cambiado');
    const [rastro] = await comoPropietario<{ cuantos: string }>(
      `select count(*)::text as cuantos from core.auditoria where registro_id = $1 and accion = 'corregir'`,
      [id],
    );
    expect(rastro!.cuantos).toBe('1');
  });
});

describe('anular una deuda con el patrono', () => {
  it('hay que decir por qué', async () => {
    const respuesta = await anular(condona, await deuda());

    expect(respuesta.cuerpo.error.codigo).toBe('causa_de_anulacion_obligatoria');
  });

  it('por error no condona, no crea novedades y la causa del cierre es la anulación', async () => {
    await separacion('avisar');
    const id = await deuda();

    const respuesta = await anular(condona, id, 'registro_por_error');

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(codigos(respuesta.cuerpo)).toEqual(['revisar_salida_con_el_contador']);
    const [fila] = await comoPropietario<{ estado: string; causa_del_cierre: string }>(
      'select estado, causa_del_cierre from planilla.descuentos_programados where id = $1',
      [id],
    );
    expect(fila).toEqual({ estado: 'anulado', causa_del_cierre: 'anulacion' });
    expect(await filasDe('condonaciones', id)).toBe(0);
    const [entrada] = await comoPropietario<{ anterior: Record<string, unknown> }>(
      `select anterior from core.auditoria where registro_id = $1 and accion = 'anular'`,
      [id],
    );
    expect(entrada!.anterior).toMatchObject({ errorDeRegistro: true, saldoAnuladoCentavos: 20_000 });
  });

  it('pide además el permiso de condonar', async () => {
    const id = await deuda();

    const respuesta = await anular(sinCondonar, id, 'registro_por_error');

    expect(respuesta.cuerpo.error.codigo).toBe('anticipos_sin_permiso');
    expect(await estadoDe(id)).toBe('vigente');
  });

  it.each([
    ['avisar', 200],
    ['bloquear', 422],
  ] as const)('quien la registró, con la separación en %s', async (valor, estado) => {
    await separacion(valor);
    const id = await deuda();

    const respuesta = await anular(cuenta.propietario, id, 'registro_por_error');

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);
    if (estado === 200) expect(codigos(respuesta.cuerpo)).toContain('anula_quien_registro');
    else expect(respuesta.cuerpo.error.codigo).toBe('quien_registro_o_pago_no_condona');
  });

  it('con un abono ya no se anula por error', async () => {
    await separacion('avisar');
    const id = await deuda();
    const abono = await cuenta.propietario.post(`${RUTA_DE_DESCUENTOS}/${id}/abonos`, {
      monto: '20.00',
      recibidoPor: 'Marta López',
      motivo: 'El trabajador devolvió el dinero',
    });
    expect(abono.estado, JSON.stringify(abono.cuerpo)).toBe(201);

    const respuesta = await anular(condona, id, 'registro_por_error');

    expect(respuesta.cuerpo.error.codigo).toBe('registro_por_error_con_movimientos');
  });
});
