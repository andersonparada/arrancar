/**
 * Ayuda ampliada de los datos fiscales de la empresa (el «Más información» bajo cada campo). Sin cifras de ley:
 * esas son parámetros que soporte actualiza. No supone régimen ni que la empresa sea agente de retención.
 */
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
      'Es la forma en que su empresa paga el impuesto sobre la renta. Solo se elige con el régimen general de IVA o con «No afiliado al IVA»; con los demás regímenes de IVA no se elige aparte. Si duda, consulte a su contador.',
    donde: EN_EL_RTU,
  },
  agenteDeRetencionIva: {
    texto:
      'Agente de retención del IVA es quien, al pagar a un proveedor, le retiene IVA y lo entrega a la SAT. No se es por exportar ni por llevar contabilidad completa: lo decide la SAT (contribuyente especial u otro designado) o la ley (sector público; exportador habitual inscrito en la SAT o del Decreto 29-89). Si no está seguro, déjelo en «Ninguno» y consulte su constancia.',
    donde: EN_EL_RTU,
  },
} as const;
