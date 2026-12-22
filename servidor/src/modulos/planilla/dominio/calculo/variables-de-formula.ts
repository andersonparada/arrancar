import { aEscalado, dividirRedondeando } from '../formula/escala.js';
import { antiguedadEnDias, diasDelRango } from './calendario-de-calculo.js';
import type { ContextoDeCalculo } from './contexto.js';
import { basesDe, devengadoParaCalculosDe } from './bases.js';
import { numeroDeTexto } from './dinero.js';
import type { DiasDelTramo } from './dias.js';
import { fraccion, por, sumaDe, type Fraccion } from './fraccion.js';
import type { LineaCalculada } from './salida.js';
import { salarioDiario, salarioHora } from './tarifas.js';
import { novedadesPagables } from './lineas-de-novedades.js';

/** Centavos a la escala de las fórmulas (quetzales con cuatro decimales). */
const deCentavos = (centavos: number): bigint => BigInt(centavos) * 100n;

/** Una cantidad con fracciones (días, horas) a la escala de las fórmulas. */
const deFraccion = (valor: Fraccion): bigint => dividirRedondeando(valor.num * 10_000n, valor.den);

function cantidadDeNovedades(contexto: ContextoDeCalculo, clase: string, soloExtra: boolean): Fraccion {
  const cantidades = novedadesPagables(contexto)
    .filter((novedad) => novedad.clase === clase)
    .filter(
      (novedad) =>
        !soloExtra || contexto.conceptoPorId.get(novedad.conceptoId ?? '')?.naturaleza === 'salario_extraordinario',
    )
    .map((novedad) => numeroDeTexto(novedad.cantidad ?? '0'));
  return sumaDe(cantidades);
}

/** Pasa a la escala de las fórmulas los centavos exactos de un salario (que pueden no saberse). */
const escalarSalario = (centavos: Fraccion | null): bigint | undefined =>
  centavos === null ? undefined : deFraccion(por(centavos, fraccion(100)));

/** Los datos de la persona: salario y sus equivalentes. Los que no se saben (destajo sin salario) no se ofrecen. */
function variablesDePersona(contexto: ContextoDeCalculo, dias: readonly DiasDelTramo[]): Map<string, bigint> {
  const variables = new Map<string, bigint>();
  const condicion = dias[dias.length - 1]?.tramo.condicion;
  if (condicion === undefined) return variables;
  const diario = salarioDiario(condicion, contexto.convencion);
  const datos: Array<[string, bigint | undefined]> = [
    ['salario_base', condicion.salarioBase === null ? undefined : deCentavos(condicion.salarioBase)],
    ['salario_diario', escalarSalario(diario)],
    ['salario_mensual', escalarSalario(diario && por(diario, fraccion(contexto.convencion.divisorMensual)))],
    ['salario_hora', escalarSalario(salarioHora(condicion, contexto.convencion))],
  ];
  for (const [nombre, valor] of datos) if (valor !== undefined) variables.set(nombre, valor);
  return variables;
}

const sumaDeDias = (dias: readonly DiasDelTramo[], campo: 'pagados' | 'laborados' | 'bajas'): Fraccion =>
  sumaDe(dias.map((tramo) => tramo[campo]));

/** Las variables que una fórmula puede nombrar (§3.3), a la escala de cuatro decimales. */
export function variablesDeFormula(
  contexto: ContextoDeCalculo,
  dias: readonly DiasDelTramo[],
  lineas: readonly LineaCalculada[],
): Map<string, bigint> {
  const { entrada } = contexto;
  const bases = basesDe(lineas);
  const variables = variablesDePersona(contexto, dias);
  variables.set('dias_del_periodo', BigInt(diasDelRango(entrada.periodo, contexto.convencion)) * 10_000n);
  variables.set('dias_pagados', deFraccion(sumaDeDias(dias, 'pagados')));
  variables.set('dias_laborados', deFraccion(sumaDeDias(dias, 'laborados')));
  variables.set('dias_de_ausencia', deFraccion(sumaDeDias(dias, 'bajas')));
  variables.set('horas_extra', deFraccion(cantidadDeNovedades(contexto, 'horas', true)));
  variables.set('unidades', deFraccion(cantidadDeNovedades(contexto, 'unidades', false)));
  variables.set('base_seguridad_social', deCentavos(bases.seguridadSocial));
  variables.set('base_ordinaria', deCentavos(bases.ordinaria));
  variables.set('devengado', deCentavos(devengadoParaCalculosDe(lineas)));
  variables.set(
    'antiguedad_en_dias',
    BigInt(antiguedadEnDias(entrada.trabajador.inicioDeLaRelacion, entrada.periodo.hasta)) * 10_000n,
  );
  variables.set('afiliado_igss', entrada.trabajador.afiliadoIgss ? 10_000n : 0n);
  return variables;
}

/** Las cifras de la ley que una fórmula puede nombrar como `param.*`; las que el cálculo no trae no se ofrecen. */
export function parametrosDeFormula(contexto: ContextoDeCalculo): Map<string, bigint> {
  const { parametros } = contexto.entrada;
  const textos: Array<[string, string]> = [
    ['bonificacion_incentivo_mensual', parametros.bonificacionIncentivoMensual],
    ['igss_laboral_pct', parametros.igssLaboralPct],
    ['igss_patronal_pct', parametros.igssPatronalPct],
    ['irtra_pct', parametros.irtraPct],
    ['intecap_pct', parametros.intecapPct],
    ['recargo_hora_extra_pct', parametros.recargoHoraExtraPct],
    ['provision_indemnizacion_fiscal_pct', parametros.provisionIndemnizacionFiscalPct],
  ];
  return new Map(
    textos.flatMap(([clave, texto]) => {
      const valor = aEscalado(texto);
      return valor === null ? [] : [[clave, valor] as [string, bigint]];
    }),
  );
}

/** Lo calculado hasta ahora por código de concepto, para las fórmulas que lo nombran. */
export function conceptosCalculados(lineas: readonly LineaCalculada[]): Map<string, bigint> {
  const montos = new Map<string, bigint>();
  for (const linea of lineas) montos.set(linea.codigo, (montos.get(linea.codigo) ?? 0n) + deCentavos(linea.monto));
  return montos;
}
