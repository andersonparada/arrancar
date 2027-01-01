export type NivelDeHallazgo = 'aviso' | 'bloquea';

/** Algo que quien cierra debe saber (`aviso`) o resolver (`bloquea`) antes de cerrar el mes (§6.11). */
export interface Hallazgo {
  nivel: NivelDeHallazgo;
  codigo: string;
  mensaje: string;
  cantidad: number;
  /** Referencias de lo afectado (por ejemplo «Recepción 3»), para ir a buscarlo; hasta diez. */
  detalle: string[];
  /** El módulo que lo dijo, si no fue Inventarios. */
  modulo?: string;
  /** Dónde se resuelve, si el módulo que lo dijo lo sabe. */
  enlace?: { texto: string; ruta: string };
}

/** Un grupo de cosas que cumple una condición: cuántas son y las primeras referencias. */
export interface GrupoDeReferencias {
  cantidad: number;
  referencias: string[];
}

/** Lo que las consultas encontraron en la base, sin interpretar. */
export interface DatosParaHallazgos {
  cargaInicialAbierta: boolean;
  /** Hay renglones de saldo inicial vigentes. */
  conSaldosIniciales: boolean;
  recepcionesDeDocumentosAnulados: GrupoDeReferencias;
  lineasEnLaBandeja: number;
  /** Ajustes de faltantes y sobrantes que esperan aprobación, con fecha de este mes o anterior (sin las pérdidas). */
  ajustesPorAprobar: number;
  /** Pérdidas de producción por aprobar, con fecha de este mes o anterior. */
  perdidasPorAprobar: GrupoDeReferencias;
  /** Inventarios físicos que siguen en curso, con fecha de este mes o anterior. */
  conteosEnCurso: number;
  /** Solo en diciembre: no hay ningún inventario físico cerrado con fecha de ese año (art. 42 num. 3). */
  sinConteoDelAno: boolean;
  /** El régimen de ISR vigente en el mes; `null` si no aplica o no hay datos fiscales. */
  regimenIsr: string | null;
  /** Traslados que salieron y no se habían recibido al final del mes. */
  trasladosEnTransito: number;
  /** Lotes con existencia al final del mes cuyo vencimiento ya había pasado. */
  lotesVencidos: number;
  /** Líneas marcadas «Requiere factura» que siguen «Pendiente», con fecha de este mes o anterior. */
  faltantesPorFacturar: GrupoDeReferencias;
  /** «Me llegó» anotado sin precio con fecha de este mes o anterior: no ha entrado a la bodega. */
  entradasSinPrecio: GrupoDeReferencias;
  /** «Me llegó» que seguía sin factura al final del mes, con la antigüedad de la más vieja. */
  entradasSinFactura: GrupoDeReferencias & { diasDeLaMasAntigua: number };
  /** Líneas de merma normal de un perecedero, sin acta, con fecha de este mes. */
  mermasPorConfirmar?: GrupoDeReferencias;
}

const concordar = (cantidad: number, uno: string, varios: string): string =>
  `${cantidad} ${cantidad === 1 ? uno : varios}`;

const mesDe = (periodo: string): string => periodo.slice(0, 7);

/** El bloqueo de un mes que no es el siguiente: no se calcula, solo se dice cuál cerrar primero. */
export function hallazgoDeMesAnteriorSinCerrar(siguiente: string): Hallazgo {
  const mensaje = `Primero cierre el mes ${mesDe(siguiente)}: los meses se cierran en orden.`;
  return { nivel: 'bloquea', codigo: 'mes_anterior_sin_cerrar', mensaje, cantidad: 1, detalle: [mesDe(siguiente)] };
}

/** El bloqueo de un mes posterior al mes en curso. */
export function hallazgoDeMesPorLlegar(periodo: string): Hallazgo {
  const mensaje = `El mes ${mesDe(periodo)} todavía no llega: solo se cierra el mes en curso o uno anterior.`;
  return { nivel: 'bloquea', codigo: 'mes_por_llegar', mensaje, cantidad: 1, detalle: [mesDe(periodo)] };
}

