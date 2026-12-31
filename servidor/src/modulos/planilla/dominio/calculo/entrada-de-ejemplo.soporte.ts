import { CONCEPTOS_DE_LEY } from '../conceptos-de-ley.js';
import type { EscalonDeSuspension } from '../cifras.js';
import { NATURALEZAS } from '../naturalezas.js';
import { sumarDias } from '../periodos-de-planilla.js';
import type {
  ConceptoAsignado,
  ConceptoDeCalculo,
  CondicionDeCalculo,
  EntradaDeCalculo,
  NovedadDeCalculo,
  TramoDeCalculo,
} from './entrada.js';
import { calcularRecibo } from './motor.js';
import type { ReciboCalculado } from './salida.js';
import { NADA_PAGADO } from './ya-pagado.js';

/** El catálogo de una empresa recién sembrada: los conceptos de ley, con la clave de sistema como id. */
export const CATALOGO: ConceptoDeCalculo[] = CONCEPTOS_DE_LEY.map(({ claveDeSistema, datos }) => ({
  id: claveDeSistema,
  codigo: datos.codigo,
  nombre: datos.nombre,
  claveDeSistema,
  tipo: datos.tipo,
  naturaleza: datos.naturaleza,
  formaDeCalculo: datos.formaDeCalculo,
  valor: datos.valor,
  proporcional: datos.proporcional,
  baseDePorcentaje: datos.baseDePorcentaje,
  conceptosBaseIds: datos.conceptosBaseIds,
  formula: null,
  afectaciones: NATURALEZAS[datos.naturaleza].afectaciones,
  ordenEnRecibo: datos.ordenEnRecibo,
}));

export function conceptoDe(clave: string, cambios: Partial<ConceptoDeCalculo> = {}): ConceptoDeCalculo {
  const concepto = CATALOGO.find(({ id }) => id === clave);
  if (concepto === undefined) throw new Error(`No hay concepto ${clave}`);
  return { ...concepto, ...cambios };
}

export const asignadoDe = (
  clave: string,
  cambios: Partial<Omit<ConceptoAsignado, 'concepto'>> = {},
  concepto: Partial<ConceptoDeCalculo> = {},
): ConceptoAsignado => ({
  concepto: conceptoDe(clave, concepto),
  valor: null,
  cantidad: null,
  consentimientoEn: null,
  ...cambios,
});

/** Sueldo mensual de Q4,000.00, jornada diurna, actividad no agrícola. */
export const CONDICION_DE_SUELDO: CondicionDeCalculo = {
  tipoDePago: 'sueldo',
  jornada: 'diurna',
  horasSemanales: null,
  actividad: 'no_agricola',
  salarioBase: 400_000,
  unidadDelSalario: 'mes',
};

/** Jornal de Q110.00 por día. */
export const CONDICION_DE_JORNAL: CondicionDeCalculo = {
  ...CONDICION_DE_SUELDO,
  tipoDePago: 'jornal',
  salarioBase: 11_000,
  unidadDelSalario: 'dia',
};

export const tramoDe = (
  rango: { desde: string; hasta: string },
  condicion: CondicionDeCalculo,
  asignados: ConceptoAsignado[],
): TramoDeCalculo => ({ ...rango, condicion, asignados });

export const novedadDe = (cambios: Partial<NovedadDeCalculo> & { fecha: string }): NovedadDeCalculo => ({
  id: `nov-${cambios.fecha}-${cambios.clase ?? 'dias'}`,
  clase: 'dias',
  motivoDeAusencia: null,
  conceptoId: 'jornal',
  cantidad: '1.00',
  monto: null,
  ...cambios,
});

/** Un escalón de CT art. 67 con el 50 %; el de 2 meses exige pasar el mínimo (versión 2 de la semilla 2026). */
const escalon = (
  antiguedadMinimaMeses: number,
  mesesCubiertos: number,
  comparacion: EscalonDeSuspension['comparacion'] = 'mayor_o_igual',
): EscalonDeSuspension => ({
  id: `esc-${antiguedadMinimaMeses}`,
  antiguedadMinimaMeses,
  comparacion,
  mesesCubiertos,
  porcentaje: '50.0000',
  vigenteDesde: '2026-01-01',
  version: 1,
  fuente: 'prueba',
});

export const ESCALA_DE_PRUEBA = [escalon(2, 1, 'mayor'), escalon(6, 2), escalon(9, 3)];

const MARZO = { desde: '2026-03-01', hasta: '2026-03-31' };

