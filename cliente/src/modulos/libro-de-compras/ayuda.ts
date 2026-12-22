/**
 * Textos de ayuda de Libro de compras: la ayuda ampliada de los datos fiscales de la empresa (el «Más información»
 * bajo cada campo) y, con las marcas del generador, la de las pantallas (el botón «¿Cómo se usa?» y los estados
 * vacíos). Sin cifras de ley: esas son parámetros que soporte actualiza. No supone régimen ni que la empresa sea
 * agente de retención.
 */
import type { VacioDeLista } from '@/modulos/core/ayuda/vacio-de-lista';
import type { AyudaDePantalla } from '@/modulos/core/tipos';

const EN_EL_RTU = 'En su constancia del RTU, que se descarga en Agencia Virtual SAT.';

export const CAMPOS_FISCALES = {
  tipoDePersona: {
    texto:
      'Persona individual es usted como comerciante o productor, con su propio NIT. Persona jurídica es una sociedad, asociación u otra entidad con NIT propio. No cambia con el tiempo: otro tipo de persona sería otro NIT.',
    donde: EN_EL_RTU,
  },
  regimenIva: {
    texto:
      'Es el régimen con el que su empresa está inscrita en la SAT para el IVA. De él depende si descuenta el IVA de sus compras y cómo declara. No lo suponga: escoja el que dice su constancia. Si su empresa cambió de régimen, registre el cambio como una vigencia nueva.',
    donde: EN_EL_RTU,
  },
  regimenIsr: {
    texto:
      'Es la forma en que su empresa paga el impuesto sobre la renta. Solo se elige con el régimen general de IVA o con «No afiliado al IVA»; con los demás regímenes de IVA no se elige aparte. «Exento» solo exime las rentas que la ley señala, y la exención debe estar reconocida por la SAT. El cambio entre el régimen sobre utilidades y el opcional simplificado rige desde el 1 de enero siguiente. Si duda, consulte a su contador.',
    donde: EN_EL_RTU,
  },
  agenteDeRetencionIva: {
    texto:
      'Agente de retención del IVA es quien, al pagar a un proveedor, le retiene IVA y lo entrega a la SAT. No se es por exportar ni por llevar contabilidad completa: lo decide la SAT (contribuyente especial, exportador calificado por la SAT u otro designado) o la ley (sector público, operadores de tarjetas de crédito y débito). Si no está seguro, déjelo en «Ninguno» y consulte su constancia.',
    donde:
      'En su constancia del RTU, que se descarga en Agencia Virtual SAT, o en la resolución de la SAT que lo designó.',
  },
} as const;

export const AYUDA_LIBRO_DE_COMPRAS = {
  // generador: ayuda
} satisfies Record<string, AyudaDePantalla>;

export const VACIOS_LIBRO_DE_COMPRAS = {
  // generador: vacios
} satisfies Record<string, VacioDeLista>;
