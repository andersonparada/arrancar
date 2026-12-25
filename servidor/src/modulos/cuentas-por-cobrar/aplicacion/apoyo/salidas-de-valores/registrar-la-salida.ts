import { SalidaDeValoresRegistrada } from '../../../dominio/salidas/eventos-de-salidas.js';
import type { ContenidoDeSalida, SalidaDeValores } from '../../../dominio/salidas/salida-de-valores.js';
import { datosDeSalidaDto } from '../../dto/salida-de-valores.dto.js';
import type { HuellaDeSalida } from '../../puertos/puertos-de-salidas.js';
import { RECURSO_DE_SALIDAS, type DependenciasDeSalidas } from './dependencias-de-salidas.js';

export interface SalidaPorRegistrar {
  empresaId: string;
  contenido: ContenidoDeSalida;
  fecha: string;
  huella: HuellaDeSalida;
  conceptoNombre: string | null;
}

/** Numera y guarda una salida ya revisada, deja su rastro y la publica, en la transacción en curso. */
export async function registrarLaSalida(
  { salidas, numerador, auditoria, publicadorEventos }: DependenciasDeSalidas,
  { empresaId, contenido, fecha, huella, conceptoNombre }: SalidaPorRegistrar,
): Promise<SalidaDeValores> {
  const { numero, anio } = await numerador.siguiente(fecha);
  const salida: SalidaDeValores = {
    ...{ id: crypto.randomUUID(), anioDeNumero: anio, numero, fecha, estado: 'vigente' },
    ...contenido,
  };
  await salidas.agregar({ ...salida, ...huella });
  const anterior = datosDeSalidaDto(salida);
  await auditoria.registrar({ recurso: RECURSO_DE_SALIDAS, registroId: salida.id, accion: 'crear', anterior });
  await publicadorEventos.publicar([new SalidaDeValoresRegistrada({ empresaId, salida, conceptoNombre })]);
  return salida;
}
