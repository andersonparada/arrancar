import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { numeroDeCompensacion, type LadoDeCompensacion } from '../../dominio/compensaciones/compensacion.js';
import type { CompensacionLeida, RenglonLeido } from '../puertos/puertos-de-compensaciones.js';

export interface RenglonDeCompensacionDto {
  documentoId: string;
  etiqueta: string;
  monto: string;
  saldoAnterior: string;
  saldoNuevo: string;
  retencion: string;
  autorizadoPor: string | null;
}

export function renglonesDelLado(renglones: readonly RenglonLeido[], lado: LadoDeCompensacion) {
  return renglones
    .filter((renglon) => renglon.lado === lado)
    .map((renglon): RenglonDeCompensacionDto => ({
      documentoId: renglon.documentoId,
      etiqueta: renglon.etiqueta,
      monto: deCentavos(renglon.montoCentavos),
      saldoAnterior: deCentavos(renglon.saldoAnteriorCentavos),
      saldoNuevo: deCentavos(renglon.saldoAnteriorCentavos - renglon.montoCentavos),
      retencion: deCentavos(renglon.retencionCentavos),
      autorizadoPor: renglon.autorizadoPorNombre,
    }));
}

const anulacionDe = (leida: CompensacionLeida) =>
  leida.estado === 'vigente'
    ? null
    : {
        fecha: leida.fechaDeAnulacion!,
        motivo: leida.motivoDeAnulacion!,
        referencia: leida.referenciaDeAnulacion,
        porErrorDeRegistro: leida.anuladaPorErrorDeRegistro,
        por: leida.anuladaPor,
      };

export const compensacionDto = (leida: CompensacionLeida) => ({
  id: leida.id,
  numero: numeroDeCompensacion(leida.numero, leida.anioDeNumero),
  fecha: leida.fecha,
  registradaEl: leida.registradaEl,
  registradaPor: leida.registradaPor,
  monto: deCentavos(leida.montoCentavos),
  clienteId: leida.clienteId,
  proveedorId: leida.proveedorId,
  nombre: leida.nombre,
  nit: leida.nit,
  tieneArchivo: leida.archivoId !== null,
  referenciaDelAcuerdo: leida.referenciaDelAcuerdo,
  tipoDeRespaldo: leida.tipoDeRespaldo,
  numeroDeRespaldo: leida.numeroDeRespaldo,
  fechaDeRespaldo: leida.fechaDeRespaldo,
  motivoDeLaFecha: leida.motivoDeLaFecha,
  observaciones: leida.observaciones,
  estado: leida.estado,
  avisoDelUmbral: leida.avisoDelUmbral,
  sumaDelMes: leida.sumaDelMesCentavos === null ? null : deCentavos(leida.sumaDelMesCentavos),
  anulacion: anulacionDe(leida),
});

export type CompensacionDto = ReturnType<typeof compensacionDto>;

export interface DetalleDeCompensacionDto extends CompensacionDto {
  porCobrar: RenglonDeCompensacionDto[];
  porPagar: RenglonDeCompensacionDto[];
  /** Lo que conviene que sepa quien la registra o la anula. */
  avisos: string[];
}
