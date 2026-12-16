import type { CosechaDto, VistaDeCosechas } from '../../dto/cosecha.dto.js';

/**
 * La cosecha como la ve quien mira: sin `cultivos.costos.ver` no hay costo, costo unitario ni precio de referencia
 * (`diseno-cultivos.md` §10.1). Las cantidades, la medición y la humedad sí se ven.
 */
export function cosechaParaVer(dto: CosechaDto, vista: VistaDeCosechas): CosechaDto {
  if (vista.verCostos) return dto;
  return {
    ...dto,
    costoTotal: null,
    renglones: dto.renglones.map((renglon) => ({
      ...renglon,
      costo: null,
      costoUnitarioProvisional: null,
      precioDeReferencia: null,
    })),
  };
}
