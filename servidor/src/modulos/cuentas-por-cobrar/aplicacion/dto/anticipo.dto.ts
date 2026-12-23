import type { Cobro } from '../../dominio/cobros/cobro.js';

export interface AnticipoDto {
  naturaleza: string;
  referenciaDeContrato: string | null;
  fechaPactadaDePrestacion: string | null;
  autorizacionFel: string | null;
  serie: string | null;
  numero: string | null;
}

export function anticipoDto(cobro: Cobro): AnticipoDto | null {
  const { anticipo } = cobro;
  if (anticipo === null) return null;
  return {
    naturaleza: anticipo.naturaleza,
    referenciaDeContrato: anticipo.referenciaDeContrato,
    fechaPactadaDePrestacion: anticipo.fechaPactadaDePrestacion,
    autorizacionFel: anticipo.dte?.autorizacionFel ?? null,
    serie: anticipo.dte?.serie ?? null,
    numero: anticipo.dte?.numero ?? null,
  };
}
