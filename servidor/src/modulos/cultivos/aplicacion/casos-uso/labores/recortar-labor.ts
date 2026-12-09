import type { LaborDto, TrabajadorDeLaborDto, VistaDeCostos } from '../../dto/labor.dto.js';

function sinDineroElTrabajador(trabajador: TrabajadorDeLaborDto): TrabajadorDeLaborDto {
  return { ...trabajador, factorAplicado: null, monto: null, prestaciones: null, cuotasPatronales: null };
}

function sinDpiElTrabajador(trabajador: TrabajadorDeLaborDto): TrabajadorDeLaborDto {
  return { ...trabajador, dpi: null };
}

/**
 * La labor como la ve quien mira: sin `cultivos.costos.ver` no hay tarifa, costos, cargas ni factores
 * (`diseno-cultivos.md` §10.1). Las cantidades de jornales sí se ven. Sin `cultivos.jornaleros.ver` no hay DPI (§22.1).
 */
export function laborParaVer(dto: LaborDto, vista: Pick<VistaDeCostos, 'verCostos' | 'verDpi'>): LaborDto {
  const conDpi = vista.verDpi ? dto : { ...dto, trabajadores: dto.trabajadores.map(sinDpiElTrabajador) };
  return vista.verCostos ? conDpi : sinCostos(conDpi);
}

function sinCostos(dto: LaborDto): LaborDto {
  return {
    ...dto,
    tarifa: null,
    costoDeJornales: null,
    bonificacionDiaria: null,
    factorDePrestaciones: null,
    factorDeCuotasPatronales: null,
    prestaciones: null,
    cuotasPatronales: null,
    cargaLaboral: null,
    trabajadores: dto.trabajadores.map(sinDineroElTrabajador),
  };
}
