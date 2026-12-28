import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import type { Especie } from '../../dominio/especies.js';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  DiagnosticoGuardado,
  PartoGuardado,
  CierreDeLactancia,
  NuevaLactancia,
  PartoVigente,
  RepositorioDiagnosticos,
  RepositorioLactancias,
  RepositorioPartos,
  RepositorioServicios,
  ServicioGuardado,
} from '../../aplicacion/puertos/repositorio-de-reproduccion.js';
import type { Diagnostico, DiagnosticoId } from '../../dominio/diagnostico.js';
import type { Lactancia, MotivoDeCierreDeLactancia } from '../../dominio/lactancia.js';
import type { Parto, PartoId } from '../../dominio/parto.js';
import type { Servicio, ServicioId } from '../../dominio/servicio.js';
import { animales } from './animales.tablas.js';
import { partos, lactancias } from './partos.tablas.js';
import { mapeadorDeDiagnostico, mapeadorDeParto, mapeadorDeServicio } from './reproduccion.mapeador.js';
import { diagnosticos, servicios } from './servicios.tablas.js';

/**
 * Las tablas tienen seguridad por empresa y por la finca de la hembra (RLS de padre): ninguna consulta necesita
 * filtrar por ellas.
 */
export class RepositorioServiciosDrizzle implements RepositorioServicios {
  async buscar(id: ServicioId): Promise<Servicio | null> {
    const [fila] = await transaccionEnCurso().select().from(servicios).where(eq(servicios.id, id.valor));
    return fila ? mapeadorDeServicio.aEntidad(fila) : null;
  }

  async especieDelToro(id: ServicioId): Promise<Especie | null> {
    const { rows } = await transaccionEnCurso().execute<{ especie: Especie | null }>(
      sql`select ganaderia.especie_del_toro_del_servicio(${id.valor}) as especie`,
    );
    return rows[0]?.especie ?? null;
  }

  async buscarPorClave(claveDeCaptura: string): Promise<ServicioGuardado | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(servicios)
      .where(eq(servicios.claveDeCaptura, claveDeCaptura));
    return fila ? { servicio: mapeadorDeServicio.aEntidad(fila), registradoPor: fila.creadoPor } : null;
  }

  async fechasDeLaHembra(hembraId: string): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .select({ fecha: servicios.fecha })
      .from(servicios)
      .where(eq(servicios.hembraId, hembraId));
    return filas.map((fila) => fila.fecha);
  }

  /** `on conflict do nothing` no aborta la transacción: quien llama decide si fue un reintento. */
  async agregar(servicio: Servicio): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .insert(servicios)
      .values(mapeadorDeServicio.aFila(servicio))
      .onConflictDoNothing()
      .returning({ id: servicios.id });
    return filas.length > 0;
  }

  async eliminar(servicio: Servicio): Promise<void> {
    await transaccionEnCurso().delete(servicios).where(eq(servicios.id, servicio.id.valor));
  }
}

export class RepositorioDiagnosticosDrizzle implements RepositorioDiagnosticos {
  async buscar(id: DiagnosticoId): Promise<Diagnostico | null> {
    const [fila] = await transaccionEnCurso().select().from(diagnosticos).where(eq(diagnosticos.id, id.valor));
    return fila ? mapeadorDeDiagnostico.aEntidad(fila) : null;
  }

  async buscarPorClave(claveDeCaptura: string): Promise<DiagnosticoGuardado | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(diagnosticos)
      .where(eq(diagnosticos.claveDeCaptura, claveDeCaptura));
    return fila ? { diagnostico: mapeadorDeDiagnostico.aEntidad(fila), registradoPor: fila.creadoPor } : null;
  }

  async agregar(diagnostico: Diagnostico): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .insert(diagnosticos)
      .values(mapeadorDeDiagnostico.aFila(diagnostico))
      .onConflictDoNothing()
      .returning({ id: diagnosticos.id });
    return filas.length > 0;
  }

  async eliminar(diagnostico: Diagnostico): Promise<void> {
    await transaccionEnCurso().delete(diagnosticos).where(eq(diagnosticos.id, diagnostico.id.valor));
  }
}

