import type { PartidaDto } from './partida.dto.js';

/**
 * La partida como se guarda en la auditoría: sin el tercero de las líneas de lectura reservada (P-14), para que la
 * auditoría no le muestre a nadie lo que la partida le oculta. La referencia fija de la orden sí queda.
 */
export function partidaParaAuditoria(partida: PartidaDto): PartidaDto {
  return {
    ...partida,
    lineas: partida.lineas.map((linea) =>
      linea.referenciaReservada === null ? linea : { ...linea, terceroId: null, terceroNombre: null },
    ),
  };
}
