import type { RolDeCuenta } from '../../../../core/contratos/contabilidad.contratos.js';
import type { LineaDeEventoDePlanilla, LiberacionEnElEvento } from '../../../../core/contratos/planilla.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import type { LineaPlanificada } from '../plan-de-hecho.js';
import {
  lineasDeLaCuotaAsumida,
  lineasDelDescuentoDeOrigen,
  NATURALEZAS_DEL_DESCUENTO_DE_ORIGEN,
} from './planilla-lineas-de-descuentos.js';

type Aprobada = EventosDominio['planilla.planilla_aprobada'];
type Politicas = Aprobada['politicas'];

/** La llave del gasto de quien no cotiza al IGSS cuando la empresa separa lo no deducible (LAT art. 23 f). */
export const LLAVE_NO_DEDUCIBLE = 'no_deducible';

export const ROL_DEL_GASTO: Record<LineaDeEventoDePlanilla['destino'], RolDeCuenta> = {
  administracion: 'planilla_administracion',
  ventas: 'planilla_ventas',
  produccion: 'mano_de_obra_de_produccion',
};

/** Lo que cada tipo de provisión se llama como rol de Contabilidad (`provision_aguinaldo`, `provision_bono_14`…). */
export const rolDeProvision = (tipo: LiberacionEnElEvento['tipo']): RolDeCuenta => `provision_${tipo}`;

/** La cuota que cada aporte o descuento de seguridad social lleva como llave de `cuotas_de_seguridad_social_por_pagar` (C4). */
const CUOTA_DE: Readonly<Record<string, string>> = {
  igss_laboral: 'laboral',
  igss_patronal: 'patronal',
  irtra: 'irtra',
  intecap: 'intecap',
};

type Gasto = Pick<LineaDeEventoDePlanilla, 'conceptoId' | 'destino' | 'localidadId' | 'moduloDeRubro' | 'cotizaIgss'>;

/**
 * El gasto o costo de una línea, al lado que se pida: administración y ventas por concepto; la producción a la
 * transitoria `mano_de_obra_por_asignar` solo si hay un módulo de rubro que la asigne (A9), y si no, al costo propio.
 */
export function gastoDe(
  linea: Gasto,
  datos: { monto: number; lado: 'debe' | 'haber'; politicas: Politicas },
): LineaPlanificada {
  const { monto, lado, politicas } = datos;
  const importes = lado === 'debe' ? { debe: monto, haber: 0 } : { debe: 0, haber: monto };
  const base = { localidadId: linea.localidadId, ...importes };
  if (linea.destino === 'produccion' && linea.moduloDeRubro !== null) {
    return { rol: 'mano_de_obra_por_asignar', llave: linea.localidadId, ...base };
  }
  const rol = ROL_DEL_GASTO[linea.destino];
  if (politicas.separaNoDeducibles && !linea.cotizaIgss) {
    return { rol, llave: LLAVE_NO_DEDUCIBLE, alternativa: { rol, llave: linea.conceptoId }, ...base };
  }
  return { rol, llave: linea.conceptoId, ...base };
}

const debe = (rol: RolDeCuenta, monto: number, extra: Partial<LineaPlanificada> = {}): LineaPlanificada => ({
  rol,
  debe: monto,
  haber: 0,
  ...extra,
});
const haber = (rol: RolDeCuenta, monto: number, extra: Partial<LineaPlanificada> = {}): LineaPlanificada => ({
  rol,
  debe: 0,
  haber: monto,
  ...extra,
});

/** Un ingreso que no es especie: gasto, o provisión más gasto si cancela una (C2). */
function lineasDeIngreso(linea: LineaDeEventoDePlanilla, politicas: Politicas): LineaPlanificada[] {
  const { monto, tercero } = { monto: linea.montoCentavos, tercero: linea.terceroId };
  if (linea.contraProvisionCentavos === 0 && linea.excesoCentavos === 0) {
    return [gastoDe(linea, { monto, lado: 'debe', politicas })];
  }
  const lineas: LineaPlanificada[] = [];
  const rol = rolDeLaProvisionQueCancela(linea.naturaleza);
  if (linea.contraProvisionCentavos > 0) lineas.push(debe(rol, linea.contraProvisionCentavos, { terceroId: tercero }));
  if (linea.excesoCentavos > 0) lineas.push(gastoDe(linea, { monto: linea.excesoCentavos, lado: 'debe', politicas }));
  return lineas;
}

/** La provisión que paga cada naturaleza: vacaciones gozadas o compensadas, aguinaldo, Bono 14 o indemnización. */
function rolDeLaProvisionQueCancela(naturaleza: string): RolDeCuenta {
  if (naturaleza === 'vacaciones_gozadas' || naturaleza === 'vacaciones_compensadas') return 'provision_vacaciones';
  return `provision_${naturaleza}` as RolDeCuenta;
}

/** La especie se devenga como gasto y se acredita a lo entregado, no a sueldos por pagar (B1). */
function lineasDeEspecie(linea: LineaDeEventoDePlanilla, politicas: Politicas): LineaPlanificada[] {
  if (linea.naturaleza === 'ventaja_economica' && !politicas.asientaVentajaEconomica) return [];
  const monto = linea.montoCentavos;
  return [gastoDe(linea, { monto, lado: 'debe', politicas }), haber('especie_entregada_al_personal', monto)];
}

