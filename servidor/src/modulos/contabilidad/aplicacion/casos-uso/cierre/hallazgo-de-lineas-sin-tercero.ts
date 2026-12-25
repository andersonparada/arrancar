import type { HallazgoDeCierre } from '../../../dominio/cierre/revision-de-cierre.js';
import { montoEnTexto } from '../../../dominio/cierre/saldo-legible.js';
import type { LineasSinTerceroDeCuenta } from '../../puertos/puertos-de-cierre.js';

/** CT-TER-B: solo aviso; no impide cerrar ni pide motivo. Uno por cuenta, con lo que quedó sin decir de quién es. */
export const hallazgoDeLineasSinTercero = (cuentas: readonly LineasSinTerceroDeCuenta[]): HallazgoDeCierre[] =>
  cuentas.map(({ codigo, nombre, lineas, debeCentavos, haberCentavos }) => ({
    codigo: 'lineas_sin_tercero',
    nivel: 'aviso',
    mensaje:
      `La cuenta ${codigo} ${nombre} pide tercero y tiene ${lineas} ${lineas === 1 ? 'línea' : 'líneas'} del mes sin él ` +
      `(Debe ${montoEnTexto(debeCentavos)}, Haber ${montoEnTexto(haberCentavos)}).`,
  }));
