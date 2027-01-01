import type { PersonaParaCalcular } from './puertos/puertos-de-calculo.js';
import type { NovedadDeFiniquito, RelacionPorLiquidar } from './puertos/puertos-de-finiquito.js';

/** Lo de la persona que el recibo guarda: afiliación y fechas de la relación. */
const trabajadorDe = (relacion: RelacionPorLiquidar): PersonaParaCalcular['trabajador'] => ({
  afiliadoIgss: relacion.afiliadoIgss,
  numeroDeAfiliacion: null,
  sinDocumento: false,
  inicioDeLaRelacion: relacion.fechaDeInicio,
  finDeLaRelacion: relacion.fechaDeFin,
  antiguedadDesde: relacion.antiguedadDesde,
  esMadre: relacion.esMadre,
  tipoDeContrato: relacion.tipoDeContrato,
});

/** La persona del recibo: lo que `CalcularPlanilla` guarda del cálculo (relación, condición, destino y novedades tomadas). */
export function personaDe(
  relacion: RelacionPorLiquidar,
  novedades: readonly NovedadDeFiniquito[],
): PersonaParaCalcular {
  return {
    trabajadorId: relacion.trabajadorId,
    relacionId: relacion.relacionId,
    condicionId: relacion.condicionId,
    grupoDePagoId: relacion.grupoDePagoId,
    localidadId: relacion.localidadId,
    departamentoId: relacion.departamentoId,
    departamentoCodigo: null,
    claseDeTrabajo: relacion.claseDeTrabajo,
    destinoDelCosto: relacion.destinoDelCosto,
    datosIncompletos: relacion.datosIncompletos,
    tramos: [],
    novedades: novedades.filter(({ fecha }) => fecha <= relacion.fechaDeFin),
    novedadesPrevias: [],
    novedadesYaTomadas: [],
    trabajador: trabajadorDe(relacion),
    novedadesDeMonto: novedades
      .filter(({ fecha }) => fecha <= relacion.fechaDeFin)
      .map(({ id, registradaPor }) => ({ id, registradaPor })),
  };
}
