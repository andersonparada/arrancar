import type { SaldoDeProvision, VigenciaDeProvisiones } from '../../puertos/puertos-de-provisiones.js';

const NOMBRE_DE_LA_CAUSA: Readonly<Record<string, string>> = {
  renuncia: 'renuncia',
  despido_justificado: 'despido justificado',
  despido_injustificado: 'despido sin causa justificada',
  mutuo_acuerdo: 'mutuo acuerdo',
  fin_de_plazo_u_obra: 'fin de plazo u obra que forma cadena de antigüedad',
  fallecimiento: 'fallecimiento',
  otra: 'causa desconocida',
};

const haceUnAnio = (fecha: string): string => `${Number(fecha.slice(0, 4)) - 1}${fecha.slice(4)}`;

/**
 * Mientras no entre la novedad de goce (B3) los trabajadores mensuales acumulan la provisión de vacaciones sin ningún
 * cargo: se avisa cuántos tienen más de un año de servicio y que se revise el goce (CT art. 130). Sin montos: el operador del
 * mediador no trae `planilla.montos.ver` (§29 b).
 */
export function avisoDeVacacionesSinCargos(saldos: readonly SaldoDeProvision[], fecha: string): string[] {
  const sinCargos = saldos.filter(
    (saldo) =>
      saldo.tipo === 'vacaciones' &&
      saldo.saldoCentavos > 0 &&
      !saldo.conCargos &&
      saldo.antiguedadDesde <= haceUnAnio(fecha),
  );
  if (sinCargos.length === 0) return [];
  const quienes = sinCargos.length === 1 ? '1 trabajador tiene' : `${sinCargos.length} trabajadores tienen`;
  return [
    `Provisión de vacaciones sin cargos: ${quienes} más de un año de servicio sin goce registrado. Revise el goce (CT art. 130) o registre la novedad; el contador debe ajustarla al cierre.`,
  ];
}

const esIndemnizacionRetenida = (saldo: SaldoDeProvision, fecha: string): boolean =>
  saldo.tipo === 'indemnizacion' &&
  saldo.saldoCentavos > 0 &&
  saldo.conFiniquito &&
  saldo.fechaDeFin !== null &&
  saldo.fechaDeFin <= fecha;

function avisoConNombre(nombre: string, causaDeFin: string | null): string {
  const causa = NOMBRE_DE_LA_CAUSA[causaDeFin ?? 'otra'] ?? 'causa desconocida';
  return `Provisión de indemnización de ${nombre} retenida: causa ${causa}. El contador la resuelve en el ajuste del cierre.`;
}

/** Sin persona ni causa: solo cuántas son y dónde se resuelven. */
function avisoSinNombres(cantidad: number): string[] {
  if (cantidad === 0) return [];
  const cuantas = cantidad === 1 ? '1 relación terminada' : `${cantidad} relaciones terminadas`;
  return [
    `Provisión de indemnización retenida de ${cuantas}. El contador la resuelve en el ajuste del cierre; de quién es se ve en Planilla, en Trabajadores.`,
  ];
}

/**
 * La indemnización que un finiquito dejó viva por su causa: el contador la resuelve en el ajuste del cierre. Solo se
 * nombra a quien está en `nombres`, que trae las fichas que quien pregunta puede ver.
 */
export function avisosDeIndemnizacionRetenida(
  saldos: readonly SaldoDeProvision[],
  datos: { fecha: string; nombres: ReadonlyMap<string, string> },
): string[] {
  const retenidas = saldos.filter((saldo) => esIndemnizacionRetenida(saldo, datos.fecha));
  const conNombre = retenidas.flatMap(({ terceroId, causaDeFin }) => {
    const nombre = datos.nombres.get(terceroId);
    return nombre === undefined ? [] : [avisoConNombre(nombre, causaDeFin)];
  });
  return [...conNombre, ...avisoSinNombres(retenidas.length - conNombre.length)];
}

/** Lo que dice la revisión del cierre mientras el mayor conserve saldo de provisiones que ya no se registran. */
export const AVISO_DE_SALDOS_POR_REVERTIR =
  'Quedan saldos de provisión en la contabilidad; el contador debe revertirlos, porque las provisiones ya no se registran.';

/** Con el registro apagado Planilla ya no informa las provisiones: hay saldos por revertir si todavía había alguno registrado. */
export const haySaldosPorRevertir = (saldos: readonly SaldoDeProvision[], registrarProvisiones: boolean): boolean =>
  !registrarProvisiones && saldos.some(({ saldoCentavos }) => saldoCentavos !== 0);

const DESCRIPCION_DEL_CAMBIO: Record<VigenciaDeProvisiones['variable'], (activo: boolean) => string> = {
  registrar_provisiones: (registrar) => `las provisiones ${registrar ? 'se registran' : 'dejaron de registrarse'}`,
  separar_no_deducibles: (separar) =>
    `el gasto de quien no cotiza al IGSS ${separar ? 'se separa como no deducible' : 'dejó de separarse'}`,
};

/** Un cambio contable fuera del inicio del ejercicio se advierte sin bloquear: el ISR es anual. */
export function avisoDeCambioFueraDelEjercicio(vigencias: readonly VigenciaDeProvisiones[], fecha: string): string[] {
  const anio = fecha.slice(0, 4);
  return vigencias
    .filter(({ rigeDesde }) => rigeDesde.startsWith(anio) && rigeDesde !== `${anio}-01-01` && rigeDesde <= fecha)
    .map(
      ({ variable, rigeDesde, registrar }) =>
        `Desde el ${rigeDesde} ${DESCRIPCION_DEL_CAMBIO[variable](registrar)}: el cambio no cae al inicio del ejercicio y el ISR es anual; revíselo con el contador.`,
    );
}

/** Lo retenido a terceros sin saber a quién se entrega: el auxiliar por beneficiario queda incompleto (CT arts. 96 y 97). */
export function avisoDeRetencionesSinBeneficiario(cantidad: number): string[] {
  if (cantidad === 0) return [];
  const lineas = cantidad === 1 ? '1 línea' : `${cantidad} líneas`;
  return [
    `Retención sin beneficiario: ${lineas} de retenciones a terceros no dicen a quién se entregan. Complete el beneficiario del descuento para que el auxiliar muestre cuánto se le debe a cada uno.`,
  ];
}

/**
 * El sueldo ya cargó esos días como gasto, pero la provisión de vacaciones sigue como si se debieran: que el contador lo
 * sepa y no la corrija a mano (se ajusta sola cuando Planilla lleve ese cargo).
 */
export function avisoDeVacacionesConSuSueldo({ personas, dias }: { personas: number; dias: number }): string[] {
  if (personas === 0) return [];
  const quienes = personas === 1 ? '1 trabajador' : `${personas} trabajadores`;
  return [
    `Vacaciones gozadas «con su sueldo»: ${quienes}, ${dias} días hábiles que todavía no se cargan a la provisión de vacaciones. La provisión se ve mayor de lo que se debe; no la corrija a mano.`,
  ];
}
