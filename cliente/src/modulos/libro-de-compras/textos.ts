/** Nombres de las ventanas y del menú del módulo Libro de compras, y de las opciones de sus datos fiscales. */

export const NOMBRE_LIBRO_DE_COMPRAS = 'Libro de compras';

export const VENTANAS_LIBRO_DE_COMPRAS = {
  conceptosDeGasto: {
    titulo: 'Conceptos de gasto',
    descripcion: 'Los rubros en que se clasifican las compras de la empresa.',
    nuevo: 'Nuevo concepto de gasto',
    editar: 'Editar concepto de gasto',
  },
  combustibles: {
    titulo: 'Combustibles',
    descripcion: 'Los combustibles que compra la empresa y la historia de su tasa de IDP por galón.',
    nuevo: 'Nuevo combustible',
    editar: 'Editar combustible',
  },
  // generador: ventanas
} as const;

/** Título de las secciones que este módulo aporta a Empresas y Proveedores. */
export const TITULO_SECCION_FISCAL = 'Datos fiscales del libro de compras';

// Las listas van en orden de nombre, con la opción «ninguno» primero.
const DEROGADO = '(derogado, solo para períodos anteriores)';

export const REGIMENES_DE_IVA = {
  contribuyente_agropecuario: `Contribuyente agropecuario ${DEROGADO}`,
  general: 'General',
  no_afiliado: 'No afiliado al IVA',
  pequeno_contribuyente: 'Pequeño contribuyente',
  pequeno_contribuyente_electronico: `Pequeño contribuyente electrónico ${DEROGADO}`,
  primario_pecuario: 'Primario pecuario',
} as const;

/** Una línea de ayuda debajo del régimen de IVA escogido. */
export const AYUDA_DE_REGIMEN_DE_IVA = {
  contribuyente_agropecuario:
    'Solo persona individual. Lo derogó el Decreto 31-2024: sirve solo para registrar períodos anteriores a su derogación.',
  general: 'Cobra IVA en sus ventas y descuenta el IVA de sus compras (crédito fiscal); declara cada mes.',
  no_afiliado: 'No está afiliada al IVA: no cobra IVA ni lo acredita.',
  pequeno_contribuyente: 'Paga una cuota sobre sus ventas; el IVA de sus compras no le da crédito.',
  pequeno_contribuyente_electronico:
    'Lo derogó el Decreto 31-2024: sirve solo para registrar períodos anteriores a su derogación. El IVA de sus compras no le da crédito.',
  primario_pecuario:
    'Régimen especial del Decreto 31-2024 (primario o pecuario): por las ventas de ese régimen hace un pago definitivo en lugar de IVA e ISR; sus facturas no dan crédito fiscal.',
} as const;

export const TIPOS_DE_PERSONA = {
  individual: 'Persona individual',
  juridica: 'Persona jurídica (sociedad, asociación…)',
} as const;

export const REGIMENES_DE_ISR_DE_EMPRESA = {
  exento: 'Exento (entidad exenta)',
  opcional_simplificado: 'Opcional simplificado sobre ingresos',
  utilidades: 'Sobre las utilidades',
} as const;

/** Una línea de ayuda debajo del régimen de ISR escogido. Sin cifras de ley: esas las actualiza soporte. */
export const AYUDA_DE_REGIMEN_DE_ISR_DE_EMPRESA = {
  exento:
    'Condición de la entidad que la ley exime, y solo de las rentas que la ley señala. La exención debe estar reconocida por la SAT. Si duda de que la suya lo sea, consulte a su contador.',
  opcional_simplificado:
    'Paga cada mes un porcentaje de sus ingresos (uno menor sobre el primer tramo de cada mes y otro sobre el resto), por retención de quien le compra o directamente. Si cambia entre este régimen y el de utilidades, el cambio rige desde el 1 de enero siguiente.',
  utilidades:
    'Paga un porcentaje sobre la utilidad del año, con pagos trimestrales a cuenta y declaración anual. Exige contabilidad completa.',
} as const;

