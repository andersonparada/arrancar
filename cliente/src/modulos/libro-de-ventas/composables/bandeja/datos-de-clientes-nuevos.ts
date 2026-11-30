import type { ClienteNuevoPedido } from '../../servicios/dte-emitidos.api';
import type { ClienteNuevo } from './datos-de-la-bandeja';

export const LARGO_DE_NOMBRES = 80;
export const LARGO_DE_APELLIDOS = 80;
export const LARGO_DE_RAZON_SOCIAL = 150;

export type TipoDePersonaDelCliente = 'individual' | 'juridica';

/** Lo que el usuario ve y edita de un cliente nuevo; cada tipo de persona guarda lo que se escribió en él. */
export interface EdicionDeClienteNuevo {
  nit: string;
  nombreDelDte: string;
  filas: number;
  tipo: TipoDePersonaDelCliente;
  nombres: string;
  apellidos: string;
  razonSocial: string;
  /** El nombre del DTE no separa nombres de apellidos: puede ser el de un negocio. Se revisa contra el RTU. */
  revisarContraElRtu: boolean;
}

export type EdicionPorNit = Record<string, EdicionDeClienteNuevo>;
export type ProblemasDelCliente = Partial<Record<'nombres' | 'apellidos' | 'razonSocial', string>>;

const PARECE_EMPRESA = /\b(S\.?\s?A\.?|SOCIEDAD|LTDA\.?|LIMITADA|ASOCIACI[OÓ]N|FUNDACI[OÓ]N|COOPERATIVA|IGLESIA)\b/i;

/** «Pérez, Ana» se separa; sin coma todo va a los nombres para que el usuario lo corrija. */
function partirElNombre(nombre: string): { nombres: string; apellidos: string; conComa: boolean } {
  const [antes, ...despues] = nombre.split(',');
  if (!despues.length) return { nombres: nombre.trim(), apellidos: '', conComa: false };
  return { nombres: despues.join(',').trim(), apellidos: (antes ?? '').trim(), conComa: true };
}

/** Una propuesta para confirmar: el nombre del DTE como razón social si parece empresa, o como persona. */
export function edicionNueva(cliente: ClienteNuevo): EdicionDeClienteNuevo {
  const persona = partirElNombre(cliente.nombre);
  const empresa = PARECE_EMPRESA.test(cliente.nombre);
  return {
    nit: cliente.nit,
    nombreDelDte: cliente.nombre,
    filas: cliente.filas,
    tipo: empresa ? 'juridica' : 'individual',
    nombres: persona.nombres,
    apellidos: persona.apellidos,
    razonSocial: cliente.nombre.trim(),
    revisarContraElRtu: !empresa && !persona.conComa,
  };
}

/** La edición para los clientes de ahora: conserva lo escrito, agrega los NIT nuevos y suelta los que ya no están. */
export function edicionInicial(clientes: readonly ClienteNuevo[], actual: EdicionPorNit): EdicionPorNit {
  const edicion: EdicionPorNit = {};
  for (const cliente of clientes) {
    const previa = actual[cliente.nit];
    edicion[cliente.nit] = previa ? { ...previa, filas: cliente.filas } : edicionNueva(cliente);
  }
  return edicion;
}

/** `obligatorio` es cómo se llama el campo si no puede quedar vacío (para decir «Escriba …»). */
function problemaDeTexto(valor: string, largo: number, obligatorio?: string): string | undefined {
  const texto = valor.trim();
  if (obligatorio && !texto) return `Escriba ${obligatorio}.`;
  if (texto.length > largo) return `Máximo ${largo} caracteres (tiene ${texto.length}). Acórtelo.`;
  return undefined;
}

/** Qué campo está mal y cómo corregirlo; vacío si todo está bien. Solo cuenta lo del tipo elegido. */
export function problemasDelClienteNuevo(edicion: EdicionDeClienteNuevo): ProblemasDelCliente {
  if (edicion.tipo === 'juridica') {
    const razon = problemaDeTexto(edicion.razonSocial, LARGO_DE_RAZON_SOCIAL, 'la razón social');
    return razon ? { razonSocial: razon } : {};
  }
  const nombres = problemaDeTexto(edicion.nombres, LARGO_DE_NOMBRES, 'los nombres');
  const apellidos = problemaDeTexto(edicion.apellidos, LARGO_DE_APELLIDOS);
  return { ...(nombres ? { nombres } : {}), ...(apellidos ? { apellidos } : {}) };
}

const tieneProblemas = (cliente: EdicionDeClienteNuevo): boolean =>
  Object.keys(problemasDelClienteNuevo(cliente)).length > 0;

/** Algún cliente nuevo tiene un campo por corregir. */
export const hayProblemas = (edicion: EdicionPorNit): boolean => Object.values(edicion).some(tieneProblemas);

function pedidoDe(edicion: EdicionDeClienteNuevo): ClienteNuevoPedido {
  if (edicion.tipo === 'juridica') return { tipoDePersona: 'juridica', razonSocial: edicion.razonSocial.trim() };
  const apellidos = edicion.apellidos.trim();
  return { tipoDePersona: 'individual', nombres: edicion.nombres.trim(), ...(apellidos ? { apellidos } : {}) };
}

/** Lo que se manda al servidor, por NIT; los que tienen algún campo mal se dejan fuera (el servidor los rechazaría). */
export function clientesNuevosParaEnviar(edicion: EdicionPorNit): Record<string, ClienteNuevoPedido> {
  const pedidos: Record<string, ClienteNuevoPedido> = {};
  for (const cliente of Object.values(edicion)) {
    if (!tieneProblemas(cliente)) pedidos[cliente.nit] = pedidoDe(cliente);
  }
  return pedidos;
}

/** De lo confirmado, solo los NIT de las filas de la tanda: el servidor acepta hasta 100 clientes por solicitud. */
export function clientesNuevosDelLote(
  pedidos: Record<string, ClienteNuevoPedido>,
  filas: readonly { id: string; nitReceptor: string }[],
  lote: readonly string[],
): Record<string, ClienteNuevoPedido> {
  const delLote = new Set(lote);
  const nits = new Set(filas.filter(({ id }) => delLote.has(id)).map(({ nitReceptor }) => nitReceptor));
  return Object.fromEntries(Object.entries(pedidos).filter(([nit]) => nits.has(nit)));
}
