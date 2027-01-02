/** Lo que «Hechos sin partida» dice de los saldos iniciales de bodega, que no son casos pendientes. */
export interface SaldosDeBodegaDelReporte {
  esperanLaApertura: number;
  cargaCerrada: boolean;
  saldosFueraDeLaApertura: number;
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
    const sinEstar = 'y todavía no están en los libros. Falta armarla: revise “Enlaces contables” y el inicio de la';
    const texto = `${esperan(n)} ${n === 1 ? sinEstar.replace('están', 'está') : sinEstar} contabilidad.`;
    return [{ texto, deAtencion: true }];
  }
  const con = n === 1 ? 'él: entra' : 'ellos: entran';
  return [
    { texto: `${esperan(n)}. No tiene que hacer nada con ${con} al cerrar la carga inicial.`, deAtencion: false },
  ];
}

function avisoDeFaltante({ saldosFueraDeLaApertura: n }: SaldosDeBodegaDelReporte): AvisoDeSaldos[] {
  if (n === 0) return [];
  const cuantos =
    n === 1 ? 'Hay 1 saldo inicial de bodega que no entró' : `Hay ${n} saldos iniciales de bodega que no entraron`;
  const texto =
    `${cuantos} en la apertura, porque Inventarios estaba apagado al armarla. Enciéndalo y arme otra vez la ` +
    'apertura, o pida a su contador la partida.';
  return [{ texto, deAtencion: true }];
}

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
