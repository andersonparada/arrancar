/**
 * Condonar un anticipo o una deuda con el patrono (terminarlo con saldo, §31.3): pide `planilla.anticipos.condonar` y un
 * motivo, deja `cerrar` con el saldo condonado y, con la separación de funciones en `bloquear`, no lo hace quien lo
 * registró ni quien lo pagó.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { PERMISOS_BASE_DE_DESCUENTOS, crearDescuento, prestamoDe } from './planilla-descuentos.soporte.js';
import { fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';

const entorno = usarEntornoApi();
const VARIABLE = 'planilla.anticipos.separacion_de_funciones';
const MOTIVO = { motivo: 'El trabajador renunció y se perdonó el saldo' };
const CIERRE = [
  ...PERMISOS_BASE_DE_DESCUENTOS,
  'planilla.descuentos.ver',
  'planilla.descuentos.editar',
  'planilla.montos.ver',
];
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let condona: ClienteApi;
let sinPermiso: ClienteApi;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Condonar anticipos',
    usuario: 'propietariocondonar',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  condona = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Quien',
    apellidos: 'Condona',
    permisos: [...CIERRE, 'planilla.anticipos.condonar', 'planilla.anticipos.pagar'],
  });
  sinPermiso = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Sin',
    apellidos: 'Condonar',
    permisos: CIERRE,
  });
});

const fijar = (valor: 'bloquear' | 'avisar' | null) =>
  fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave: VARIABLE, valor });

/** Se registra y paga a la vez (con `avisar`); la variable que la prueba quiera se fija después, al terminarlo. */
async function anticipoRegistradoPor(cliente: ClienteApi): Promise<string> {
  await fijar('avisar');
  const registrado = await cliente.post('/api/planilla/anticipos', {
    trabajadorId: escenario.trabajadorId,
    monto: '300.00',
    forma: 'efectivo_sin_banco',
    constancia: 'firma',
    pagador: 'Caja de la finca',
  });
  if (registrado.estado !== 201) throw new Error(JSON.stringify(registrado.cuerpo));
  return registrado.cuerpo.descuento.id;
}

const terminar = (cliente: ClienteApi, id: string) => cliente.post(`/api/planilla/descuentos/${id}/terminar`, MOTIVO);

const cerrarDe = async (id: string) =>
  (
    await comoPropietario<{ anterior: { saldoCondonadoCentavos?: number } }>(
      `select anterior from core.auditoria where registro_id = $1 and accion = 'cerrar'`,
      [id],
    )
  )[0]?.anterior;

describe('terminar un anticipo con saldo', () => {
  it('sin planilla.anticipos.condonar responde 403 anticipos_sin_permiso y no cambia nada', async () => {
    const id = await anticipoRegistradoPor(cuenta.propietario);

    const respuesta = await terminar(sinPermiso, id);

    expect(respuesta.estado).toBe(403);
    expect(respuesta.cuerpo.error.codigo).toBe('anticipos_sin_permiso');
    const lectura = await cuenta.propietario.get(`/api/planilla/descuentos/${id}`);
    expect(lectura.cuerpo.estado).toBe('vigente');
  });

  it.each(['avisar', 'bloquear'] as const)(
    'con %s otra persona con el permiso lo condona y la auditoría lleva el saldo condonado',
    async (valor) => {
      const id = await anticipoRegistradoPor(cuenta.propietario);
      await fijar(valor);

      const respuesta = await terminar(condona, id);

      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
      expect(respuesta.cuerpo).toMatchObject({ estado: 'terminado' });
      expect(respuesta.cuerpo.advertencias.map((a: { codigo: string }) => a.codigo)).toEqual([
        'condonacion_puede_ser_salario',
      ]);
      expect(await cerrarDe(id)).toMatchObject({ saldoCondonadoCentavos: 30_000 });
    },
  );

  it('con avisar quien lo registró lo condona con el aviso condona_quien_registro', async () => {
    const id = await anticipoRegistradoPor(condona);
    await fijar('avisar');

    const respuesta = await terminar(condona, id);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.advertencias.map((a: { codigo: string }) => a.codigo)).toEqual([
      'condona_quien_registro',
      'condonacion_puede_ser_salario',
    ]);
  });

  it('con bloquear quien lo registró no lo condona; otra persona sí', async () => {
    const id = await anticipoRegistradoPor(cuenta.propietario);
    const registrado = await anticipoRegistradoPor(condona);
    await fijar('bloquear');

    const bloqueado = await terminar(condona, registrado);
    const ajeno = await terminar(condona, id);

    expect(bloqueado.estado).toBe(422);
    expect(bloqueado.cuerpo.error.codigo).toBe('quien_registro_o_pago_no_condona');
    expect(ajeno.estado).toBe(200);
  });

  it('un préstamo de tercero o una deuda ya cubierta no es condonar: no pide el permiso', async () => {
    const prestamo = await crearDescuento(cuenta.propietario, prestamoDe(escenario));

    const respuesta = await terminar(sinPermiso, prestamo.id);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    await fijar(null);
  });

  it('una deuda con el patrono con saldo también se condona con permiso y motivo', async () => {
    const deuda = await crearDescuento(
      cuenta.propietario,
      prestamoDe(escenario, { clase: 'deuda_con_el_patrono', cuota: '20.00', montoTotal: '200.00' }),
    );

    const sin = await terminar(sinPermiso, deuda.id);
    const con = await terminar(condona, deuda.id);

    expect(sin.cuerpo.error.codigo).toBe('anticipos_sin_permiso');
    expect(con.estado, JSON.stringify(con.cuerpo)).toBe(200);
    expect(await cerrarDe(deuda.id)).toMatchObject({ saldoCondonadoCentavos: 20_000 });
  });
});
