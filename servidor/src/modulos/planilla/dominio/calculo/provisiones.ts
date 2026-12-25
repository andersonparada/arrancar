import type { ContextoDeCalculo } from './contexto.js';
import { porcentajeDe } from './dinero.js';
import { aEntero, fraccion } from './fraccion.js';
import { lineaDe } from './lineas.js';
import type { BasesDelRecibo, LineaCalculada } from './salida.js';

/** Aguinaldo y bono 14: una doceava parte de la base (Decretos 76-78 y 42-92). */
const DOCEAVA = fraccion(1, 12);
/** Vacaciones: 15 días de cada 360 (CT art. 130). */
const VACACIONES = fraccion(15, 360);

/** Cien por ciento en centésimas: 20.83 % es 2083. */
const CIEN_POR_CIENTO = 10_000;

/**
 * El porcentaje sobre el salario que se provisiona, en centésimas: aguinaldo, bono 14, vacaciones y, si la empresa la
 * reserva, la indemnización con su cifra vigente.
 */
export function centesimasProvisionadas(indemnizacionPct: string | null): number {
  const deLey = 2 * proporcion(CIEN_POR_CIENTO * 100, DOCEAVA) + proporcion(CIEN_POR_CIENTO * 100, VACACIONES);
  return Math.round(deLey / 100 + Number(indemnizacionPct ?? 0) * 100);
}

function provision(
  contexto: ContextoDeCalculo,
  clave: string,
  calculo: { monto: number; base: number },
): LineaCalculada | null {
  const { monto, base } = calculo;
  if (monto <= 0) return null;
  return lineaDe(contexto.conceptoDeSistema(clave), { monto, origen: 'sistema', base });
}

/** La indemnización se provisiona con la política fiscal y, en contratos a plazo, solo si la empresa lo pide (B4, P-33 c). */
function provisionaIndemnizacion({ entrada }: ContextoDeCalculo): boolean {
  const { configuracion, trabajador } = entrada;
  if (configuracion.indemnizacion !== 'fiscal') return false;
  return trabajador.tipoDeContrato === 'indefinido' || configuracion.indemnizacionEnContratosAPlazo;
}

const proporcion = (base: number, parte: ReturnType<typeof fraccion>): number =>
  aEntero(fraccion(BigInt(base) * parte.num, parte.den));

/**
 * Las provisiones del recibo (§3.9, paso 8): aguinaldo y bono 14 (1/12 de la base ordinaria), vacaciones (15/360 de su
 * base) e indemnización según la empresa. Son de todos, estén o no afiliados (D3).
 */
export function calcularProvisiones(contexto: ContextoDeCalculo, bases: BasesDelRecibo): LineaCalculada[] {
  const { parametros } = contexto.entrada;
  const aguinaldo = proporcion(bases.ordinaria, DOCEAVA);
  const indemnizacion = provisionaIndemnizacion(contexto)
    ? porcentajeDe(bases.indemnizacion, parametros.provisionIndemnizacionFiscalPct)
    : 0;
  return [
    provision(contexto, 'provision_aguinaldo', { monto: aguinaldo, base: bases.ordinaria }),
    provision(contexto, 'provision_bono_14', { monto: aguinaldo, base: bases.ordinaria }),
    provision(contexto, 'provision_vacaciones', {
      monto: proporcion(bases.vacaciones, VACACIONES),
      base: bases.vacaciones,
    }),
    provision(contexto, 'provision_indemnizacion', { monto: indemnizacion, base: bases.indemnizacion }),
  ].filter((linea): linea is LineaCalculada => linea !== null);
}
