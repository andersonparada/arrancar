/**
 * Lo que el servidor avisó al anotar, corregir o anular un depósito queda fijo en pantalla: pide hacer algo y en el
 * celular un mensaje que se cierra solo se pierde. Vive fuera de la página porque al corregir se abre otra ficha.
 */
import { reactive } from 'vue';

const porDeposito = reactive(new Map<string, string[]>());

export function dejarAvisos(depositoId: string, avisos: string[] = []): void {
  if (avisos.length > 0) porDeposito.set(depositoId, avisos);
}

export const avisosDelDeposito = (depositoId: string): string[] => porDeposito.get(depositoId) ?? [];

export const olvidarAvisos = (depositoId: string): void => void porDeposito.delete(depositoId);