/** Un parto nunca se borra: la aplicación solo cambia las columnas de su anulación. */
export class RepositorioPartosDrizzle implements RepositorioPartos {
  async bloquear(partoId: string): Promise<void> {
    await transaccionEnCurso().select({ id: partos.id }).from(partos).where(eq(partos.id, partoId)).for('update');
  }

  async buscar(id: PartoId): Promise<Parto | null> {
    const [fila] = await transaccionEnCurso().select().from(partos).where(eq(partos.id, id.valor));
    return fila ? mapeadorDeParto.aEntidad(fila) : null;
  }

  async buscarPorClave(claveDeCaptura: string): Promise<PartoGuardado | null> {
    const [fila] = await transaccionEnCurso().select().from(partos).where(eq(partos.claveDeCaptura, claveDeCaptura));
    return fila ? { parto: mapeadorDeParto.aEntidad(fila), registradoPor: fila.creadoPor } : null;
  }

  async agregar(parto: Parto): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .insert(partos)
      .values(mapeadorDeParto.aFila(parto))
      .onConflictDoNothing()
      .returning({ id: partos.id });
    return filas.length > 0;
  }

  async guardar(parto: Parto): Promise<void> {
    const { id, estado, anuladoEn, anuladoPor, motivoDeAnulacion } = parto.instantanea();
    await transaccionEnCurso()
      .update(partos)
      .set({ estado, anuladoEn, anuladoPor, motivoDeAnulacion })
      .where(eq(partos.id, id.valor));
  }

  async vigentesDeLaMadre(madreId: string): Promise<PartoVigente[]> {
    return transaccionEnCurso()
      .select({ fecha: partos.fecha, tipo: partos.tipo })
      .from(partos)
      .where(and(eq(partos.madreId, madreId), eq(partos.estado, 'vigente')));
  }

  async criasDelParto(partoId: string): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .select({ id: animales.id })
      .from(animales)
      .where(eq(animales.partoId, partoId));
    return filas.map((fila) => fila.id);
  }
}

const columnasDeLactancia = {
  id: lactancias.id,
  hembraId: lactancias.hembraId,
  partoId: lactancias.partoId,
  desde: lactancias.desde,
  hasta: lactancias.hasta,
  motivoDeCierre: lactancias.motivoDeCierre,
};

export class RepositorioLactanciasDrizzle implements RepositorioLactancias {
  async vigenteDe(hembraId: string): Promise<Lactancia | null> {
    const [fila] = await transaccionEnCurso()
      .select(columnasDeLactancia)
      .from(lactancias)
      .where(and(eq(lactancias.hembraId, hembraId), isNull(lactancias.hasta)));
    return fila ?? null;
  }

  async ultimaDe(hembraId: string): Promise<Lactancia | null> {
    const [fila] = await transaccionEnCurso()
      .select(columnasDeLactancia)
      .from(lactancias)
      .where(eq(lactancias.hembraId, hembraId))
      .orderBy(desc(lactancias.desde))
      .limit(1);
    return fila ?? null;
  }

  async abrir({ hembraId, partoId, desde }: NuevaLactancia): Promise<void> {
    await transaccionEnCurso()
      .insert(lactancias)
      .values({ empresaId: deLaTransaccion.empresa(), hembraId, partoId, desde });
  }

  async cerrar(lactanciaId: string, cierre: { hasta: string; motivo: MotivoDeCierreDeLactancia }): Promise<void> {
    await transaccionEnCurso()
      .update(lactancias)
      .set({ hasta: cierre.hasta, motivoDeCierre: cierre.motivo })
      .where(eq(lactancias.id, lactanciaId));
  }

  async reabrirLaCerradaEl(hembraId: string, hasta: string, herencia: CierreDeLactancia): Promise<Lactancia | null> {
    const [fila] = await transaccionEnCurso()
      .update(lactancias)
      .set({ hasta: herencia.hasta, motivoDeCierre: herencia.motivoDeCierre })
      .where(and(eq(lactancias.hembraId, hembraId), eq(lactancias.hasta, hasta), eq(lactancias.motivoDeCierre, 'otro')))
      .returning(columnasDeLactancia);
    return fila ?? null;
  }

  async eliminarDelParto(partoId: string): Promise<Lactancia | null> {
    const [fila] = await transaccionEnCurso()
      .delete(lactancias)
      .where(eq(lactancias.partoId, partoId))
      .returning(columnasDeLactancia);
    return fila ?? null;
  }
}
