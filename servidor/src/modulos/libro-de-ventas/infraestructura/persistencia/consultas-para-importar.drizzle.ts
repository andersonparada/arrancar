import { and, eq, inArray, isNotNull, or, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { ClientePorNit, ConsultasParaImportar } from '../../aplicacion/puertos/puertos-de-la-bandeja.js';
import { ocupaSuNumero } from './documentos.restricciones-de-otro-mes.js';
import { documentos } from './documentos.tablas.js';

const TAMANO_DE_TANDA = 1000;

function tandas<T>(elementos: readonly T[]): T[][] {
  const resultado: T[][] = [];
  for (let i = 0; i < elementos.length; i += TAMANO_DE_TANDA) resultado.push(elementos.slice(i, i + TAMANO_DE_TANDA));
  return resultado;
}

/**
 * El documento ocupa la autorización de la factura que vale: la sustituta o, sin ella, la suya. La rechazada que se
 * sustituyó no se enlaza (una fila de la bandeja por documento): entra descartada (`sustituidasEnElLibro`).
 */
function anotarLasDeCadaUno(
  destino: Map<string, string>,
  filas: readonly { id: string; autorizacion: string | null; sustituta: string | null }[],
): void {
  for (const { id, autorizacion, sustituta } of filas) {
    const vale = sustituta ?? autorizacion;
    if (vale) destino.set(vale, id);
  }
}

/** Consultas en lote de la carga de un archivo. RLS limita los documentos a la empresa y los clientes a la cuenta. */
export class ConsultasParaImportarDrizzle implements ConsultasParaImportar {
  /** Lo vigente y lo anulado en la SAT ocupan su autorización; lo anulado por error de captura la libera. */
  async documentosQueOcupan(autorizaciones: readonly string[]): Promise<Map<string, string>> {
    const resultado = new Map<string, string>();
    for (const tanda of tandas(autorizaciones)) {
      const filas = await transaccionEnCurso()
        .select({
          id: documentos.id,
          autorizacion: documentos.autorizacionFel,
          sustituta: documentos.sustitutaAutorizacionFel,
        })
        .from(documentos)
        .where(
          and(
            or(inArray(documentos.autorizacionFel, tanda), inArray(documentos.sustitutaAutorizacionFel, tanda)),
            ocupaSuNumero(documentos),
          ),
        );
      anotarLasDeCadaUno(resultado, filas);
    }
    return resultado;
  }

  async sustituidasEnElLibro(autorizaciones: readonly string[]): Promise<Map<string, string>> {
    const resultado = new Map<string, string>();
    for (const tanda of tandas(autorizaciones)) {
      const filas = await transaccionEnCurso()
        .select({
          autorizacion: documentos.autorizacionFel,
          serie: documentos.sustitutaSerie,
          numero: documentos.sustitutaNumero,
        })
        .from(documentos)
        .where(
          and(
            inArray(documentos.autorizacionFel, tanda),
            isNotNull(documentos.sustitutaAutorizacionFel),
            ocupaSuNumero(documentos),
          ),
        );
      for (const fila of filas) resultado.set(fila.autorizacion!, `${fila.serie}-${fila.numero}`);
    }
    return resultado;
  }

  /** Pregunta a la función `security definer`: responde solo sí o no y solo por las demás empresas de la cuenta. */
  async registradasEnOtraEmpresa(autorizaciones: readonly string[]): Promise<Set<string>> {
    const resultado = new Set<string>();
    for (const tanda of tandas(autorizaciones)) {
      const filas = await transaccionEnCurso().execute<{ autorizacion: string }>(
        sql`select a::text as autorizacion from unnest(string_to_array(${tanda.join(',')}, ',')::uuid[]) as a where libro_de_ventas.autorizacion_registrada_fuera(a)`,
      );
      for (const { autorizacion } of filas.rows) resultado.add(autorizacion);
    }
    return resultado;
  }

  async clientesPorNit(nits: readonly string[]): Promise<Map<string, ClientePorNit>> {
    const resultado = new Map<string, ClientePorNit>();
    for (const tanda of tandas(nits)) {
      const filas = await transaccionEnCurso()
        .select({ nit: terceros.nit, id: clientes.id, papelActivo: clientes.activo, terceroActivo: terceros.activo })
        .from(clientes)
        .innerJoin(terceros, eq(terceros.id, clientes.terceroId))
        .where(inArray(terceros.nit, tanda));
      for (const fila of filas) {
        if (fila.nit) resultado.set(fila.nit, { id: fila.id, activo: fila.papelActivo && fila.terceroActivo });
      }
    }
    return resultado;
  }
}