export const REGIMENES_DE_ISR_DE_PROVEEDOR = {
  exento: 'Exento',
  no_domiciliado: 'No domiciliado',
  opcional_simplificado: 'Opcional simplificado sobre ingresos',
  utilidades: 'Sobre las utilidades',
} as const;

const DEROGADO_DEL_PROVEEDOR = '(derogado, solo para facturas anteriores)';

// En orden de nombre, que es el de los selectores.
export const REGIMENES_DE_IVA_DE_PROVEEDOR = {
  contribuyente_agropecuario: 'Contribuyente agropecuario (derogado)',
  general: 'General',
  no_domiciliado: 'No domiciliado',
  pequeno_contribuyente: 'Pequeño contribuyente',
  pequeno_contribuyente_electronico: 'Pequeño contribuyente electrónico (derogado)',
  pecuario: 'Productor pecuario (Decreto 31-2024)',
  primario: 'Productor primario (Decreto 31-2024)',
  sin_inscripcion: 'Sin inscripción',
} as const;

/** Una línea de ayuda por régimen de IVA del proveedor. */
export const AYUDA_DE_REGIMEN_DE_IVA_DE_PROVEEDOR = {
  contribuyente_agropecuario: `Su factura no da crédito fiscal ${DEROGADO_DEL_PROVEEDOR}.`,
  general: 'Su factura da crédito fiscal; se le retiene el IVA si usted es agente de retención y él no.',
  no_domiciliado: 'Vive o factura fuera del país: se le retiene el ISR de no domiciliado.',
  pecuario: 'Productor del Decreto 31-2024: su factura no da crédito ni se le retiene.',
  pequeno_contribuyente: 'Paga una cuota sobre sus ventas: su factura no da crédito fiscal.',
  pequeno_contribuyente_electronico: `Su factura no da crédito fiscal ${DEROGADO_DEL_PROVEEDOR}.`,
  primario: 'Productor del Decreto 31-2024: su factura no da crédito ni se le retiene.',
  sin_inscripcion: 'Persona que no factura: se le emite factura especial.',
} as const;

export const AGENTES_DE_RETENCION_DE_IVA = {
  ninguno: 'Ninguno',
  contribuyente_especial: 'Contribuyente especial',
  exportador: 'Exportador (habitual inscrito en la SAT o del Decreto 29-89)',
  otro: 'Otro (designado por la SAT o por la ley)',
  sector_publico: 'Sector público',
} as const;

