/** Lo que «Hechos sin partida» dice de los saldos iniciales de bodega, que no son casos pendientes. */
export interface SaldosDeBodegaDelReporte {
  esperanLaApertura: number;
  cargaCerrada: boolean;
  /** Lo que quedó fuera de la apertura, ya redactado por el servidor. */
  avisoDeSaldosFuera: string | null;
}

export interface AvisoDeSaldos {
  texto: string;
  /** Falta algo en los libros: se muestra en tono de aviso. */
  deAtencion: boolean;
}

const esperan = (n: number): string =>
  n === 1
    ? '1 registro del saldo inicial de bodega espera la apertura'
    : `${n} registros del saldo inicial de bodega esperan la apertura`;

function avisoDeEspera({ esperanLaApertura: n, cargaCerrada }: SaldosDeBodegaDelReporte): AvisoDeSaldos[] {
  if (n === 0) return [];
  if (cargaCerrada) {
    const estar = n === 1 ? 'está' : 'están';
    const texto =
      `${esperan(n)} y todavía no ${estar} en los libros. Ármela en «Inicio de la contabilidad», con «Armar las ` +
      'aperturas». Si no se puede, revise «Enlaces contables».';
    return [{ texto, deAtencion: true }];
  }
  const con = n === 1 ? 'él: entra' : 'ellos: entran';
  return [
    { texto: `${esperan(n)}. No tiene que hacer nada con ${con} al cerrar la carga inicial.`, deAtencion: false },
  ];
}

const avisoDeFaltante = ({ avisoDeSaldosFuera }: SaldosDeBodegaDelReporte): AvisoDeSaldos[] =>
  avisoDeSaldosFuera ? [{ texto: avisoDeSaldosFuera, deAtencion: true }] : [];

export const avisosDeSaldosDeBodega = (reporte: SaldosDeBodegaDelReporte): AvisoDeSaldos[] => [
  ...avisoDeFaltante(reporte),
  ...avisoDeEspera(reporte),
];

/** Con avisos de saldos no se puede leer solo «no falta nada». */
export const tituloSinCasos = (reporte: SaldosDeBodegaDelReporte): string =>
  avisosDeSaldosDeBodega(reporte).length ? 'No hay otros casos sin partida' : 'No falta nada por contabilizar';

export const textoSinCasos = (reporte: SaldosDeBodegaDelReporte): string =>
  avisosDeSaldosDeBodega(reporte).length
    ? 'Lo demás ya tiene su partida. Revise el aviso de arriba sobre el saldo inicial de bodega.'
    : 'Todo lo que los módulos registraron en este rango ya tiene su partida.';
