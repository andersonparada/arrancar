/** PL-8g (§37.25, 4 a 6): anular por error un anticipo y mirar lo que queda en la caja y por cobrar a cada persona. */
import { expect } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearCuentaDeDetalle, fijarElInicioDeLaEmpresa } from './soporte/contabilidad-de-modulos.js';
import type { EntornoApi } from './soporte/entorno-api.js';
import { nitValido } from './soporte/escenario-de-documentos.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { rutaDeCarga } from './soporte/escenario-de-saldos-de-activos.js';
import { fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { altaDeTrabajador, nuevaPersona } from './planilla-trabajadores.soporte.js';

export const ok = (respuesta: { estado: number; cuerpo: unknown }) =>
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);

const RELACION = { fechaDeInicio: '2025-01-02', fechaDeFinEstimada: '2027-12-31' };

export interface Empresa {
  entorno: EntornoApi;
  cuenta: CuentaDePrueba;
  escenario: EscenarioDePlanilla;
  caja: string;
  porCobrar: string;
}

export const separacion = ({ entorno, cuenta }: Empresa, valor: 'avisar' | 'bloquear') =>
  fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave: 'planilla.anticipos.separacion_de_funciones', valor });

export async function iniciarContabilidad(cuenta: CuentaDePrueba, fecha: string, caso: 'desde_la_carga' | 'posterior') {
  ok(await cuenta.propietario.put('/api/contabilidad/inicio', { fecha, caso, mascara: '9.9.99.99' }));
}

export async function cerrarLaCarga(cuenta: CuentaDePrueba): Promise<void> {
  ok(await cuenta.propietario.post(rutaDeCarga(cuenta, 'cerrar'), { motivo: 'Lista' }));
}

/** Las cuentas de la caja y de por cobrar a empleados, enlazadas. Requiere la contabilidad ya iniciada. */
export async function enlazarCuentas(empresa: Empresa): Promise<void> {
  const { propietario } = empresa.cuenta;
  const activo = { codigo: '1', nombre: 'Activo', esDeDetalle: false, naturaleza: 'deudora', tipo: 'balance' };
  ok(await propietario.post('/api/contabilidad/cuentas', activo));
  const enlazar = async (rol: string, codigo: string) => {
    const cuentaId = await crearCuentaDeDetalle(propietario, { codigo, nombre: rol });
    ok(await propietario.put(`/api/contabilidad/enlaces/${rol}`, { llave: null, cuentaId }));
    return cuentaId;
  };
  empresa.caja = await enlazar('caja_general_de_planilla', '1.1');
  empresa.porCobrar = await enlazar('cuentas_por_cobrar_a_empleados', '1.2');
}

export async function prepararEmpresa(entorno: EntornoApi, usuario: string, inicioDeLaEmpresa: string) {
  const modulos = ['terceros', 'planilla', 'contabilidad'];
  const cuenta = await darDeAltaCuenta(entorno, { nombre: usuario, usuario, modulos });
  const escenario = await prepararPlanilla(cuenta, { relacion: RELACION });
  const empresa: Empresa = { entorno, cuenta, escenario, caja: '', porCobrar: '' };
  await separacion(empresa, 'avisar');
  await fijarElInicioDeLaEmpresa(cuenta, inicioDeLaEmpresa);
  return empresa;
}

let consecutivo = 0;

export async function otraPersona({ cuenta, escenario }: Empresa): Promise<string> {
  consecutivo += 1;
  const terceroId = await nuevaPersona(cuenta, { nit: nitValido(`77${String(consecutivo).padStart(5, '0')}`) });
  const alta = altaDeTrabajador({ ...escenario, terceroId }, { relacion: RELACION });
  const respuesta = await cuenta.propietario.post('/api/planilla/trabajadores', alta);
  ok(respuesta);
  return respuesta.cuerpo.trabajador.id as string;
}

export async function entregarAnticipo(empresa: Empresa, trabajadorId: string, datos: { fecha: string }) {
  const respuesta = await empresa.cuenta.propietario.post('/api/planilla/anticipos', {
    trabajadorId,
    monto: '500.00',
    forma: 'efectivo_sin_banco',
    pagador: 'Caja de la finca',
    constancia: 'firma',
    ...datos,
  });
  ok(respuesta);
  return respuesta.cuerpo.descuento.id as string;
}

interface Correccion {
  descuentoId: string;
  /** Sin él, el dinero no salió. */
  a?: { trabajadorId: string; monto?: string; fecha?: string };
}

export function anularPorError(cliente: ClienteApi, { descuentoId, a }: Correccion) {
  const correcto = a && { monto: '500.00', pagador: 'Caja', constancia: 'firma', ...a };
  return cliente.post(`/api/planilla/descuentos/${descuentoId}/anular`, {
    motivo: 'Se registró a la persona equivocada',
    causa: 'registro_por_error',
    dineroDeLaCaja: a ? 'a_otra_persona' : 'no_salio',
    ...(correcto && { correcto }),
  });
}

export interface MovimientoDeCaja {
  documento: string;
  fecha: string;
  centavos: number;
  glosa: string;
}

/** Lo que movieron en la caja las partidas de esos anticipos, por fecha. */
export function movimientosDeCaja(empresa: Empresa, documentos: string[]) {
  return comoPropietario<MovimientoDeCaja>(
    `select p.origen_documento_id as documento, p.fecha::text as fecha, p.glosa,
        round((l.debe - l.haber) * 100)::int as centavos
       from contabilidad.lineas_de_partida l
       join contabilidad.partidas p on p.id = l.partida_id and p.empresa_id = l.empresa_id
      where l.cuenta_id = $1 and p.estado = 'contabilizada' and p.origen_documento_id = any($2::uuid[])
      order by p.fecha, p.numero`,
    [empresa.caja, documentos],
  );
}

/** El saldo por cobrar de cada persona (en centavos) y las cuentas que tocan las partidas de esos anticipos. */
export async function saldosDe(empresa: Empresa, documentos: string[], personas: string[]) {
  const lineas = await comoPropietario<{ cuenta: string; trabajador: string | null; centavos: number }>(
    `select l.cuenta_id as cuenta, t.id as trabajador, round((l.debe - l.haber) * 100)::int as centavos
       from contabilidad.lineas_de_partida l
       join contabilidad.partidas p on p.id = l.partida_id and p.empresa_id = l.empresa_id
       left join planilla.trabajadores t on t.tercero_id = l.tercero_id
      where p.estado = 'contabilizada' and p.origen_documento_id = any($1::uuid[])`,
    [documentos],
  );
  const suma = (filas: typeof lineas) => filas.reduce((total, { centavos }) => total + centavos, 0);
  return {
    porCobrar: personas.map((id) => suma(lineas.filter((l) => l.cuenta === empresa.porCobrar && l.trabajador === id))),
    caja: suma(lineas.filter((l) => l.cuenta === empresa.caja)),
    otrasCuentas: lineas.filter((l) => l.cuenta !== empresa.caja && l.cuenta !== empresa.porCobrar).length,
  };
}

export const hechoDe = (nombre: string, descuentoId: string) =>
  comoPropietario<{ eventoId: string; estado: string; codigo: string | null; detalle: string | null }>(
    `select h.evento_id as "eventoId", h.estado, h.error_codigo as codigo, h.error_detalle as detalle
       from contabilidad.hechos h join core.registro_de_eventos e on e.id = h.evento_id
      where e.nombre = $1 and e.datos->>'descuentoId' = $2`,
    [nombre, descuentoId],
  );
