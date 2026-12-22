/** Escenario contable de PL-8d en el finiquito (§37.19, 8): Planilla, Bancos y Contabilidad listas para terminar y liquidar. */
import { expect } from 'vitest';
import { consultar } from './soporte/escenario-de-documentos.js';
import { crearCuentaDeDetalle } from './soporte/contabilidad-de-modulos.js';
import type { EntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { prepararContabilidadDePlanilla, type ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import { PERMISOS_DE_PAGOS, fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import { RUTA_DE_PLANILLAS, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { datosDePuesto } from './planilla-trabajadores.soporte.js';
import { inscribirEnElIgss } from './planilla-declaraciones.soporte.js';
import { finiquito, terminar, calcular, type Contexto } from './planilla-pl8d-terminar.soporte.js';

export interface FiniquitoContable extends Contexto {
  contabilidad: ContabilidadDePlanilla;
  cuotasLaborales: string;
  asumida: string;
  cajaGeneral: string;
}

export async function prepararFiniquitoContable(entorno: EntornoApi, usuario: string): Promise<FiniquitoContable> {
  const contabilidad = await prepararContabilidadDePlanilla(entorno, { nombre: usuario, usuario });
  const { cuenta, cuentas, enlazar } = contabilidad;
  const detalle = (codigo: string, nombre: string, resultados = false) =>
    crearCuentaDeDetalle(cuenta.propietario, { codigo, nombre, resultados });
  const otros = { codigo: '3', nombre: 'Otros de balance', esDeDetalle: false, naturaleza: 'deudora', tipo: 'balance' };
  await cuenta.propietario.post('/api/contabilidad/cuentas', otros);
  const cuotasLaborales = await detalle('3.1', 'Cuota laboral por pagar');
  const cajaGeneral = await detalle('3.2', 'Caja general de planilla');
  const asumida = await detalle('2.3', 'Cuota laboral asumida', true);
  await enlazar('cuotas_de_seguridad_social_por_pagar', 'laboral', cuotasLaborales);
  await enlazar('cuota_laboral_asumida_por_el_patrono', null, asumida);
  await enlazar('caja_general_de_planilla', null, cajaGeneral);
  await enlazar('prestamos_y_deudas_de_empleados', null, cuentas.deudas);
  await fijarVariables(entorno, cuenta.empresaId);
  await inscribirEnElIgss(cuenta);
  const puesto = await cuenta.propietario.post('/api/planilla/puestos', datosDePuesto(700, { salarioBase: '300' }));
  const aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Anulador',
    apellidos: 'Finiquitos',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar', 'planilla.planillas.anular'],
  });
  const puestoId = puesto.cuerpo.id as string;
  const contexto = { entorno, cuenta, aprobador, puestoId, terminaciones: 0, quienes: [] };
  return { ...contexto, contabilidad, cuotasLaborales, asumida, cajaGeneral };
}

async function fijarVariables(entorno: EntornoApi, empresaId: string): Promise<void> {
  for (const [clave, valor] of [
    ['planilla.anticipos.separacion_de_funciones', 'avisar'],
    ['planilla.provisiones.indemnizacion', 'ninguna'],
  ] as const) {
    await fijarVariableDePlanilla(entorno, empresaId, { clave, valor });
  }
}

export interface ReciboDeFiniquito {
  id: string;
  neto: string;
  lineas: Array<{ id: string; naturaleza: string; monto: string; descuentoProgramadoId: string | null }>;
}

export const reciboDe = async (contexto: Contexto, planillaId: string): Promise<ReciboDeFiniquito> =>
  (await contexto.cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planillaId}/recibos`)).cuerpo[0];

export const montosDe = (recibo: ReciboDeFiniquito, naturaleza: string) =>
  recibo.lineas.filter((linea) => linea.naturaleza === naturaleza).map(({ monto }) => monto);

export const montoDelDescuento = (recibo: ReciboDeFiniquito, descuentoId: string) =>
  recibo.lineas.find((linea) => linea.descuentoProgramadoId === descuentoId)?.monto;

export async function ajustarLinea(
  contexto: Contexto,
  datos: { planillaId: string; lineaId: string; monto: string },
): Promise<void> {
  const recibo = await reciboDe(contexto, datos.planillaId);
  const respuesta = await contexto.cuenta.propietario.patch(
    `${RUTA_DE_PLANILLAS}/${datos.planillaId}/recibos/${recibo.id}/lineas/${datos.lineaId}`,
    { monto: datos.monto, motivo: 'Ajuste de la prueba del finiquito' },
  );
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

/** Termina a la persona en `fin` y deja su finiquito calculado; `conBono` le suma un ingreso salarial. */
export async function finiquitoCalculado(
  contexto: Contexto,
  escenario: EscenarioDePlanilla,
  datos: { fin: string; conBono?: string },
): Promise<string> {
  const { fin, conBono } = datos;
  await terminar(contexto, escenario, fin);
  const id = await finiquito(contexto, escenario, { desde: fin, hasta: fin });
  if (conBono) await agregarBono(contexto, { escenario, planillaId: id, fecha: fin, monto: conBono });
  await calcular(contexto, id);
  return id;
}

async function agregarBono(
  { cuenta }: Contexto,
  datos: { escenario: EscenarioDePlanilla; planillaId: string; fecha: string; monto: string },
): Promise<void> {
  const conceptos = (await cuenta.propietario.get('/api/planilla/conceptos')).cuerpo as Array<{
    id: string;
    codigo: string;
  }>;
  const bono = conceptos.find(({ codigo }) => codigo === 'BONO_UNICO')!;
  const { escenario, planillaId, fecha, monto } = datos;
  const respuesta = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/novedades`, {
    novedades: [{ trabajadorId: escenario.trabajadorId, fecha, clase: 'monto', conceptoId: bono.id, monto }],
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
}

/** Debe y Haber de las partidas vigentes de una planilla, por cuenta, en texto de dinero. */
export async function partidaDe(planillaId: string): Promise<Array<{ cuenta: string; debe: string; haber: string }>> {
  return consultar(
    `select l.cuenta_id as cuenta, l.debe::text as debe, l.haber::text as haber
       from contabilidad.lineas_de_partida l
       join contabilidad.partidas p on p.id = l.partida_id and p.empresa_id = l.empresa_id
      where p.origen_modulo = 'planilla.planillas' and p.origen_documento_id = $1 and p.estado = 'contabilizada'`,
    [planillaId],
  );
}
