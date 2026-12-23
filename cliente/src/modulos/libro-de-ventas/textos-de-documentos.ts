import type {
  CausaDeAnulacion,
  ClaseFiscal,
  DestinoDeDocumento,
  TipoDeDocumento,
  TipoDeIdentificacion,
  TipoDeLinea,
} from './servicios/documentos.api';
import type { ClaseDeLiquidacion } from './servicios/liquidaciones.tipos';

export const VENTANA_DE_DOCUMENTOS = {
  titulo: 'Documentos de venta',
  descripcion: 'Facturas, notas y recibos que la empresa emitió, por período.',
  registrar: 'Nuevo documento',
  tituloDelRegistro: 'Registrar un documento de venta',
  ficha: 'Documento de venta',
} as const;

/** Los nombres que usa el usuario; los dos derogados se avisan en el selector. */
export const TIPOS_DE_DOCUMENTO: Record<TipoDeDocumento, string> = {
  factura: 'Factura',
  factura_cambiaria: 'Factura cambiaria',
  factura_pequeno_contribuyente: 'Factura de pequeño contribuyente',
  factura_pequeno_contribuyente_electronico: 'Factura de pequeño contribuyente electrónico (derogada)',
  factura_contribuyente_agropecuario: 'Factura de contribuyente agropecuario (derogada)',
  factura_primario_pecuario: 'Factura de primario y pecuario',
  factura_especial_recibida: 'Factura especial (la emitió el comprador)',
  nota_de_credito: 'Nota de crédito',
  nota_de_debito: 'Nota de débito',
  nota_de_abono: 'Nota de abono',
  recibo: 'Recibo',
};

/** Cómo se llama cada documento en un título corto («Factura A-123»). */
export const NOMBRE_CORTO_DE_DOCUMENTO: Record<TipoDeDocumento, string> = {
  factura: 'Factura',
  factura_cambiaria: 'Factura cambiaria',
  factura_pequeno_contribuyente: 'Factura de pequeño contribuyente',
  factura_pequeno_contribuyente_electronico: 'Factura de pequeño contribuyente',
  factura_contribuyente_agropecuario: 'Factura de contribuyente agropecuario',
  factura_primario_pecuario: 'Factura de primario y pecuario',
  factura_especial_recibida: 'Factura especial',
  nota_de_credito: 'Nota de crédito',
  nota_de_debito: 'Nota de débito',
  nota_de_abono: 'Nota de abono',
  recibo: 'Recibo',
};

export const DESTINOS_DE_DOCUMENTO: Record<DestinoDeDocumento | 'ninguno', string> = {
  'cuentas-por-cobrar': 'En cuentas por cobrar',
  ninguno: 'Sin cartera',
};

export const CLASES_FISCALES: Record<ClaseFiscal, string> = {
  gravada: 'Gravada (con IVA)',
  exenta: 'Exenta',
  exportacion: 'Exportación',
  no_afecta: 'No afecta',
};

export const TIPOS_DE_LINEA: Record<TipoDeLinea, string> = { bien: 'Bien', servicio: 'Servicio' };

export const TIPOS_DE_IDENTIFICACION: Record<TipoDeIdentificacion, string> = {
  nit: 'NIT',
  cui: 'CUI (DPI)',
  extranjero: 'Extranjero',
  cf: 'Consumidor final (CF)',
};

export const CAUSAS_DE_ANULACION: Record<CausaDeAnulacion, string> = {
  error_de_captura: 'Error al registrarlo',
  fel_anulada_en_la_sat: 'Anulado por el emisor (SAT o talonario)',
  no_corresponde_a_la_empresa: 'No corresponde a la empresa',
};

/** Lo que pasa con el número si el documento no era de esta empresa (respuesta del usuario, 2026-11-24). */
export const AYUDA_DE_NO_CORRESPONDE =
  'El documento no era de esta empresa: su número queda libre para registrar otro. Queda guardado quién lo anuló y por qué.';

