import type { CircunscripcionDeDepartamento, NuevaCifra } from '../../dominio/cifras.js';
import { verificarCircunscripcion } from '../../dominio/verificar-cifras.js';
import { vigenteA } from '../../dominio/vigencia.js';
import { AgregarCifraDeSoporte } from './agregar-cifra-de-soporte.js';

/** Soporte agrega a qué circunscripción pertenece un departamento (`planilla.circunscripciones`). */
export class AgregarCircunscripcion extends AgregarCifraDeSoporte<CircunscripcionDeDepartamento> {
  protected readonly tabla = 'planilla.circunscripciones';

  protected verificar(nueva: NuevaCifra<CircunscripcionDeDepartamento>): void {
    verificarCircunscripcion(nueva);
  }

  protected anteriorDe(
    historial: readonly CircunscripcionDeDepartamento[],
    nueva: NuevaCifra<CircunscripcionDeDepartamento>,
  ): CircunscripcionDeDepartamento | null {
    return vigenteA(
      historial.filter((fila) => fila.departamentoCodigo === nueva.departamentoCodigo),
      nueva.vigenteDesde,
    );
  }

  protected resumen(fila: CircunscripcionDeDepartamento | NuevaCifra<CircunscripcionDeDepartamento>) {
    const { departamentoCodigo, circunscripcion, vigenteDesde } = fila;
    return { departamentoCodigo, circunscripcion, vigenteDesde, version: 'version' in fila ? fila.version : null };
  }
}
