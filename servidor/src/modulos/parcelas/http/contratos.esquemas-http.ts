import { z } from 'zod';
import {
  decimalOpcional,
  enteroOpcional,
  fechaObligatoria,
  fechaOpcional,
  idObligatorio,
  idOpcional,
  opcionObligatoria,
  opcionOpcional,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import {
  CLASES_DE_CONTRATO,
  FORMAS_DE_RENTA,
  LADOS_DE_CONTRATO,
  PERIODICIDADES_DE_RENTA,
  QUIENES_PAGAN_EL_IUSI,
  TIPOS_DE_DOCUMENTO_DE_CONTRATO,
} from '../dominio/datos-de-contrato.js';

const siNoOFalso = z
  .boolean()
  .nullish()
  .transform((valor) => valor ?? false);

const renta = {
  formaDeRenta: opcionOpcional(FORMAS_DE_RENTA),
  periodicidad: opcionOpcional(PERIODICIDADES_DE_RENTA),
  montoPorPeriodo: decimalOpcional(2),
  moneda: textoOpcional(3),
  montoIncluyeIva: z
    .boolean()
    .nullish()
    .transform((valor) => valor ?? null),
  cantidadPorPeriodo: decimalOpcional(3),
  unidadDeEspecie: textoOpcional(30),
  porcentajeDeCosecha: decimalOpcional(2),
  producto: textoOpcional(80),
  articuloId: idOpcional(),
  unidadDeEspecieId: idOpcional(),
  diaDeVencimiento: enteroOpcional(),
  mesesDeRentaAnticipada: enteroOpcional().transform((valor) => valor ?? 0),
};

const documentacion = {
  tipoDeDocumento: opcionOpcional(TIPOS_DE_DOCUMENTO_DE_CONTRATO),
  documento: textoOpcional(300),
  inscrito: siNoOFalso,
  fechaDeInscripcion: fechaOpcional(),
  datosDeInscripcion: textoOpcional(150),
};

/** Lo que describe a un contrato: dónde, qué clase, con quién, cuándo, la renta y su papel. Las reglas las revisa el dominio. */
export const datosDeContratoHttp = {
  localidadId: idObligatorio(),
  clase: opcionObligatoria(CLASES_DE_CONTRATO),
  lado: opcionObligatoria(LADOS_DE_CONTRATO),
  fechaDeInicio: fechaObligatoria(),
  fechaDeFin: fechaOpcional(),
  prorrogaAutomatica: siNoOFalso,
  ...renta,
  iusiACargoDe: opcionObligatoria(QUIENES_PAGAN_EL_IUSI),
  ...documentacion,
  observaciones: textoOpcional(500),
};

const parcelaDelContrato = z.object({ parcelaId: idObligatorio(), superficieM2: decimalOpcional(2) });

const parcelasDelContrato = z.array(parcelaDelContrato).min(1, 'Elija al menos una parcela.').max(200);

/** Lo que llega al cambiar un contrato vigente. */
const contratoConContraparte = z.object({
  ...datosDeContratoHttp,
  contraparteId: idObligatorio(),
  parcelas: parcelasDelContrato,
});

export const esquemaCambioDeContrato = contratoConContraparte.extend({
  confirmarMismaUnidad: z.boolean().optional(),
});

/** Lo que llega al registrar un contrato; el uso cedido se abre por omisión en los otorgados. */
export const esquemaContrato = contratoConContraparte.extend({
  abrirUsoCedido: z.boolean().default(true),
});

/** Forma de una fila del Excel: lo mismo que el formulario, con la contraparte por NIT o nombre y las parcelas por código. */
export const esquemaContratoEnExcel = z.object({
  ...datosDeContratoHttp,
  contraparte: textoObligatorio(150),
  parcelasCodigos: textoObligatorio(2000),
});

export const esquemaTerminacionDeContrato = z.object({
  fecha: fechaObligatoria(),
  motivo: textoObligatorio(300),
});

export const esquemaAnulacionDeContrato = z.object({ motivo: textoObligatorio(300) });

/** Los filtros de la lista. */
export const esquemaFiltrosDeContratos = z.object({
  localidadId: z.uuid().optional(),
  lado: z.enum(LADOS_DE_CONTRATO).optional(),
  clase: z.enum(CLASES_DE_CONTRATO).optional(),
  estado: z.enum(['vigente', 'terminado', 'anulado']).optional(),
  parcelaId: z.uuid().optional(),
  contraparteId: z.uuid().optional(),
  venceAntesDe: z.iso.date().optional(),
  texto: z.string().trim().max(60).optional(),
});

export const esquemaParamsContrato = z.object({ contratoId: z.uuid() });
export const esquemaParamsParcelaCubierta = z.object({ parcelaId: z.uuid() });

export type ContratoSolicitado = z.infer<typeof esquemaContrato>;
export type CambioDeContratoSolicitado = z.infer<typeof esquemaCambioDeContrato>;
export type TerminacionDeContratoSolicitada = z.infer<typeof esquemaTerminacionDeContrato>;
export type AnulacionDeContratoSolicitada = z.infer<typeof esquemaAnulacionDeContrato>;
export type FiltrosDeContratosSolicitados = z.infer<typeof esquemaFiltrosDeContratos>;
export type ParamsContrato = z.infer<typeof esquemaParamsContrato>;
export type ParamsParcelaCubierta = z.infer<typeof esquemaParamsParcelaCubierta>;
