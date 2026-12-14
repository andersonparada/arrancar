import type { AplicacionDto, VistaDeAplicaciones } from '../../dto/aplicacion.dto.js';

/**
 * La aplicación como la ve quien mira: sin `cultivos.costos.ver` no hay costo del insumo ni de la aplicación
 * (`diseno-cultivos.md` §10.1). Las cantidades, la dosis y la carencia sí se ven: son el registro fitosanitario.
 */
export function aplicacionParaVer(dto: AplicacionDto, vista: VistaDeAplicaciones): AplicacionDto {
  if (vista.verCostos) return dto;
  return { ...dto, costoTotal: null, renglones: dto.renglones.map((renglon) => ({ ...renglon, costo: null })) };
}