/** Cerrar sin aprobarlas dejaría en el inventario algo que ya no existe: bloquea cualquier mes. */
function bloqueoDePerdidas({ cantidad, referencias }: GrupoDeReferencias): Hallazgo[] {
  if (cantidad === 0) return [];
  const mensaje =
    cantidad === 1
      ? 'Hay 1 pérdida de producción por aprobar. Apruébela o rechácela. Si el acta está en trámite, puede aprobarla y completar el soporte después; mientras tanto queda «Requiere factura».'
      : `Hay ${cantidad} pérdidas de producción por aprobar. Apruébelas o rechácelas. Si el acta está en trámite, puede aprobarlas y completar el soporte después; mientras tanto quedan «Requiere factura».`;
  return [{ nivel: 'bloquea', codigo: 'perdidas_por_aprobar', mensaje, cantidad, detalle: referencias }];
}

/** Sin precio la mercadería no está en el inventario: el mes quedaría con menos de lo que hay. */
function bloqueoDeSinPrecio({ cantidad, referencias }: GrupoDeReferencias): Hallazgo[] {
  if (cantidad === 0) return [];
  const entradas = concordar(cantidad, 'entrada anotada sin precio', 'entradas anotadas sin precio');
  const mensaje = `Falta el precio en ${entradas}: la mercadería no ha entrado a la bodega. Escríbalo, o anule lo que no corresponda.`;
  return [{ nivel: 'bloquea', codigo: 'entradas_sin_precio', mensaje, cantidad, detalle: referencias }];
}

/** La mercadería ya está en la bodega con un costo estimado; no frena el cierre. */
function avisoDeSinFactura({
  cantidad,
  referencias,
  diasDeLaMasAntigua,
}: DatosParaHallazgos['entradasSinFactura']): Hallazgo[] {
  if (cantidad === 0) return [];
  const entradas = concordar(cantidad, 'entrada de mercadería sigue', 'entradas de mercadería siguen');
  const mensaje = `${entradas} sin factura (la más antigua, hace ${diasDeLaMasAntigua} días): pídala al proveedor.`;
  return [{ nivel: 'aviso', codigo: 'entradas_sin_factura', mensaje, cantidad, detalle: referencias }];
}

function bloqueos(datos: DatosParaHallazgos): Hallazgo[] {
  const { cargaInicialAbierta, conSaldosIniciales, recepcionesDeDocumentosAnulados: anuladas } = datos;
  const hallazgos: Hallazgo[] = [];
  if (cargaInicialAbierta && conSaldosIniciales) {
    const mensaje =
      'La carga inicial de la empresa sigue abierta y hay saldos iniciales de inventario: ciérrela primero.';
    hallazgos.push({ nivel: 'bloquea', codigo: 'carga_inicial_abierta', mensaje, cantidad: 1, detalle: [] });
  }
  if (anuladas.cantidad > 0) {
    const mensaje = `${concordar(anuladas.cantidad, 'recepción vigente viene', 'recepciones vigentes vienen')} de documentos anulados del libro de compras: anúlelas.`;
    hallazgos.push({
      nivel: 'bloquea',
      codigo: 'recepciones_de_documentos_anulados',
      mensaje,
      cantidad: anuladas.cantidad,
      detalle: anuladas.referencias,
    });
  }
  return [...hallazgos, ...bloqueoDePerdidas(datos.perdidasPorAprobar), ...bloqueoDeSinPrecio(datos.entradasSinPrecio)];
}

function aviso(codigo: string, cantidad: number, mensaje: string): Hallazgo[] {
  return cantidad === 0 ? [] : [{ nivel: 'aviso', codigo, mensaje, cantidad, detalle: [] }];
}

