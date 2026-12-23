import { numeroONulo, textoONulo } from '@/modulos/core/utilidades/edicion';
import type { CambioDeContrato, FormaDeRenta, SolicitudDeContrato } from '../../servicios/contratos.api';
import { llevaRenta, type EdicionDeContrato } from './edicion-de-contrato';

type RentaEnviada = Pick<
  CambioDeContrato,
  | 'formaDeRenta'
  | 'periodicidad'
  | 'montoPorPeriodo'
  | 'moneda'
  | 'montoIncluyeIva'
  | 'cantidadPorPeriodo'
  | 'unidadDeEspecie'
  | 'porcentajeDeCosecha'
  | 'producto'
  | 'articuloId'
  | 'unidadDeEspecieId'
  | 'diaDeVencimiento'
  | 'mesesDeRentaAnticipada'
>;

const SIN_RENTA: RentaEnviada = {
  formaDeRenta: null,
  periodicidad: null,
  montoPorPeriodo: null,
  moneda: null,
  montoIncluyeIva: null,
  cantidadPorPeriodo: null,
  unidadDeEspecie: null,
  porcentajeDeCosecha: null,
  producto: null,
  articuloId: null,
  unidadDeEspecieId: null,
  diaDeVencimiento: null,
  mesesDeRentaAnticipada: 0,
};

/** Lo que solo existe en cada forma de renta. */
const PARTES_DE_LA_RENTA: Record<FormaDeRenta, (edicion: EdicionDeContrato) => Partial<RentaEnviada>> = {
  dinero: (edicion) => ({
    montoPorPeriodo: textoONulo(edicion.montoPorPeriodo),
    moneda: textoONulo(edicion.moneda),
    montoIncluyeIva: edicion.montoIncluyeIva,
  }),
  especie_cantidad: (edicion) => ({
    cantidadPorPeriodo: textoONulo(edicion.cantidadPorPeriodo),
    unidadDeEspecie: textoONulo(edicion.unidadDeEspecie),
    producto: textoONulo(edicion.producto),
    articuloId: edicion.articuloId,
    unidadDeEspecieId: edicion.unidadDeEspecieId,
  }),
  especie_porcentaje: (edicion) => ({
    porcentajeDeCosecha: textoONulo(edicion.porcentajeDeCosecha),
    producto: textoONulo(edicion.producto),
    articuloId: edicion.articuloId,
  }),
};

/** La renta como se manda: solo lo de su forma; lo demás va nulo (el servidor lo exige así). */
function rentaEnviada(edicion: EdicionDeContrato): RentaEnviada {
  const forma = llevaRenta(edicion.clase) ? edicion.formaDeRenta : null;
  if (!forma) return { ...SIN_RENTA };
  return {
    ...SIN_RENTA,
    formaDeRenta: forma,
    periodicidad: edicion.periodicidad,
    diaDeVencimiento: numeroONulo(edicion.diaDeVencimiento),
    mesesDeRentaAnticipada: numeroONulo(edicion.mesesDeRentaAnticipada) ?? 0,
    ...PARTES_DE_LA_RENTA[forma](edicion),
  };
}

/** Lo que se manda para cambiar un contrato vigente (la localidad, la clase y el lado viajan, pero el servidor no los cambia). */
export function cambioDeContrato(edicion: EdicionDeContrato): CambioDeContrato {
  return {
    localidadId: edicion.localidadId ?? '',
    clase: edicion.clase,
    lado: edicion.lado,
    contraparteId: edicion.contraparteId ?? '',
    fechaDeInicio: edicion.fechaDeInicio,
    fechaDeFin: textoONulo(edicion.fechaDeFin),
    prorrogaAutomatica: edicion.prorrogaAutomatica,
    ...rentaEnviada(edicion),
    iusiACargoDe: edicion.iusiACargoDe,
    tipoDeDocumento: edicion.tipoDeDocumento,
    documento: textoONulo(edicion.documento),
    inscrito: edicion.inscrito,
    fechaDeInscripcion: edicion.inscrito ? textoONulo(edicion.fechaDeInscripcion) : null,
    datosDeInscripcion: edicion.inscrito ? textoONulo(edicion.datosDeInscripcion) : null,
    observaciones: textoONulo(edicion.observaciones),
    parcelas: edicion.parcelas.map(({ parcelaId, superficieM2 }) => ({
      parcelaId,
      superficieM2: textoONulo(superficieM2),
    })),
  };
}

/** Lo que se manda al registrar: lo mismo y si se abre el uso cedido (solo cuenta en los otorgados). */
export const solicitudDeContrato = (edicion: EdicionDeContrato): SolicitudDeContrato => ({
  ...cambioDeContrato(edicion),
  abrirUsoCedido: edicion.lado === 'otorgado' && edicion.abrirUsoCedido,
});