/** La deuda con el patrono se cobra al rol que la cargó (el faltante del custodio); sin ese enlace, a las cuentas por cobrar. */
const lineaDeLaDeuda = ({ montoCentavos, terceroId }: LineaDeEventoDePlanilla): LineaPlanificada =>
  haber('prestamos_y_deudas_de_empleados', montoCentavos, {
    terceroId,
    alternativa: { rol: 'cuentas_por_cobrar_a_empleados' },
  });

function lineasDeDescuento(linea: LineaDeEventoDePlanilla): LineaPlanificada[] {
  const monto = linea.montoCentavos;
  const cuota = CUOTA_DE[linea.naturaleza];
  if (cuota !== undefined) return [haber('cuotas_de_seguridad_social_por_pagar', monto, { llave: cuota })];
  if (linea.naturaleza === 'isr') return [haber('isr_de_asalariados_por_pagar', monto)];
  if (linea.naturaleza === 'anticipo')
    return [haber('cuentas_por_cobrar_a_empleados', monto, { terceroId: linea.terceroId })];
  if (linea.naturaleza === 'deuda_con_el_patrono') return [lineaDeLaDeuda(linea)];
  if (linea.naturaleza === 'ajuste_de_neto')
    return [haber('ajustes_de_neto_de_planilla', monto, { llave: linea.conceptoId })];
  const { beneficiarioTerceroId: terceroId, descripcion, reserva } = linea;
  return [haber('retenciones_a_terceros_por_pagar', monto, { terceroId, descripcion, reserva })];
}

function lineasDeProvision(linea: LineaDeEventoDePlanilla, politicas: Politicas): LineaPlanificada[] {
  const monto = linea.montoCentavos;
  if (linea.naturaleza === 'provision_cuotas_omitidas') {
    const noDeducible = debe('gasto_no_deducible_de_planilla', monto, {
      alternativa: { rol: 'perdidas_no_deducibles' },
    });
    return [noDeducible, haber('provision_cuotas_omitidas', monto)];
  }
  if (!politicas.registraProvisiones) return [];
  const rol = linea.naturaleza as RolDeCuenta;
  return [gastoDe(linea, { monto, lado: 'debe', politicas }), haber(rol, monto, { terceroId: linea.terceroId })];
}

function lineasDeAporte(linea: LineaDeEventoDePlanilla, politicas: Politicas): LineaPlanificada[] {
  const monto = linea.montoCentavos;
  const cuota = CUOTA_DE[linea.naturaleza] ?? 'patronal';
  return [
    gastoDe(linea, { monto, lado: 'debe', politicas }),
    haber('cuotas_de_seguridad_social_por_pagar', monto, { llave: cuota }),
  ];
}

const ESPECIES = new Set(['especie_alimentos_campo', 'ventaja_economica']);

/** Las líneas contables de una línea de la planilla, según su tipo y naturaleza (§9.3). */
export function lineasDeUnaLinea(linea: LineaDeEventoDePlanilla, politicas: Politicas): LineaPlanificada[] {
  if (NATURALEZAS_DEL_DESCUENTO_DE_ORIGEN.has(linea.naturaleza)) return lineasDelDescuentoDeOrigen(linea);
  if (linea.naturaleza === 'igss_laboral_asumida') return lineasDeLaCuotaAsumida(linea);
  if (linea.tipo === 'descuento') return lineasDeDescuento(linea);
  if (linea.tipo === 'aporte_patronal') return lineasDeAporte(linea, politicas);
  if (linea.tipo === 'provision') return lineasDeProvision(linea, politicas);
  return ESPECIES.has(linea.naturaleza) ? lineasDeEspecie(linea, politicas) : lineasDeIngreso(linea, politicas);
}

/** Lo que el finiquito libera de una provisión: baja la provisión y reduce el gasto, o va a la recuperación si era producción. */
export function lineasDeLiberacion(liberacion: LiberacionEnElEvento, politicas: Politicas): LineaPlanificada[] {
  const monto = liberacion.montoCentavos;
  const provision = debe(rolDeProvision(liberacion.tipo), monto, { terceroId: liberacion.terceroId });
  if (liberacion.destino !== 'produccion') {
    return [provision, gastoDe(liberacion, { monto, lado: 'haber', politicas })];
  }
  if (liberacion.moduloDeRubro !== null && politicas.liberacionEnProduccion === 'por_asignar') {
    return [provision, haber('mano_de_obra_por_asignar', monto, { llave: liberacion.localidadId })];
  }
  const alternativa = { rol: ROL_DEL_GASTO.produccion, llave: liberacion.conceptoId };
  return [provision, haber('recuperacion_de_provisiones_laborales', monto, { alternativa })];
}

/** Lo que se debe a cada persona: el neto de los recibos, acreedor en sueldos por pagar. */
export const lineasDeNetos = (netos: Aprobada['netos']): LineaPlanificada[] =>
  netos.map(({ terceroId, netoCentavos }) => haber('sueldos_por_pagar', netoCentavos, { terceroId }));
