import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type {
  AgenteDeRetencionDeIva,
  DatosFiscalesDeEmpresa,
  RegimenDeIsrDeEmpresa,
  RegimenDeIva,
  TipoDePersona,
} from '../servicios/libro-de-compras.api';
import {
  AGENTES_DE_RETENCION_DE_IVA,
  REGIMENES_DE_ISR_DE_EMPRESA,
  REGIMENES_DE_IVA,
  TEXTOS_FISCALES,
  TIPOS_DE_PERSONA,
} from '../textos';
import { datosPropuestos, puedeSerAgenteDeIva, tieneRegimenDeIsr } from './propuesta-fiscal-de-empresa';

/**
 * Lo que el formulario de Empresas envía en `secciones['libro-de-compras']`. `undefined` no viaja: en
 * `esAgenteDeRetencionIsr` es «sin contestar» y en `vigenteDesde` es «rige la vigencia de hoy»; `null` en
 * `vigenteDesde` es «desde el inicio».
 */
export interface FiscalesDeEmpresa {
  tipoDePersona: TipoDePersona | null;
  /** `null` es «sin escoger»: no se supone ningún régimen y el servidor exige escogerlo. */
  regimenIva: RegimenDeIva | null;
  regimenIsr: RegimenDeIsrDeEmpresa | null;
  agenteDeRetencionIva: AgenteDeRetencionDeIva;
  esAgenteDeRetencionIsr: boolean | undefined;
  vigenteDesde: string | null | undefined;
}

/** Una empresa nueva no tiene persona ni régimen supuestos: se escogen. El agente de IVA parte en «Ninguno». */
export const fiscalesDeEmpresaPorOmision = (): FiscalesDeEmpresa => ({
  tipoDePersona: null,
  regimenIva: null,
  regimenIsr: null,
  agenteDeRetencionIva: 'ninguno',
  esAgenteDeRetencionIsr: undefined,
  vigenteDesde: undefined,
});

/**
 * Lo guardado pasa al formulario, sin el historial. Si nada se ha guardado, el servidor responde con un formulario
 * vacío que trae «general» y «utilidades»: no se usa, para no suponer el régimen general.
 */
export const fiscalesDeEmpresaDesde = (datos: DatosFiscalesDeEmpresa): FiscalesDeEmpresa =>
  datos.guardado
    ? {
        tipoDePersona: datos.tipoDePersona,
        regimenIva: datos.regimenIva,
        regimenIsr: datos.regimenIsr,
        agenteDeRetencionIva: datos.agenteDeRetencionIva,
        esAgenteDeRetencionIsr: datos.esAgenteDeRetencionIsr,
        vigenteDesde: undefined,
      }
    : fiscalesDeEmpresaPorOmision();

/** Lo que la sección necesita saber de lo guardado para preguntar «¿desde cuándo?». */
export interface ContextoFiscalDeEmpresa {
  guardado: boolean;
  /** Hay facturas en los meses de la vigencia de hoy. */
  hayFacturasHoy: boolean;
}

export const contextoSinGuardar = (): ContextoFiscalDeEmpresa => ({ guardado: false, hayFacturasHoy: false });

export const contextoFiscalDe = (datos: DatosFiscalesDeEmpresa): ContextoFiscalDeEmpresa => ({
  guardado: datos.guardado,
  hayFacturasHoy: datos.historial.some((vigencia) => vigencia.vigenteHasta === null && vigencia.conDocumentos),
});

/** Aplica lo que propone la tabla al régimen y la persona escogidos; el agente de IVA solo lo escoge el régimen general. */
function conPropuesta(fiscales: FiscalesDeEmpresa): FiscalesDeEmpresa {
  const { regimenIva, tipoDePersona } = fiscales;
  if (!regimenIva) return { ...fiscales, agenteDeRetencionIva: 'ninguno', regimenIsr: null };
  const agenteDeRetencionIva = puedeSerAgenteDeIva(regimenIva) ? fiscales.agenteDeRetencionIva : 'ninguno';
  if (!tipoDePersona) {
    return {
      ...fiscales,
      agenteDeRetencionIva,
      regimenIsr: tieneRegimenDeIsr(regimenIva) ? fiscales.regimenIsr : null,
    };
  }
  const propuesta = datosPropuestos(regimenIva, tipoDePersona, fiscales.regimenIsr);
  return {
    ...fiscales,
    agenteDeRetencionIva,
    regimenIsr: propuesta.regimenIsr ?? null,
    esAgenteDeRetencionIsr: propuesta.esAgenteDeRetencionIsr,
  };
}

/** Al cambiar de régimen de IVA el ISR escogido antes no se arrastra: se vuelve a la propuesta de la tabla. */
export const conRegimenDeIva = (fiscales: FiscalesDeEmpresa, regimenIva: RegimenDeIva): FiscalesDeEmpresa =>
  conPropuesta({
    ...fiscales,
    regimenIva,
    regimenIsr: regimenIva === fiscales.regimenIva || !fiscales.tipoDePersona ? fiscales.regimenIsr : null,
  });

export const conTipoDePersona = (fiscales: FiscalesDeEmpresa, tipoDePersona: TipoDePersona): FiscalesDeEmpresa =>
  conPropuesta({ ...fiscales, tipoDePersona });

export const conRegimenDeIsr = (
  fiscales: FiscalesDeEmpresa,
  regimenIsr: RegimenDeIsrDeEmpresa | null,
): FiscalesDeEmpresa => conPropuesta({ ...fiscales, regimenIsr });

/** Cuando la tabla no propone si lleva contabilidad completa, hay que preguntárselo al usuario. */
export function haceFaltaPreguntarLaContabilidad(fiscales: FiscalesDeEmpresa): boolean {
  const { tipoDePersona, regimenIva, regimenIsr } = fiscales;
  if (!tipoDePersona || !regimenIva) return false;
  return datosPropuestos(regimenIva, tipoDePersona, regimenIsr).esAgenteDeRetencionIsr === undefined;
}

type DatosParaLaFicha = Pick<FiscalesDeEmpresa, 'regimenIsr' | 'regimenIva' | 'agenteDeRetencionIva'> & {
  tipoDePersona: TipoDePersona | null;
  esAgenteDeRetencionIsr: boolean | undefined;
};

const SIN_VALOR = '—';
const siONo = (valor: boolean | undefined) => (valor === undefined ? SIN_VALOR : valor ? 'Sí' : 'No');

/** Los datos para la ficha, ya con nombres legibles. */
export function detallesDeEmpresa(fiscales: DatosParaLaFicha): DetalleDeRegistro[] {
  const { tipoDePersona, regimenIsr } = fiscales;
  return [
    { etiqueta: 'Tipo de persona', valor: tipoDePersona ? TIPOS_DE_PERSONA[tipoDePersona] : SIN_VALOR },
    { etiqueta: 'Régimen de IVA', valor: fiscales.regimenIva ? REGIMENES_DE_IVA[fiscales.regimenIva] : SIN_VALOR },
    { etiqueta: 'Régimen de ISR', valor: regimenIsr ? REGIMENES_DE_ISR_DE_EMPRESA[regimenIsr] : 'No aplica' },
    { etiqueta: 'Agente de retención del IVA', valor: AGENTES_DE_RETENCION_DE_IVA[fiscales.agenteDeRetencionIva] },
    {
      etiqueta: TEXTOS_FISCALES.agenteIsrEtiqueta,
      valor: siONo(fiscales.esAgenteDeRetencionIsr),
    },
  ];
}
