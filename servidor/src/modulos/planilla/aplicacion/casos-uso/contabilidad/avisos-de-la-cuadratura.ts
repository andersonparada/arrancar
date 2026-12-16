import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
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
 * cargo: se avisa cuántos tienen más de un año de servicio, cuánto suma su saldo y que se revise el goce (CT art. 130).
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
  const suma = sinCargos.reduce((total, { saldoCentavos }) => total + saldoCentavos, 0);
  const quienes = sinCargos.length === 1 ? '1 trabajador tiene' : `${sinCargos.length} trabajadores tienen`;
  return [
    `Provisión de vacaciones sin cargos: ${quienes} más de un año de servicio sin goce registrado y su provisión suma Q ${deCentavos(suma)}. Revise el goce (CT art. 130) o registre la novedad; el contador debe ajustarla al cierre.`,
  ];
}

/** La indemnización que un finiquito dejó viva por su causa: el contador la resuelve en el ajuste del cierre. */
export function avisosDeIndemnizacionRetenida(
  saldos: readonly SaldoDeProvision[],
  datos: { fecha: string; nombres: ReadonlyMap<string, string> },
): string[] {
  return saldos
    .filter(
      (saldo) =>
        saldo.tipo === 'indemnizacion' &&
        saldo.saldoCentavos > 0 &&
        saldo.conFiniquito &&
        saldo.fechaDeFin !== null &&
        saldo.fechaDeFin <= datos.fecha,
    )
    .map((saldo) => {
      const causa = NOMBRE_DE_LA_CAUSA[saldo.causaDeFin ?? 'otra'] ?? 'causa desconocida';
      const nombre = datos.nombres.get(saldo.terceroId) ?? 'una persona';
      return `Provisión de indemnización de ${nombre} retenida: causa ${causa}. El contador la resuelve en el ajuste del cierre.`;
    });
}

/** Con el registro apagado, lo que quedó provisionado antes del cambio sigue en el balance hasta que el contador lo revierta. */
export function avisoDeSaldosPorRevertir(saldos: readonly SaldoDeProvision[], registrarProvisiones: boolean): string[] {
  if (registrarProvisiones || saldos.every(({ saldoCentavos }) => saldoCentavos === 0)) return [];
  return ['Quedan saldos de provisión; el contador debe revertirlos, porque las provisiones ya no se registran.'];
}

/** El cambio de `registrar_provisiones` fuera del inicio del ejercicio se advierte sin bloquear: el ISR es anual. */
export function avisoDeCambioFueraDelEjercicio(vigencias: readonly VigenciaDeProvisiones[], fecha: string): string[] {
  const anio = fecha.slice(0, 4);
  return vigencias
    .filter(({ rigeDesde }) => rigeDesde.startsWith(anio) && rigeDesde !== `${anio}-01-01` && rigeDesde <= fecha)
    .map(
      ({ rigeDesde, registrar }) =>
        `Desde el ${rigeDesde} las provisiones ${registrar ? 'se registran' : 'dejaron de registrarse'}: el cambio no cae al inicio del ejercicio y el ISR es anual; revíselo con el contador.`,
    );
}