/** Un mes de marzo con sueldo mensual, afiliado, empresa inscrita y las cifras de 2026; cada prueba cambia lo suyo. */
export function entradaDeEjemplo(cambios: Partial<EntradaDeCalculo> = {}): EntradaDeCalculo {
  const periodo = cambios.periodo ?? MARZO;
  return {
    periodo,
    periodicidad: 'mensual',
    fechaAncla: '2026-03-02',
    tramos: [tramoDe(periodo, CONDICION_DE_SUELDO, [asignadoDe('sueldo_ordinario')])],
    conceptos: CATALOGO,
    novedades: [],
    novedadesPrevias: [],
    condicionesDeOtrasFechas: [],
    asuetos: [],
    trabajador: {
      afiliadoIgss: true,
      numeroDeAfiliacion: '123456',
      sinDocumento: false,
      diasSinDocumentoPrevios: '0',
      inicioDeLaRelacion: '2025-01-01',
      finDeLaRelacion: null,
      antiguedadDesde: '2025-01-01',
      esMadre: false,
      tipoDeContrato: 'indefinido',
    },
    empresa: { estadoDeInscripcion: 'inscrita', aplicaIrtra: true, aplicaIntecap: true },
    parametros: {
      bonificacionIncentivoMensual: '250.00',
      igssLaboralPct: '4.8300',
      igssPatronalPct: '10.6700',
      irtraPct: '1.0000',
      intecapPct: '1.0000',
      recargoHoraExtraPct: '50.0000',
      provisionIndemnizacionFiscalPct: '8.3300',
      embargoAlimentosMaxPct: '50.0000',
      embargoComunMaxPct: '35.0000',
      embargoAdicionalConAlimentosPct: '10.0000',
      embargoTotalMaxConAlimentosPct: '50.0000',
    },
    configuracion: {
      diasPorMes: 30,
      septimoDiasDeLaSemana: 6,
      septimoConFalta: 'proporcional',
      comisionConSueldo: true,
      asuetoDeComisionConSueldo: false,
      asuetoEnSuspensionHastaElDia: 1,
      permisoConGoceAcredita: true,
      bonificacionJornadaParcial: 'completa',
      indemnizacion: 'fiscal',
      indemnizacionEnContratosAPlazo: false,
      cuotasOmitidas: 'revelar',
      diasSinDpiPorAnio: 30,
      embargos: { base: 'literal', combinacion: 'adicional', fueraDeLoPermitido: false },
      // Apagado: las pruebas de siempre dicen lo que Planilla calculaba sin complementos; las de complementos lo encienden.
      complementoAlMinimo: 'apagado',
      pisoDelJornal: true,
    },
    suspension: { escala: ESCALA_DE_PRUEBA, diasYaCubiertos: '0', inicioDeLaSuspension: null },
    minimoDiario: null,
    minimoMensual: null,
    localidadSinDepartamento: false,
    aplicadoEnElMes: new Map(),
    descuentos: [],
    yaPagado: NADA_PAGADO,
    complementaria: false,
    ...cambios,
  };
}

/** Una semana de trabajo de lunes a domingo (la ancla es el lunes 2 de marzo de 2026). */
export const SEMANA = { desde: '2026-03-02', hasta: '2026-03-08' };

/** Una entrada semanal de jornalero con las conceptos de oficio del jornal, el destajo y las horas extra. */
export function entradaDeJornalero(cambios: Partial<EntradaDeCalculo> = {}): EntradaDeCalculo {
  return entradaDeEjemplo({
    periodo: SEMANA,
    periodicidad: 'semanal',
    tramos: [
      tramoDe(SEMANA, CONDICION_DE_JORNAL, [
        asignadoDe('jornal'),
        asignadoDe('destajo', { valor: '35.00' }),
        asignadoDe('horas_extra', { valor: '18.3333' }),
      ]),
    ],
    ...cambios,
  });
}

/** Un día de jornal por cada fecha seguida, desde `desde`. */
export const diasDeJornal = (cuantos: number, desde = '2026-03-02'): NovedadDeCalculo[] =>
  Array.from({ length: cuantos }, (_, i) => novedadDe({ fecha: sumarDias(desde, i) }));

/** El recibo calculado; falla si el motor decidió que no hay recibo. */
export function reciboDe(entrada: EntradaDeCalculo): ReciboCalculado {
  const resultado = calcularRecibo(entrada);
  if (!resultado.hayRecibo) throw new Error(`No hubo recibo: ${resultado.aviso.codigo}`);
  return resultado.recibo;
}

/** El monto en centavos de la línea con ese código de concepto (0 si no la hay); suma las que se repiten. */
export const montoDe = (recibo: ReciboCalculado, codigo: string): number =>
  recibo.lineas.filter((linea) => linea.codigo === codigo).reduce((suma, linea) => suma + linea.monto, 0);

export const codigosDeAviso = (recibo: ReciboCalculado): string[] => recibo.avisos.map(({ codigo }) => codigo);
