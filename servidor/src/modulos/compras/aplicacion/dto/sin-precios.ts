import type { LineaDeOrdenDto, OrdenDto, OrdenResumenDto, VersionDeOrdenDto } from './orden.dto.js';

/** Lo que ve de una orden quien no tiene «ver precios»: qué se pidió y cuánto, sin ningún monto. */
export const resumenSinPrecios = <Resumen extends OrdenResumenDto>(orden: Resumen): Resumen => ({
  ...orden,
  totalConIva: null,
  totalEnQuetzales: null,
});

const lineaSinPrecios = (linea: LineaDeOrdenDto): LineaDeOrdenDto => ({
  ...linea,
  precioUnitario: null,
  montoEstimado: null,
  total: null,
  costo: null,
  tratamientoDeIva: null,
});

export const ordenSinPrecios = (orden: OrdenDto): OrdenDto => ({
  ...resumenSinPrecios(orden),
  tipoDeCambioPactado: null,
  tipoDeCambioOficial: null,
  lineas: orden.lineas.map(lineaSinPrecios),
});

export const versionSinPrecios = (version: VersionDeOrdenDto): VersionDeOrdenDto => ({
  ...version,
  contenido: ordenSinPrecios(version.contenido),
});
