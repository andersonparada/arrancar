import type {
  CifraDelCuadre,
  HallazgoDeCierre,
  RevisionDeCierreDeModulo,
} from '../../../../core/contratos/empresas.contratos.js';
import type { TotalesDeProvisiones, TrabajadorParaSaldo } from '../../dto/saldo-inicial.dto.js';

/** Cuántas personas sin saldo se nombran, una por aviso: el tope de cifras y avisos de Empresas es modesto. */
const PERSONAS_NOMBRADAS = 20;

const fechaLegible = (fecha: string): string => fecha.split('-').reverse().join('/');

const plural = (cantidad: number, singular: string, pluralDe: string): string =>
  `${cantidad} ${cantidad === 1 ? singular : pluralDe}`;

const CONSECUENCIA = 'sin él fallan el aguinaldo, el Bono 14, las vacaciones, el finiquito y la proyección del ISR';

/** Una persona vigente al corte sin saldo inicial: probablemente se olvidó, pero no impide cerrar. */
function sinSaldo(personas: readonly TrabajadorParaSaldo[], total: number, corte: string): HallazgoDeCierre[] {
  if (total === 0) return [];
  const nombradas = personas.slice(0, PERSONAS_NOMBRADAS).map((persona) => ({
    codigo: 'trabajador_sin_saldo_inicial',
    nivel: 'aviso' as const,
    mensaje: `${persona.nombre} (${persona.codigo}) ya trabajaba al ${fechaLegible(corte)} y no tiene saldo inicial de planilla: ${CONSECUENCIA}.`,
    registro: { id: persona.id, nombre: persona.nombre },
  }));
  const resto = total - nombradas.length;
  if (resto <= 0) return nombradas;
  const mensaje = `${plural(resto, 'persona más', 'personas más')} sin saldo inicial de planilla: ${CONSECUENCIA}.`;
  return [...nombradas, { codigo: 'trabajadores_sin_saldo_inicial', nivel: 'aviso', mensaje, registro: null }];
}

/** Lo que la revisión cuenta de toda la empresa, vea o no el operador todos los lugares. */
export interface ConteoDeLaRevision {
  saldos: number;
  sinSaldo: number;
}

/** Todo lo que arma la revisión del cierre de Planilla. */
export interface DatosDeLaRevision {
  conteo: ConteoDeLaRevision;
  /** Las personas sin saldo que el operador ve, para nombrarlas. */
  visiblesSinSaldo: readonly TrabajadorParaSaldo[];
  /** Los avisos de coherencia ya redactados. */
  avisosDeCoherencia: readonly HallazgoDeCierre[];
  /** Solo si la empresa pidió `totales` en `planilla.carga_inicial.montos_en_revision`. */
  totales: TotalesDeProvisiones | null;
  corte: string;
}

const monto = (clave: string, etiqueta: string, valor: string): CifraDelCuadre => ({
  clave,
  etiqueta,
  tipo: 'monto',
  valor,
  registro: null,
});

/** La suma por tipo de provisión, nunca por persona ni el ISR (§29). */
function cifrasDeTotales(totales: TotalesDeProvisiones | null): CifraDelCuadre[] {
  if (!totales) return [];
  return [
    monto('total_provision_aguinaldo', 'Provisión de aguinaldo (total)', totales.aguinaldo),
    monto('total_provision_bono14', 'Provisión de Bono 14 (total)', totales.bono14),
    monto('total_provision_vacaciones', 'Provisión de vacaciones (total)', totales.vacaciones),
    monto('total_provision_indemnizacion', 'Provisión de indemnización (total)', totales.indemnizacion),
  ];
}

/**
 * Lo que Planilla dice al cerrar la carga inicial (EM-2): cuántas relaciones llevan saldo, quién lo olvidó y qué parece
 * incoherente. Todos son avisos: nunca pide motivo. **Por omisión no lleva dinero**: con `totales` suma las provisiones
 * por tipo, nunca por persona ni el ISR. Las personas se nombran solo si el operador las ve; el resto se cuenta.
 */
export function revisionDeCierreDePlanilla(datos: DatosDeLaRevision): RevisionDeCierreDeModulo {
  const { conteo, corte } = datos;
  return {
    nombreDelModulo: 'Planilla',
    resumen: `${plural(conteo.saldos, 'saldo inicial de planilla', 'saldos iniciales de planilla')} al ${fechaLegible(corte)}`,
    ruta: '/planilla/saldos-iniciales',
    hallazgos: [...sinSaldo(datos.visiblesSinSaldo, conteo.sinSaldo, corte), ...datos.avisosDeCoherencia],
    cifras: [
      { clave: 'saldos', etiqueta: 'Saldos iniciales', tipo: 'cantidad', valor: String(conteo.saldos), registro: null },
      ...cifrasDeTotales(datos.totales),
    ],
  };
}
