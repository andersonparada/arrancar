import type { EscalonDeSuspension, NuevaCifra } from '../../dominio/cifras.js';
import { verificarEscalon } from '../../dominio/verificar-cifras.js';
import { vigenteA } from '../../dominio/vigencia.js';
import { AgregarCifraDeSoporte } from './agregar-cifra-de-soporte.js';

/** Soporte agrega un escalón de la suspensión sin IGSS, CT art. 67 (`planilla.escala_de_suspension_sin_igss`). */
export class AgregarEscalonDeSuspension extends AgregarCifraDeSoporte<EscalonDeSuspension> {
  protected readonly tabla = 'planilla.escala_de_suspension_sin_igss';

  protected verificar(nueva: NuevaCifra<EscalonDeSuspension>): void {
    verificarEscalon(nueva);
  }

  protected anteriorDe(
    historial: readonly EscalonDeSuspension[],
    nueva: NuevaCifra<EscalonDeSuspension>,
  ): EscalonDeSuspension | null {
    return vigenteA(
      historial.filter((fila) => fila.antiguedadMinimaMeses === nueva.antiguedadMinimaMeses),
      nueva.vigenteDesde,
    );
  }

  protected resumen(fila: EscalonDeSuspension | NuevaCifra<EscalonDeSuspension>) {
    const { antiguedadMinimaMeses, comparacion, mesesCubiertos, porcentaje, vigenteDesde } = fila;
    return {
      antiguedadMinimaMeses,
      comparacion,
      mesesCubiertos,
      porcentaje,
      vigenteDesde,
      version: 'version' in fila ? fila.version : null,
    };
  }
}
