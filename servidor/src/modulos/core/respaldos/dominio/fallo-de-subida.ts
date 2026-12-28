/**
 * Por qué no subió una copia. Es lo único que llega a la aplicación (nunca el mensaje del proveedor): `origen` (no se
 * puede leer lo cifrado), `configuracion`, `red`, `credencial`, `reloj`, `rechazo`, `vencida` (el proveedor olvidó una
 * subida a medias) y `comprobacion` (lo recibido no coincide con lo enviado).
 */
export type MotivoDeSubida =
  'origen' | 'configuracion' | 'red' | 'credencial' | 'reloj' | 'rechazo' | 'vencida' | 'comprobacion';

export class FalloDeSubida extends Error {
  constructor(
    readonly motivo: MotivoDeSubida,
    detalle: string,
  ) {
    super(detalle);
    this.name = 'FalloDeSubida';
  }
}

/** Con estos fallos tampoco subiría la siguiente copia: se deja para el próximo intento. */
export const AFECTAN_A_TODAS: readonly MotivoDeSubida[] = ['red', 'credencial', 'reloj', 'configuracion'];

/** El motivo de cualquier error: lo que no venga clasificado es un problema al leer lo cifrado. */
export const motivoDe = (error: unknown): MotivoDeSubida => (error instanceof FalloDeSubida ? error.motivo : 'origen');
