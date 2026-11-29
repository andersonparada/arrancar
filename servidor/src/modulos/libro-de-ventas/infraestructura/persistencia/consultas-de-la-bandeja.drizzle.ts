import { and, asc, count, desc, eq, gte, ilike, inArray, isNull, lte, or, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type {
  ClientePorNit,
  ConceptoProponible,
  ConsultasDeLaBandeja,
  FiltroDeLaBandeja,
  PaginacionDeLaBandeja,
  PaginaDeFilasDeLaBandeja,
} from '../../aplicacion/puertos/puertos-de-la-bandeja.js';
import type { TipoDeDocumento } from '../../dominio/tipos-de-documento.js';
import { conceptosDeIngreso } from './conceptos-de-ingreso.tablas.js';
import { documentos } from './documentos.tablas.js';
import { mapeadorDeDteEmitido } from './dte-emitido.mapeador.js';
import { dteEmitidos } from './dte-emitidos.tablas.js';
import { lineasDeDocumento } from './lineas-de-documento.tablas.js';

/** Escapa los comodines de `like` para que la búsqueda sea por el texto tal cual. */
const comoTexto = (busqueda: string): string => `%${busqueda.replace(/[\\%_]/g, '\\$&')}%`;

function porBusqueda(busqueda: string): SQL | undefined {
  const patron = comoTexto(busqueda.trim());
  return or(
    ilike(dteEmitidos.nitReceptor, patron),
    ilike(dteEmitidos.nombreReceptor, patron),
    ilike(dteEmitidos.serie, patron),
    ilike(dteEmitidos.numero, patron),
  );
}

function porFechas({ desde, hasta }: FiltroDeLaBandeja): SQL | undefined {
  return and(
    desde ? gte(dteEmitidos.fechaEmision, desde) : undefined,
    hasta ? lte(dteEmitidos.fechaEmision, hasta) : undefined,
  );
}

function condiciones(filtro: FiltroDeLaBandeja): SQL | undefined {
  return and(
    filtro.estado ? eq(dteEmitidos.estado, filtro.estado) : undefined,
    porFechas(filtro),
    filtro.tipoDte ? eq(dteEmitidos.tipoDte, filtro.tipoDte) : undefined,
    filtro.loteId ? eq(dteEmitidos.loteId, filtro.loteId) : undefined,
    filtro.estadoSat ? eq(dteEmitidos.estadoSat, filtro.estadoSat) : undefined,
    filtro.busqueda?.trim() ? porBusqueda(filtro.busqueda) : undefined,
  );
}

/** Las tablas tienen seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class ConsultasDeLaBandejaDrizzle implements ConsultasDeLaBandeja {
  async listar(
    filtro: FiltroDeLaBandeja,
    { pagina, limite }: PaginacionDeLaBandeja,
  ): Promise<PaginaDeFilasDeLaBandeja> {
    const donde = condiciones(filtro);
    const [cuenta] = await transaccionEnCurso().select({ total: count() }).from(dteEmitidos).where(donde);
    const filas = await transaccionEnCurso()
      .select()
      .from(dteEmitidos)
      .where(donde)
      .orderBy(desc(dteEmitidos.fechaEmision), desc(dteEmitidos.serie), desc(dteEmitidos.numero))
      .limit(limite)
      .offset((pagina - 1) * limite);
    return { filas: filas.map((fila) => mapeadorDeDteEmitido.aEntidad(fila)), total: cuenta?.total ?? 0 };
  }

  async ultimoConceptoDelCliente(clienteId: string): Promise<ConceptoProponible | null> {
    const [fila] = await transaccionEnCurso()
      .select({ id: conceptosDeIngreso.id, tipo: conceptosDeIngreso.tipo })
      .from(lineasDeDocumento)
      .innerJoin(documentos, eq(documentos.id, lineasDeDocumento.documentoId))
      .innerJoin(conceptosDeIngreso, eq(conceptosDeIngreso.id, lineasDeDocumento.conceptoDeIngresoId))
      .where(
        and(
          eq(documentos.clienteId, clienteId),
          eq(conceptosDeIngreso.activo, true),
          isNull(conceptosDeIngreso.claveDeSistema),
        ),
      )
      .orderBy(desc(documentos.creadoEn), desc(lineasDeDocumento.orden))
      .limit(1);
    return fila ?? null;
  }

  async primerConceptoActivo(): Promise<ConceptoProponible | null> {
    const [fila] = await transaccionEnCurso()
      .select({ id: conceptosDeIngreso.id, tipo: conceptosDeIngreso.tipo })
      .from(conceptosDeIngreso)
      .where(and(eq(conceptosDeIngreso.activo, true), isNull(conceptosDeIngreso.claveDeSistema)))
      .orderBy(asc(conceptosDeIngreso.nombre))
      .limit(1);
    return fila ?? null;
  }

  async tipoDelDocumento(documentoId: string): Promise<TipoDeDocumento | null> {
    const [fila] = await transaccionEnCurso()
      .select({ tipo: documentos.tipo })
      .from(documentos)
      .where(eq(documentos.id, documentoId));
    return fila?.tipo ?? null;
  }

  async localidadPorEstablecimiento(codigo: number): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ id: localidades.id })
      .from(localidades)
      .where(and(eq(localidades.codigoEstablecimientoSat, codigo), eq(localidades.activo, true)));
    return fila?.id ?? null;
  }

  async clientesPorNit(nits: readonly string[]): Promise<Map<string, ClientePorNit>> {
    const resultado = new Map<string, ClientePorNit>();
    if (nits.length === 0) return resultado;
    const filas = await transaccionEnCurso()
      .select({ nit: terceros.nit, id: clientes.id, papelActivo: clientes.activo, terceroActivo: terceros.activo })
      .from(clientes)
      .innerJoin(terceros, eq(terceros.id, clientes.terceroId))
      .where(inArray(terceros.nit, [...nits]));
    for (const fila of filas) {
      if (fila.nit) resultado.set(fila.nit, { id: fila.id, activo: fila.papelActivo && fila.terceroActivo });
    }
    return resultado;
  }
}