/** Textos y avisos de los datos fiscales. */
export const TEXTOS_FISCALES = {
  agenteIsrEtiqueta: 'Lleva contabilidad completa (retiene ISR a proveedores del régimen opcional simplificado)',
  agenteIsrAyuda:
    'Por ley (Decreto 10-2012, art. 47), quien lleva contabilidad completa retiene ISR a los proveedores del régimen opcional simplificado. No requiere calificación de la SAT. La retención a trabajadores y a no residentes es otra y no depende de esta casilla.',
  preguntaContabilidad: '¿Lleva contabilidad completa?',
  preguntaContabilidadAyuda:
    'Toda sociedad la lleva; un comerciante individual debe llevarla si su activo pasa del límite que fija el Código de Comercio. Si es productor agropecuario individual, la lleva si está en el régimen sobre utilidades. Quien la lleva retiene ISR a los proveedores del régimen opcional simplificado (Decreto 10-2012, art. 47). Si no sabe, pregunte a su contador.',
  agenteIsrAviso: 'Desmárquela solo si su contador lo confirma.',
  regimenIvaSinEscogerAyuda: 'Escoja el régimen con el que su empresa está inscrita en la SAT para el IVA.',
  tipoDePersonaAyuda:
    'No cambia con el tiempo: es el mismo en todas las vigencias. Otro tipo de persona sería otro NIT.',
  isrDelProveedorNoAplicaAyuda: 'Este régimen de IVA no tiene régimen de ISR aparte.',
  isrDelNoDomiciliadoAyuda: 'Un proveedor no domiciliado siempre lleva el régimen de no domiciliado.',
  agenteDelProveedorNoAplicaAyuda: 'Solo un proveedor del régimen general puede ser agente de retención del IVA.',
  retieneIvaNoAplicaAyuda: 'Solo al régimen general se le retiene el IVA general.',
  retieneIvaDeAgenteAyuda: 'Un agente de retención hace su propia retención: normalmente no se le retiene.',
  retieneIsrNoAplicaAyuda: 'Sin régimen de ISR no hay ISR que retener.',
  derogadoAvisoDelProveedor:
    'Este régimen ya no existe: déjelo solo si el proveedor tiene facturas de antes de su derogación.',
  isrNoAplicaAyuda: 'Con este régimen no se elige régimen de ISR aparte; consulte a su contador si tiene dudas.',
  agenteIvaNoAplicaAyuda:
    'En Arrancar, solo una empresa del régimen general se marca como agente de retención del IVA.',
  agenteIvaAyuda:
    'Déjelo en «Ninguno» salvo que lo sea: ser agente de retención del IVA lo decide la SAT (contribuyente especial, exportador calificado por la SAT u otro designado) o la ley (sector público, operadores de tarjetas de crédito y débito). Exportar no basta. Si duda, consulte su constancia del RTU.',
  seLeRetieneIsrAyuda: 'No se retiene si la factura dice «Sujeto a pago directo ISR».',
  productoAgropecuarioAyuda:
    'Solo productos en estado natural (café sin tostar, azúcar sin refinar, banano, cardamomo, leche, ganado…). Los insumos industrializados (concentrados, fertilizantes, medicinas) no lo son. Afecta la retención de los exportadores.',
} as const;

/** La pregunta «¿Desde cuándo rigen estos datos?» y los avisos de la sección fiscal de la empresa. */
export const TEXTOS_DE_VIGENCIA = {
  pregunta: '¿Desde cuándo rigen estos datos?',
  primeraVez: 'Es la primera vez: estos datos regirán desde el inicio, para cualquier período anterior o posterior.',
  actual: 'Corregir lo registrado',
  actualAyuda: 'Los datos estaban mal: se corrigen en la vigencia que rige hoy y no se crea una nueva.',
  mes: 'Cambió a partir de un mes',
  mesAyuda: 'Lo anterior no se toca. Estos datos rigen desde el mes que escoja hasta la próxima vigencia que haya.',
  inicio: 'Desde el inicio',
  inicioAyuda: 'Rigen para todos los períodos, desde siempre, hasta el primer cambio que ya esté registrado.',
  elMes: 'Mes desde el que rigen',
} as const;

/** Aviso, sin bloquear, cuando el régimen de IVA que rige hoy ya no existe. */
export const TEXTOS_DE_REGIMEN_DEROGADO = {
  ficha:
    'El régimen de IVA que rige hoy ya no existe (lo derogó el Decreto 31-2024) y el traslado a otro régimen fue obligatorio. Si su empresa ya cambió de régimen, edite la empresa y registre el cambio con «Cambió a partir de un mes».',
  formulario:
    'Este régimen ya no existe (lo derogó el Decreto 31-2024) y el traslado a otro régimen fue obligatorio. Déjelo solo para registrar períodos anteriores; para lo de hoy escoja el régimen vigente de su empresa.',
} as const;

export const TEXTOS_DE_HISTORIAL = {
  titulo: 'Historial de vigencias',
  vacio: 'Todavía no se han guardado datos fiscales. Edite la empresa para definirlos.',
  vigente: 'vigente',
  desdeElInicio: 'Desde el inicio',
  base: 'Es la vigencia base: no se quita.',
  conDocumentos: 'Tiene facturas registradas: no se puede quitar.',
} as const;
