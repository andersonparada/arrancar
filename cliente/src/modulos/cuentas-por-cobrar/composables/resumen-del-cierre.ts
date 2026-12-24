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

/** Lo que se dice de cada otro medio; en un arqueo parcial, el que quedó en blanco no es un faltante. */
function otrosMediosQueNoCuadran({ clase, otrosMedios }: Arqueo, medios: readonly MedioDePago[]) {
  return otrosMedios.flatMap(({ medioId, declarado, esperado, sinDeclarar }) => {
    const centavos = enCentavos(declarado) - enCentavos(esperado);
    if (centavos === 0) return [];
    const texto = clase === 'parcial' && sinDeclarar ? 'sin declarar' : faltanteOSobrante(centavos).toLowerCase();
    return [`${nombreDelMedio(medioId, medios)}: ${texto}`];
  });
}

/**
 * El resultado de un conteo en palabras; «Cuadra» solo si cuadran todos los medios. Nulo si quien lo ve no puede verlo
 * (arqueo ciego).
 */
export function resultadoDelArqueo(arqueo: Arqueo, medios: readonly MedioDePago[]): string | null {
  if (arqueo.diferencia === null) return null;
  const efectivo = enCentavos(arqueo.diferencia);
  const cheques = enCentavos(arqueo.diferenciaDeCheques);
  const otros = [
    ...(cheques === 0 ? [] : [`Cheques: ${faltanteOSobrante(cheques).toLowerCase()}`]),
    ...otrosMediosQueNoCuadran(arqueo, medios),
  ];
  if (otros.length === 0) return efectivo === 0 ? 'Cuadra' : faltanteOSobrante(efectivo);
  const delEfectivo = efectivo === 0 ? [] : [`Efectivo: ${faltanteOSobrante(efectivo).toLowerCase()}`];
  return [...delEfectivo, ...otros].join('; ');
}

/** Lo que se le dice a quien va a cerrar: lo contado y lo que pasa después; el resultado solo si puede verlo. */
export function mensajeDeCierre(turno: Turno | null, arqueo: Arqueo, medios: readonly MedioDePago[]): string {
  const resultado = resultadoDelArqueo(arqueo, medios);
  return (
    `Se cierra el turno ${turno?.numero ?? ''} de la caja «${turno?.cajaNombre ?? ''}» con ` +
    `${formatearMonto(arqueo.efectivoContado)} en efectivo contado.` +
    `${resultado === null ? '' : ` Resultado del conteo: ${resultado}.`} ` +
    'Después del cierre el turno no recibe ventas ni movimientos; solo se puede reabrir con permiso y motivo.'
  );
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
