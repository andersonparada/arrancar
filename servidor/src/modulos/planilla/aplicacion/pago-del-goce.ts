import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import { aEntero, esMenor } from '../dominio/calculo/fraccion.js';
import { minimoDiarioDeVacaciones, type CondicionDelPiso } from '../dominio/calculo/finiquito/piso-de-vacaciones.js';
import type { ActividadDeSalarioMinimo } from '../dominio/salario-minimo.js';
import type { AvisoDelGoce } from '../dominio/vacaciones/avisos-del-goce.js';
import type { DiarioDelGoce, FechaDelGoce } from '../dominio/vacaciones/diario-del-goce.js';
import type { PagoDelGoceDto } from './dto/goce.dto.js';
import type { LectorDeCifras } from './lector-de-cifras.js';
import { MinimosPorFecha } from './minimos-por-fecha.js';

export interface PedidoDePisos {
  fechas: readonly string[];
  condicion: CondicionDelPiso;
  actividad: ActividadDeSalarioMinimo;
  departamento: string | null;
}

/** El mínimo diario de cada fecha del goce: si cruza el 1 de enero son dos. */
export async function pisosPorFecha(
  cifras: Pick<LectorDeCifras, 'salarioMinimo' | 'circunscripcionDe'>,
  { fechas, condicion, actividad, departamento }: PedidoDePisos,
): Promise<FechaDelGoce[]> {
  const minimos = new MinimosPorFecha(cifras);
  const conPiso: FechaDelGoce[] = [];
  for (const fecha of fechas) {
    const minimo = await minimos.de({ actividad, departamento, fecha });
    conPiso.push({ fecha, piso: minimo && minimoDiarioDeVacaciones(condicion, minimo) });
  }
  return conPiso;
}

export function pagoDto(diario: DiarioDelGoce): PagoDelGoceDto {
  return {
    ventanaDesde: diario.ventana.desde,
    ventanaHasta: diario.ventana.hasta,
    metodo: diario.metodo,
    tramos: diario.tramos.map(({ diario: salario, ...tramo }) => ({
      ...tramo,
      salarioDiario: deCentavos(aEntero(salario)),
    })),
    total: deCentavos(diario.total),
    salarioVigente: diario.vigente && deCentavos(aEntero(diario.vigente)),
  };
}

/** Lo que conviene mirar del dinero; solo se le dice a quien ve montos. */
export function avisosDelDiario({ tramos, vigente, sinHistorial, avisosDeComision }: DiarioDelGoce): AvisoDelGoce[] {
  const avisos: AvisoDelGoce[] = [...avisosDeComision];
  if (sinHistorial) avisos.push({ codigo: 'diario_sin_historial', detalle: null });
  if (vigente !== null && tramos.some(({ diario }) => esMenor(diario, vigente))) {
    avisos.push({ codigo: 'diario_menor_que_vigente', detalle: deCentavos(aEntero(vigente)) });
  }
  if (tramos.some(({ subidoAlMinimo }) => subidoAlMinimo)) {
    avisos.push({ codigo: 'diario_subido_al_minimo', detalle: null });
  }
  return avisos;
}
