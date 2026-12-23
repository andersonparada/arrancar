import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { avisosDelMes, avisosDeRectificacion } from '../../../dominio/retenciones/avisos-del-mes.js';
import { PeriodoDeAplicacionDeclarado } from '../../../dominio/retenciones/errores-de-retenciones.js';
import {
  destinosDeIva,
  eleccionDe,
  exigirSinEleccionEnElIsr,
  type DestinoDeUnaRetencion,
  type PeriodoEscogidoPorElUsuario,
} from '../../../dominio/retenciones/plan-de-la-constancia.js';
import type { RetencionRecibida } from '../../../dominio/retenciones/retencion-recibida.js';
import { motivoValido } from './ajustar-retencion.js';
import type { DependenciasDeRetenciones } from './dependencias-de-retenciones.js';
import { detallesDelMesDeclarado, mesesPorRevisar } from './detalles-del-mes-declarado.js';

/** El período de cada retención al amparar la constancia, y lo que el usuario debe saber. */
export interface PeriodosDeLaConstancia {
  /** Por id de retención. */
  periodos: Map<string, string>;
  /** El que propone la regla, por id de retención. */
  propuestos: Map<string, string>;
  avisos: string[];
  /** El motivo si alguna queda en un mes distinto del de su regla (queda en la auditoría `corregir`). */
  motivoManual: string | null;
}

type Dependencias = Pick<DependenciasDeRetenciones, 'control' | 'datosDeLaEmpresa' | 'mesDeAplicacion'>;

interface Datos {
  retenciones: readonly RetencionRecibida[];
  fecha: string;
  escogido: PeriodoEscogidoPorElUsuario;
}

const sinCambios = (retenciones: readonly RetencionRecibida[]): PeriodosDeLaConstancia => {
  const periodos = new Map(retenciones.map((r) => [r.id, r.periodoDeAplicacion]));
  return { periodos, propuestos: periodos, avisos: [], motivoManual: null };
};

async function ajustesDeLaEmpresa(dependencias: Dependencias, operador: Operador) {
  const reglas = await dependencias.mesDeAplicacion.paraEmpresa(operador);
  return { reglas, inicio: await dependencias.datosDeLaEmpresa.fechaDeInicio(operador) };
}

/**
 * Los períodos de aplicación al anotar una constancia (§3.5, LV-9): las de IVA, el mes que diga la opción de la empresa
 * o el que escoja el usuario (con motivo si no es el de la regla); las de ISR conservan el suyo. Un mes declarado no
 * cambia solo: sin elección se pregunta, aunque el control esté apagado.
 * @throws PeriodoDeAplicacionDeclarado, PeriodoDeAplicacionInvalido, MotivoDelAjusteObligatorio.
 */
export async function periodosDeLaConstancia(
  dependencias: Dependencias,
  operador: Operador,
  datos: Datos,
): Promise<PeriodosDeLaConstancia> {
  const { retenciones, fecha, escogido } = datos;
  if (retenciones.some((r) => r.impuesto === 'isr')) {
    exigirSinEleccionEnElIsr(escogido);
    return sinCambios(retenciones);
  }
  const { reglas, inicio } = await ajustesDeLaEmpresa(dependencias, operador);
  const destinos = destinosDeIva(retenciones, { fecha, escogido }, reglas);
  const fueraDeLaRegla = destinos.some((d) => d.periodo !== d.meses.deLaRegla);
  const motivoManual = fueraDeLaRegla ? motivoValido(escogido.motivo ?? '') : null;
  const declarados = await revisarLosMeses(dependencias.control, destinos, {
    inicio,
    elegido: eleccionDe(escogido) !== null,
  });
  return {
    periodos: new Map(destinos.map((d) => [d.retencion.id, d.periodo])),
    propuestos: new Map(destinos.map((d) => [d.retencion.id, d.meses.deLaRegla])),
    avisos: avisosDe(destinos, declarados),
    motivoManual,
  };
}

/**
 * Bloquea los meses de destino de menor a mayor (así dos constancias a la vez no se esperan en cruz).
 * @returns los declarados que se pueden rectificar.
 * @throws PeriodoDeAplicacionDeclarado con razón `elegir` (sin elección) o `reabrir` (con control).
 */
async function revisarLosMeses(
  control: Dependencias['control'],
  destinos: readonly DestinoDeUnaRetencion[],
  { inicio, elegido }: { inicio: string | null; elegido: boolean },
): Promise<Set<string>> {
  const declarados = new Set<string>();
  const meses = destinos.map((d) => d.periodo);
  for (const periodo of mesesPorRevisar(meses, inicio)) {
    const estado = await control.estadoDe(periodo, true);
    if (!estado.declarado) continue;
    if (!elegido || estado.bloquea) {
      const razon = elegido ? 'reabrir' : 'elegir';
      throw new PeriodoDeAplicacionDeclarado(
        periodo,
        await detallesDelMesDeclarado(control, destinos, { razon, inicio }),
      );
    }
    declarados.add(periodo);
  }
  return declarados;
}

function avisosDe(destinos: readonly DestinoDeUnaRetencion[], declarados: ReadonlySet<string>): string[] {
  const avisos = destinos.flatMap(({ retencion, meses, periodo }) => [
    ...(declarados.has(periodo) ? avisosDeRectificacion(periodo) : []),
    ...avisosDelMes(retencion, meses, periodo),
  ]);
  return [...new Set(avisos)];
}