export const AYUDA_DE_ANULAR =
  'Anular el registro no anula el DTE en la SAT: mientras siga vigente allá, su IVA cuenta. Si ya lo anuló allá, escoja «Anulado por el emisor (SAT o talonario)». Si solo se equivocó al capturar, anúlelo aquí y registre de nuevo el documento correcto; la nota de crédito es para ventas que sí se hicieron y cambiaron.';

export const FORMULARIO_DE_DOCUMENTO = {
  registrar: 'Registrar documento',
  cancelar: 'Cancelar',
  consumidorFinal: 'Sin cliente: se registra a consumidor final (CF).',
  sinClientes:
    'No se pudo leer la lista de clientes (puede que no tenga permiso para verlos). Puede registrar a consumidor final.',
  ayudaDelTotal: 'El total de cada línea incluye el IVA. El sistema calcula el IVA y el desglose al registrar.',
  ayudaDeLaFel: 'Solo si el documento es electrónico: copie la autorización del DTE tal como sale.',
  ayudaDeLaFacturaAnterior: 'Úsela si la factura es de antes de empezar con este sistema.',
  sinFacturasDelCliente:
    'Este cliente no tiene facturas vigentes registradas. Puede usar los datos de una factura anterior.',
  sinCliente: 'Sin cliente: se buscan las facturas de consumidor final.',
  sinFacturasDeConsumidorFinal:
    'No hay facturas vigentes de consumidor final. Puede usar los datos de una factura anterior.',
  sinCoincidencias: 'Ninguna factura vigente coincide con esa serie o número.',
  errorAlBuscarFacturas:
    'No se pudieron leer las facturas. Revise su conexión y pulse «Reintentar»; si sigue igual, use los datos de una factura anterior.',
  hayMasFacturas: 'Se muestran las más recientes. Para otra, escriba su serie o número en el buscador.',
  derogado: 'Ese tipo de documento ya no existe: solo se registra si el documento es de antes de su derogación.',
} as const;

/** Cómo se liquidó el documento, como lo lee el usuario. */
export const CLASES_DE_LIQUIDACION: Record<ClaseDeLiquidacion, string> = {
  contado_caja: 'Cobrado en caja',
  valores_por_depositar: 'Efectivo o cheques por depositar',
  contado_banco: 'Cobrado por banco',
  tarjeta_por_liquidar: 'Tarjeta por liquidar',
  por_cobrar_sin_cartera: 'Por cobrar sin cartera',
  compensacion: 'Compensación',
  en_especie: 'En especie',
  sin_contraprestacion: 'Sin contraprestación',
  devuelto_caja: 'Devuelto de caja',
  devuelto_valores_por_depositar: 'Devuelto de efectivo o cheques por depositar',
  devuelto_banco: 'Devuelto por banco',
  reverso_tarjeta_por_liquidar: 'Reverso de tarjeta por liquidar',
  rebaja_por_cobrar_sin_cartera: 'Rebaja de lo por cobrar sin cartera',
  saldo_a_favor_sin_cartera: 'Saldo a favor del cliente',
};

export const DESTINOS_DEL_DINERO = {
  devolver: 'Devolver el dinero',
  saldo_a_favor: 'Dejarlo a favor del cliente',
} as const;

export const REFLEJAR_ANULACION = {
  boton: 'Reflejar anulación de la SAT',
  titulo: 'Reflejar anulación de la SAT',
  mensaje:
    'La SAT ya anuló este DTE y la cartera donde está su cargo está apagada. Se anulará el registro en el libro; el cargo en la cartera lo resolverá ella al reactivarse. Solo se acepta si la bandeja de la SAT trae el DTE como anulado.',
  exito: 'Anulación de la SAT reflejada en el libro.',
  pendiente: 'Anulación pendiente en el destino',
} as const;

export const VENTANA_DE_FESP_A_PERSONA_JURIDICA = {
  titulo: 'Factura especial de una persona jurídica',
  explicacion:
    'La factura especial es para ventas de personas individuales (art. 52); una empresa persona jurídica no suele ser la vendedora. Si aun así debe registrarla, escriba el motivo: quedará en la auditoría.',
  motivo: 'Motivo',
  confirmar: 'Registrar de todos modos',
} as const;
