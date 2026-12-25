import type { ActivoLigable } from '../puertos/carga-inicial.js';

/** Lo que se puede hacer con una plantación que ya producía al empezar a usar el sistema (carga inicial). */
export interface CargaInicialDePlantacionDto {
  plantacionId: string;
  fechaDeInicio: string | null;
  /** Su activo ya existía en Activos fijos al empezar: su baja y su depreciación se atienden allá. */
  ligada: boolean;
  puedeLigar: boolean;
  puedeDesligar: boolean;
  /** Por qué no se puede ligar una plantación en formación con la carga abierta, o `null`. */
  motivoSinLigar: { codigo: string; mensaje: string } | null;
  /** Los activos que puede tomar, solo si se puede ligar; `null` si quien pregunta no puede ver los activos. */
  activos: ActivoLigable[] | null;
}
