/** PL-EMB-1, paso 7: una empresa con Contabilidad, un embargo retenido en una planilla y quien puede pagarlo. */
import { expect } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearCuentaDeDetalle } from './soporte/contabilidad-de-modulos.js';
import { PERMISOS_PARA_AUTORIZAR } from './soporte/devolucion-de-embargo.js';
import type { EntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { prepararContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import { aprobarSemana } from './planilla-embargos-reintegro.soporte.js';
import { crearDescuento, embargoDe } from './planilla-descuentos.soporte.js';
import { PERMISOS_DE_PAGOS, fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import { PERMISOS_DE_CAJERO } from './planilla-retenciones-pago.soporte.js';
import { nuevaPersona } from './planilla-trabajadores.soporte.js';

export async function prepararRetencionContable(
  entorno: EntornoApi,
  nombre: string,
  { cuota = '100.00', ...inicios }: { inicio?: string; inicioDeLaEmpresa?: string; cuota?: string } = {},
) {
  const usuario = nombre.toLowerCase().replaceAll(/[^a-z]/g, '');
  const contabilidad = await prepararContabilidadDePlanilla(entorno, {
    nombre,
    usuario,
    ...inicios,
  });
  const { cuenta, escenario, enlazar } = contabilidad;
  const configurar = (clave: string, valor: unknown) =>
    fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave, valor });
  await configurar('planilla.provisiones.indemnizacion', 'ninguna');
  const caja = await crearCuentaDeDetalle(cuenta.propietario, { codigo: '1.8', nombre: 'Caja general de planilla' });
  await enlazar('caja_general_de_planilla', null, caja);
  const persona = (nombres: string, permisos: string[]) =>
    crearUsuarioConPermisos(entorno, cuenta, { nombres, apellidos: 'De retenciones', permisos });
  const cajero = await persona('Cajero', [...PERMISOS_DE_CAJERO, 'planilla.retenciones.anular']);
  const autorizador = await persona('Quien', [...PERMISOS_PARA_AUTORIZAR, ...PERMISOS_DE_PAGOS]);
  // Quien recibe el embargo es otra persona: así su nombre no puede salir por el renglón del sueldo del trabajador.
  const beneficiarioTerceroId = await nuevaPersona(cuenta);
  const embargo = embargoDe(escenario, { cuota, beneficiarioTerceroId });
  const embargoId = (await crearDescuento(cuenta.propietario, embargo)).id;
  const planillaId = await aprobarSemana(contabilidad, 0);
  const lineaId = await lineaDe(embargoId, planillaId);
  return { ...contabilidad, caja, cajero, autorizador, configurar, embargoId, planillaId, lineaId };
}

export type RetencionContable = Awaited<ReturnType<typeof prepararRetencionContable>>;

export async function lineaDe(embargoId: string, planillaId: string): Promise<string> {
  const [linea] = await comoPropietario<{ id: string }>(
    `select l.id from planilla.lineas_de_recibo l join planilla.recibos r on r.id = l.recibo_id
      where l.descuento_programado_id = $1 and r.planilla_id = $2`,
    [embargoId, planillaId],
  );
  expect(linea).toBeDefined();
  return linea!.id;
}

export interface LineaDelAuxiliar {
  fecha: string;
  debe: string;
  haber: string;
  tercero_id: string | null;
  referencia_reservada: string | null;
  permiso_de_lectura: string | null;
  descripcion: string | null;
  glosa: string;
}

/** Lo que las partidas contabilizadas dejaron en «Retenciones a terceros por pagar», en el orden en que se escribieron. */
export const auxiliar = (base: Pick<RetencionContable, 'cuentas'>) =>
  comoPropietario<LineaDelAuxiliar>(
    `select p.fecha::text, l.debe::text, l.haber::text, l.tercero_id, l.referencia_reservada, l.permiso_de_lectura,
            l.descripcion, p.glosa
       from contabilidad.lineas_de_partida l
       join contabilidad.partidas p on p.id = l.partida_id and p.empresa_id = l.empresa_id
      where l.cuenta_id = $1 and p.estado = 'contabilizada'
      order by p.fecha, l.debe`,
    [base.cuentas.retenciones],
  );

/** El saldo acreedor de la cuenta, en centavos, con lo de las partidas hasta `corte`. */
export async function porEntregar(base: Pick<RetencionContable, 'cuentas'>, corte = '2099-12-31'): Promise<number> {
  const lineas = await auxiliar(base);
  return lineas
    .filter(({ fecha }) => fecha <= corte)
    .reduce((suma, { debe, haber }) => suma + Math.round((Number(haber) - Number(debe)) * 100), 0);
}

export const hechosDe = (empresaId: string, nombre: string) =>
  comoPropietario<{ estado: string; datos: Record<string, unknown> }>(
    `select h.estado, e.datos from contabilidad.hechos h
       join core.registro_de_eventos e on e.id = h.evento_id
      where h.empresa_id = $1 and h.nombre = $2`,
    [empresaId, nombre],
  );
