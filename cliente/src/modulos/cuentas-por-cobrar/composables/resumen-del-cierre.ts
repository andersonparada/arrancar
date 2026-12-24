import { formatearFechaHora, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Arqueo, MedioDePago, Turno } from '../servicios/tipos-de-caja';
import { tituloDeTurno } from './turnos/detalles-de-turno';

/** Lo que la pantalla sigue mostrando de un turno recién cerrado. */
export interface ResumenDeCierre {
  cajaId: string;
  detalles: { etiqueta: string; valor: string }[];
  /** Nulo: quien cerró no puede ver el resultado (arqueo ciego). */
  resultado: string | null;
}

const faltanteOSobrante = (centavos: number): string =>
  `${centavos < 0 ? 'Faltante' : 'Sobrante'} de ${formatearMonto(Math.abs(centavos) / 100)}`;

const enCentavos = (monto: string | null): number => Math.round(Number(monto ?? 0) * 100);

const nombreDelMedio = (medioId: string, medios: readonly MedioDePago[]): string =>
  medios.find((medio) => medio.id === medioId)?.nombre ?? 'Otro medio';

/** Las diferencias que no son cero: efectivo, cheques y cada otro medio. */
function diferenciasDe(arqueo: Arqueo, medios: readonly MedioDePago[]) {
  const otros = arqueo.otrosMedios.map(({ medioId, declarado, esperado }) => ({
    medio: nombreDelMedio(medioId, medios),
    centavos: enCentavos(declarado) - enCentavos(esperado),
  }));
  return [
    { medio: 'Efectivo', centavos: enCentavos(arqueo.diferencia) },
    { medio: 'Cheques', centavos: enCentavos(arqueo.diferenciaDeCheques) },
    ...otros,
  ].filter(({ centavos }) => centavos !== 0);
}

/**
 * El resultado de un conteo en palabras; «Cuadra» solo si cuadran todos los medios. Nulo si quien lo ve no puede verlo
 * (arqueo ciego).
 */
export function resultadoDelArqueo(arqueo: Arqueo, medios: readonly MedioDePago[]): string | null {
  if (arqueo.diferencia === null) return null;
  const diferencias = diferenciasDe(arqueo, medios);
  const [primera] = diferencias;
  if (primera === undefined) return 'Cuadra';
  if (diferencias.length === 1 && primera.medio === 'Efectivo') return faltanteOSobrante(primera.centavos);
  return diferencias.map(({ medio, centavos }) => `${medio}: ${faltanteOSobrante(centavos).toLowerCase()}`).join('; ');
}

/** El resumen se muestra mientras la caja elegida es la del turno recién cerrado y no se le ha abierto otro. */
export const cierreALaVista = (
  cierre: ResumenDeCierre | null,
  caja: { cajaId: string | null; turno: Turno | null },
): ResumenDeCierre | null => (cierre !== null && cierre.cajaId === caja.cajaId && !caja.turno ? cierre : null);

/**
 * Lo declarado por otros medios. Los que quedaron en cero no se listan: nombrarlos le diría a quien contó a ciegas que no
 * cuadró. El servidor solo los incluye para quien puede ver lo esperado.
 */
function otrosMediosContados({ otrosMedios }: Arqueo, medios: readonly MedioDePago[]) {
  return otrosMedios
    .filter(({ declarado }) => Number(declarado) !== 0)
    .map(({ medioId, declarado }) => ({
      etiqueta: nombreDelMedio(medioId, medios),
      valor: formatearMonto(declarado),
    }));
}

/** El turno, la caja, la hora de cierre, lo contado y quién contó: nunca insinúa si cuadró a quien no puede verlo. */
export function resumenDeCierre(turno: Turno, arqueo: Arqueo, medios: readonly MedioDePago[]): ResumenDeCierre {
  const cheques = Number(arqueo.chequesContados)
    ? [{ etiqueta: 'Cheques contados', valor: formatearMonto(arqueo.chequesContados) }]
    : [];
  return {
    cajaId: turno.cajaId,
    resultado: resultadoDelArqueo(arqueo, medios),
    detalles: [
      { etiqueta: 'Turno', valor: tituloDeTurno(turno) },
      { etiqueta: 'Caja', valor: turno.cajaNombre },
      { etiqueta: 'Cerrado', valor: formatearFechaHora(turno.cerradoEn) },
      { etiqueta: 'Efectivo contado', valor: formatearMonto(arqueo.efectivoContado) },
      ...cheques,
      ...otrosMediosContados(arqueo, medios),
      { etiqueta: 'Contó', valor: arqueo.arqueadoPorNombre },
    ],
  };
}
