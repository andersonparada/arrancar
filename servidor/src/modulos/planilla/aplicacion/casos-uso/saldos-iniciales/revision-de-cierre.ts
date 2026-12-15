import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type {
  CifraDelCuadre,
  HallazgoDeCierre,
  RevisionDeCierreDeModulo,
} from '../../../../core/contratos/empresas.contratos.js';
import type { SaldoInicialDto, TrabajadorParaSaldo } from '../../dto/saldo-inicial.dto.js';

/** Cuántas personas sin saldo se nombran, una por aviso: el tope de cifras y avisos de Empresas es modesto. */
const PERSONAS_NOMBRADAS = 20;

const fechaLegible = (fecha: string): string => fecha.split('-').reverse().join('/');

const plural = (cantidad: number, singular: string, pluralDe: string): string =>
  `${cantidad} ${cantidad === 1 ? singular : pluralDe}`;

const sumar = (saldos: readonly SaldoInicialDto[], campo: keyof SaldoInicialDto): number =>
  saldos.reduce((total, saldo) => total + aCentavos(String(saldo[campo])), 0);

const monto = (clave: string, etiqueta: string, centavos: number): CifraDelCuadre => ({
  clave,
  etiqueta,
  tipo: 'monto',
  valor: deCentavos(centavos),
  registro: null,
});

/** Una persona vigente al corte sin saldo inicial: probablemente se olvidó, pero no impide cerrar. */
function sinSaldo(personas: readonly TrabajadorParaSaldo[], corte: string): HallazgoDeCierre[] {
  if (personas.length === 0) return [];
  const nombradas = personas.slice(0, PERSONAS_NOMBRADAS).map((persona) => ({
    codigo: 'trabajador_sin_saldo_inicial',
    nivel: 'aviso' as const,
    mensaje: `${persona.nombre} (${persona.codigo}) ya trabajaba al ${fechaLegible(corte)} y no tiene saldo inicial de planilla: sin él, su finiquito no sabrá lo acumulado antes del sistema.`,
    registro: { id: persona.id, nombre: persona.nombre },
  }));
  const resto = personas.length - nombradas.length;
  if (resto <= 0) return nombradas;
  const mensaje = `${plural(resto, 'persona más', 'personas más')} sin saldo inicial de planilla.`;
  return [...nombradas, { codigo: 'trabajadores_sin_saldo_inicial', nivel: 'aviso', mensaje, registro: null }];
}

function cifras(saldos: readonly SaldoInicialDto[]): CifraDelCuadre[] {
  return [
    { clave: 'saldos', etiqueta: 'Saldos iniciales', tipo: 'cantidad', valor: String(saldos.length), registro: null },
    monto('provision_aguinaldo', 'Provisión de aguinaldo', sumar(saldos, 'provisionAguinaldo')),
    monto('provision_bono_14', 'Provisión de Bono 14', sumar(saldos, 'provisionBono14')),
    monto('provision_vacaciones', 'Provisión de vacaciones', sumar(saldos, 'provisionVacaciones')),
    monto('provision_indemnizacion', 'Provisión de indemnización', sumar(saldos, 'provisionIndemnizacion')),
    monto('isr_retenido_en_el_anio', 'ISR retenido en el año', sumar(saldos, 'isrRetenidoEnElAnio')),
  ];
}

/**
 * Lo que Planilla dice al cerrar la carga inicial (EM-2): cuántas relaciones llevan saldo, las provisiones al corte (que
 * Contabilidad recibe como saldos de auxiliares) y quién lo olvidó. Todos son avisos: nunca pide motivo.
 */
export function revisionDeCierreDePlanilla(
  saldos: readonly SaldoInicialDto[],
  sinSaldoInicial: readonly TrabajadorParaSaldo[],
  corte: string,
): RevisionDeCierreDeModulo {
  return {
    nombreDelModulo: 'Planilla',
    resumen: `${plural(saldos.length, 'saldo inicial de planilla', 'saldos iniciales de planilla')} al ${fechaLegible(corte)}`,
    ruta: '/planilla/saldos-iniciales',
    hallazgos: sinSaldo(sinSaldoInicial, corte),
    cifras: cifras(saldos),
  };
}
