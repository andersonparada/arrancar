import type { NuevaCifra, SalarioMinimo } from '../../dominio/cifras.js';
import { verificarSalarioMinimo } from '../../dominio/verificar-cifras.js';
import { vigenteA } from '../../dominio/vigencia.js';
import { AgregarCifraDeSoporte } from './agregar-cifra-de-soporte.js';

/** Soporte agrega el salario mínimo de una actividad y circunscripción (`planilla.salarios_minimos`). */
export class AgregarSalarioMinimo extends AgregarCifraDeSoporte<SalarioMinimo> {
  protected readonly tabla = 'planilla.salarios_minimos';

  protected verificar(nueva: NuevaCifra<SalarioMinimo>): void {
    verificarSalarioMinimo(nueva);
  }

  protected anteriorDe(historial: readonly SalarioMinimo[], nueva: NuevaCifra<SalarioMinimo>): SalarioMinimo | null {
    return vigenteA(
      historial.filter((fila) => fila.actividad === nueva.actividad && fila.circunscripcion === nueva.circunscripcion),
      nueva.vigenteDesde,
    );
  }

  protected resumen(fila: SalarioMinimo | NuevaCifra<SalarioMinimo>) {
    const { actividad, circunscripcion, vigenteDesde, diario, mensual } = fila;
    return {
      actividad,
      circunscripcion,
      vigenteDesde,
      version: 'version' in fila ? fila.version : null,
      diario,
      mensual,
    };
  }
}