/** Los faltantes sin factura anotada ni decisión de no facturar; no frena el cierre. */
function avisoDeFacturas({ cantidad, referencias }: GrupoDeReferencias): Hallazgo[] {
  if (cantidad === 0) return [];
  const faltantes = concordar(
    cantidad,
    'faltante con fecha de este mes o anterior sigue',
    'faltantes con fecha de este mes o anterior siguen',
  );
  const mensaje = `${faltantes} «Pendiente» de factura: anote su factura o indique en el ajuste que no se factura.`;
  return [{ nivel: 'aviso', codigo: 'faltantes_por_facturar', mensaje, cantidad, detalle: referencias }];
}

/** La merma normal de un perecedero sin acta: no frena el cierre; el contador dice qué IVA se declara. */
function avisoDeMermas({ cantidad, referencias }: GrupoDeReferencias): Hallazgo[] {
  if (cantidad === 0) return [];
  const lineas = concordar(cantidad, 'línea de merma normal tiene', 'líneas de merma normal tienen');
  const mensaje = `${lineas} el IVA por confirmar este mes: consulte a su contador. El monto está en el reporte «Ajustes y faltantes».`;
  return [{ nivel: 'aviso', codigo: 'iva_de_merma_por_confirmar', mensaje, cantidad, detalle: referencias }];
}

/** Lo que espera una decisión de quien cierra: la bandeja y los ajustes por aprobar. */
function avisosPendientes(datos: DatosParaHallazgos): Hallazgo[] {
  const { lineasEnLaBandeja: lineas, ajustesPorAprobar: ajustes, conteosEnCurso: conteos } = datos;
  return [
    ...aviso(
      'lineas_por_recibir',
      lineas,
      `${concordar(lineas, 'línea sigue', 'líneas siguen')} en la bandeja «Por recibir» con fecha de este mes o anterior.`,
    ),
    ...aviso(
      'ajustes_por_aprobar',
      ajustes,
      `${concordar(ajustes, 'ajuste espera', 'ajustes esperan')} aprobación con fecha de este mes o anterior: apruébelos o rechácelos antes de cerrar.`,
    ),
    ...aviso(
      'conteos_en_curso',
      conteos,
      `${concordar(conteos, 'inventario físico sigue', 'inventarios físicos siguen')} en curso: ciérrelo o anúlelo antes de cerrar el mes.`,
    ),
  ];
}

/** La ley solo pide el inventario de fin de año a quien tributa sobre utilidades; a los demás solo les conviene. */
const mensajeSinConteo = (regimenIsr: string | null): string =>
  'No hay ningún inventario físico cerrado este año: ' +
  (regimenIsr === 'utilidades'
    ? 'levante el inventario al 31 de diciembre (art. 42 num. 3 de la Ley del ISR).'
    : 'conviene contar las bodegas al 31 de diciembre para saber lo que de verdad hay.');

function avisos(datos: DatosParaHallazgos): Hallazgo[] {
  const { trasladosEnTransito: traslados, lotesVencidos: lotes, sinConteoDelAno } = datos;
  return [
    ...avisosPendientes(datos),
    ...avisoDeFacturas(datos.faltantesPorFacturar),
    ...avisoDeSinFactura(datos.entradasSinFactura),
    ...avisoDeMermas(datos.mermasPorConfirmar ?? { cantidad: 0, referencias: [] }),
    ...aviso('sin_conteo_en_el_ano', sinConteoDelAno ? 1 : 0, mensajeSinConteo(datos.regimenIsr)),
    ...aviso(
      'traslados_en_transito',
      traslados,
      `${concordar(traslados, 'traslado va', 'traslados van')} en tránsito: queda como «En tránsito interno» en las existencias del cierre.`,
    ),
    ...aviso(
      'lotes_vencidos',
      lotes,
      `${concordar(lotes, 'lote vencido tiene', 'lotes vencidos tienen')} existencia: considere el deterioro.`,
    ),
  ];
}

/** Los hallazgos de Inventarios sobre un mes que sí se calcula: primero los bloqueos y luego los avisos. */
export function hallazgosDelCierre(datos: DatosParaHallazgos): Hallazgo[] {
  return [...bloqueos(datos), ...avisos(datos)];
}
