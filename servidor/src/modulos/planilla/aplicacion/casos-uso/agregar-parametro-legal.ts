import type { NuevaCifra, ParametroLegal } from '../../dominio/cifras.js';
import { verificarParametro } from '../../dominio/verificar-cifras.js';
import { vigenteA } from '../../dominio/vigencia.js';
import { AgregarCifraDeSoporte } from './agregar-cifra-de-soporte.js';

/** Soporte agrega una tasa, un monto o un límite de la ley (`planilla.parametros_legales`). */
export class AgregarParametroLegal extends AgregarCifraDeSoporte<ParametroLegal> {
  protected readonly tabla = 'planilla.parametros_legales';

  protected verificar(nueva: NuevaCifra<ParametroLegal>): void {
    verificarParametro(nueva);
  }

  protected anteriorDe(historial: readonly ParametroLegal[], nueva: NuevaCifra<ParametroLegal>): ParametroLegal | null {
    return vigenteA(
      historial.filter((fila) => fila.clave === nueva.clave),
      nueva.vigenteDesde,
    );
  }

  protected resumen(fila: ParametroLegal | NuevaCifra<ParametroLegal>) {
    const { clave, vigenteDesde, valor } = fila;
    return { clave, vigenteDesde, version: 'version' in fila ? fila.version : null, valor };
  }
}
