import type { Jornada, TipoDePago, UnidadDelSalario } from '../../datos-de-puesto.js';
import { sumarDias } from '../../periodos-de-planilla.js';
import type { ActividadDeSalarioMinimo } from '../../salario-minimo.js';
import { crearContexto, type ContextoDeCalculo } from '../contexto.js';
import { cuentaDelAsuetoDeComision } from '../cuenta-del-asueto-de-comision.js';
import type { ConceptoDeCalculo, ConfiguracionDeCalculo, EntradaDeCalculo, TramoDeCalculo } from '../entrada.js';
import { cubre, type ComisionGanada, type HistoriaDeComisiones } from '../periodo-ganado.js';
import type { AvisoDeRecibo } from '../salida.js';
import { NADA_PAGADO } from '../ya-pagado.js';

/** De la relación que termina, lo que la cuenta del asueto necesita. */
export interface RelacionDelAsueto {
  fechaDeInicio: string;
  fechaDeFin: string;
  actividad: ActividadDeSalarioMinimo;
  jornada?: Jornada;
  horasSemanales?: string | null;
  condiciones: readonly {
    vigenteDesde: string;
    tipoDePago: TipoDePago;
    unidadDelSalario: UnidadDelSalario | null;
    salarioBase: number | null;
  }[];
}

interface DatosDelContexto {
  configuracion: ConfiguracionDeCalculo;
  historia: HistoriaDeComisiones;
  fechaAncla: string;
  catalogo: readonly ConceptoDeCalculo[];
}

/** Cada condición hasta la víspera de la siguiente; la última, hasta el fin. */
const tramosDe = ({
  condiciones,
  fechaDeFin,
  actividad,
  jornada = 'diurna',
  horasSemanales = null,
}: RelacionDelAsueto): TramoDeCalculo[] =>
  condiciones.map(({ vigenteDesde, ...condicion }, i) => {
    const siguiente = condiciones[i + 1];
    const hasta = siguiente ? sumarDias(siguiente.vigenteDesde, -1) : fechaDeFin;
    const completa = { ...condicion, actividad, jornada, horasSemanales };
    return { desde: vigenteDesde, hasta, condicion: completa, asignados: [] };
  });

/**
 * El finiquito como lo ve la cuenta del asueto: su «planilla» es el día de fin, así que corta ahí y solo mira los asuetos
 * de las comisiones anotadas en él. La cuenta no lee nada más de la entrada que lo que aquí se le da.
 */
export function contextoDelFiniquito(relacion: RelacionDelAsueto, datos: DatosDelContexto): ContextoDeCalculo {
  const { configuracion, historia, fechaAncla, catalogo } = datos;
  const { fechaDeInicio, fechaDeFin } = relacion;
  const entrada = {
    periodo: { desde: fechaDeFin, hasta: fechaDeFin },
    periodicidad: 'mensual',
    fechaAncla,
    tramos: tramosDe(relacion),
    conceptos: catalogo,
    novedades: [],
    novedadesPrevias: [],
    condicionesDeOtrasFechas: [],
    yaPagado: NADA_PAGADO,
    asuetos: [],
    trabajador: { inicioDeLaRelacion: fechaDeInicio, finDeLaRelacion: fechaDeFin },
    configuracion,
    parametros: { recargoHoraExtraPct: '0' },
    historiaDeComisiones: { ...historia, condiciones: [] },
  } as unknown as EntradaDeCalculo;
  return crearContexto(entrada);
}

const cubiertoPor = (comisiones: readonly ComisionGanada[], fecha: string, inicio: string): boolean =>
  comisiones.some(({ periodo }) => cubre(periodo, fecha, inicio));

/** Los asuetos de comisiones ya aprobadas que no se pagaron: se dicen, no se suman solos. */
function pendientes(contexto: ContextoDeCalculo, anotadas: readonly ComisionGanada[]): string[] {
  const historia = contexto.entrada.historiaDeComisiones!;
  const entrada = { ...contexto.entrada, historiaDeComisiones: { ...historia, comisiones: [] } };
  const inicio = entrada.trabajador.inicioDeLaRelacion;
  return cuentaDelAsuetoDeComision({ ...contexto, entrada }, historia.comisiones)
    .pagos.map(({ fecha }) => fecha)
    .filter((fecha) => !cubiertoPor(anotadas, fecha, inicio));
}

/** Con la opción apagada, quien además tiene salario se queda sin el asueto de estas comisiones: se avisa. */
function sinPagar(contexto: ContextoDeCalculo, anotadas: readonly ComisionGanada[]): boolean {
  const { tramos, configuracion, historiaDeComisiones, trabajador, periodo } = contexto.entrada;
  if (configuracion.asuetoDeComisionConSueldo) return false;
  if (tramos.every(({ condicion }) => condicion.tipoDePago === 'comision')) return false;
  return historiaDeComisiones!.asuetos.some(
    ({ fecha }) => fecha <= periodo.hasta && cubiertoPor(anotadas, fecha, trabajador.inicioDeLaRelacion),
  );
}

/** Lo que hay que decir del asueto de las comisiones en un finiquito (PL-COM-d). */
export function avisosDelAsuetoDelFiniquito(
  contexto: ContextoDeCalculo,
  anotadas: readonly ComisionGanada[],
): AvisoDeRecibo[] {
  const avisos = [...cuentaDelAsuetoDeComision(contexto, anotadas).avisos];
  if (sinPagar(contexto, anotadas)) avisos.push({ codigo: 'comision_sin_asueto', detalle: null });
  const fechas = pendientes(contexto, anotadas);
  if (fechas.length > 0) avisos.push({ codigo: 'comision_asueto_pendiente', detalle: fechas.join(',') });
  return avisos;
}
