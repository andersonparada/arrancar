import type { DatosDeFormaConCertificador } from '../../../dominio/forma-con-certificador.js';

/** Las cajas de una forma con certificador no tienen predeterminada: así las leen las comprobaciones de alcance (§25.9). */
export const conCajasDeForma = (datos: DatosDeFormaConCertificador) => ({
  ...datos,
  cajas: datos.cajas.map((cajaId) => ({ cajaId, predeterminada: false })),
});

export const sinPredeterminada = ({ cajas, ...datos }: ReturnType<typeof conCajasDeForma>) => ({
  ...datos,
  cajas: cajas.map((caja) => caja.cajaId),
});
