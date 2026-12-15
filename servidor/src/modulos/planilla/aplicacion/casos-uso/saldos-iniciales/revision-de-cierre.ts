import type { HallazgoDeCierre, RevisionDeCierreDeModulo } from '../../../../core/contratos/empresas.contratos.js';
import type { TrabajadorParaSaldo } from '../../dto/saldo-inicial.dto.js';

/** Cuántas personas sin saldo se nombran, una por aviso: el tope de cifras y avisos de Empresas es modesto. */
const PERSONAS_NOMBRADAS = 20;

const fechaLegible = (fecha: string): string => fecha.split('-').reverse().join('/');

const plural = (cantidad: number, singular: string, pluralDe: string): string =>
  `${cantidad} ${cantidad === 1 ? singular : pluralDe}`;

/** Una persona vigente al corte sin saldo inicial: probablemente se olvidó, pero no impide cerrar. */
function sinSaldo(personas: readonly TrabajadorParaSaldo[], total: number, corte: string): HallazgoDeCierre[] {
  if (total === 0) return [];
  const nombradas = personas.slice(0, PERSONAS_NOMBRADAS).map((persona) => ({
    codigo: 'trabajador_sin_saldo_inicial',
    nivel: 'aviso' as const,
    mensaje: `${persona.nombre} (${persona.codigo}) ya trabajaba al ${fechaLegible(corte)} y no tiene saldo inicial de planilla: sin él, su finiquito no sabrá lo acumulado antes del sistema.`,
    registro: { id: persona.id, nombre: persona.nombre },
  }));
  const resto = total - nombradas.length;
  if (resto <= 0) return nombradas;
  const mensaje = `${plural(resto, 'persona más', 'personas más')} sin saldo inicial de planilla.`;
  return [...nombradas, { codigo: 'trabajadores_sin_saldo_inicial', nivel: 'aviso', mensaje, registro: null }];
}

/** Lo que la revisión cuenta de toda la empresa, vea o no el operador todos los lugares. */
export interface ConteoDeLaRevision {
  saldos: number;
  sinSaldo: number;
}

/**
 * Lo que Planilla dice al cerrar la carga inicial (EM-2): cuántas relaciones llevan saldo y quién lo olvidó. Todos son
 * avisos: nunca pide motivo. **No lleva cifras de dinero**: Empresas las guarda en sus cierres y las ve quien cierra sin
 * `planilla.montos.ver` (con una sola persona, la provisión revela su salario, S6); las provisiones llegan a Contabilidad
 * por PL-CT. Las personas se nombran solo si el operador las ve; el resto se cuenta sin nombres.
 */
export function revisionDeCierreDePlanilla(
  conteo: ConteoDeLaRevision,
  visiblesSinSaldo: readonly TrabajadorParaSaldo[],
  corte: string,
): RevisionDeCierreDeModulo {
  return {
    nombreDelModulo: 'Planilla',
    resumen: `${plural(conteo.saldos, 'saldo inicial de planilla', 'saldos iniciales de planilla')} al ${fechaLegible(corte)}`,
    ruta: '/planilla/saldos-iniciales',
    hallazgos: sinSaldo(visiblesSinSaldo, conteo.sinSaldo, corte),
    cifras: [
      { clave: 'saldos', etiqueta: 'Saldos iniciales', tipo: 'cantidad', valor: String(conteo.saldos), registro: null },
    ],
  };
}
