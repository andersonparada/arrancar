import type { AsuetoLaboral, NuevaCifra } from '../../dominio/cifras.js';
import { verificarAsueto } from '../../dominio/verificar-cifras.js';
import { AgregarCifraDeSoporte } from './agregar-cifra-de-soporte.js';

/** Soporte agrega o quita un asueto del calendario del Código de Trabajo (`planilla.asuetos_laborales`). */
export class AgregarAsuetoLaboral extends AgregarCifraDeSoporte<AsuetoLaboral> {
  protected readonly tabla = 'planilla.asuetos_laborales';

  protected verificar(nueva: NuevaCifra<AsuetoLaboral>): void {
    verificarAsueto(nueva);
  }

  /** Para cada fecha vale la fila de versión mayor. */
  protected anteriorDe(historial: readonly AsuetoLaboral[], nueva: NuevaCifra<AsuetoLaboral>): AsuetoLaboral | null {
    return historial
      .filter((fila) => fila.fecha === nueva.fecha)
      .reduce<AsuetoLaboral | null>((mayor, fila) => (mayor && mayor.version > fila.version ? mayor : fila), null);
  }

  protected resumen(fila: AsuetoLaboral | NuevaCifra<AsuetoLaboral>) {
    const { fecha, efecto, nombre, medioDia, aplicaA } = fila;
    return { fecha, efecto, nombre, medioDia, aplicaA, version: 'version' in fila ? fila.version : null };
  }
}
