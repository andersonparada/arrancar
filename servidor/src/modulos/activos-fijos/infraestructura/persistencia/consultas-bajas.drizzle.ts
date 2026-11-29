import { and, asc, eq, ne, type SQL } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { bajaADto } from '../../aplicacion/dto/baja-a-dto.js';
import type { BajaDto, ComponenteDeBajaDto } from '../../aplicacion/dto/baja.dto.js';
import type { ConsultasBajas } from '../../aplicacion/puertos/consultas-bajas.js';
import type { PropiedadesDeBaja } from '../../dominio/baja.js';
import { filaPortadoraDeDocumentos } from './baja-portadora.drizzle.js';
import { datosFiscalesEn } from './datos-fiscales-en.js';
import { mapeadorDeBaja } from './baja.mapeador.js';
import { bajas } from './bajas.tablas.js';
import { activos } from './activos.tablas.js';
import { clases } from './clases.tablas.js';

type FilaDeBaja = typeof bajas.$inferSelect;

/** Los demás bienes del acto (el principal y sus componentes, sin el propio): los que se dieron de baja con el activo. */
async function componentesDe(baja: FilaDeBaja): Promise<Array<ComponenteDeBajaDto & { padreId: string | null }>> {
  return transaccionEnCurso()
    .select({
      activoId: activos.id,
      codigo: activos.codigo,
      descripcion: activos.descripcion,
      padreId: activos.activoPadreId,
    })
    .from(bajas)
    .innerJoin(activos, eq(activos.id, bajas.activoId))
    .where(
      and(
        eq(bajas.numero, baja.numero),
        eq(bajas.anioDeNumero, baja.anioDeNumero),
        eq(bajas.estado, baja.estado),
        ne(bajas.activoId, baja.activoId),
      ),
    )
    .orderBy(asc(activos.codigo));
}

/** Las bajas del acto del mismo estado, como propiedades (para los totales del acta). */
async function delActoDe(baja: FilaDeBaja): Promise<PropiedadesDeBaja[]> {
  const filas = await transaccionEnCurso()
    .select()
    .from(bajas)
    .where(
      and(eq(bajas.numero, baja.numero), eq(bajas.anioDeNumero, baja.anioDeNumero), eq(bajas.estado, baja.estado)),
    );
  return filas.map((fila) => mapeadorDeBaja.aEntidad(fila).instantanea());
}

/** La baja con el acta y la denuncia del acto: las de un componente son las que subió el principal. */
async function conDocumentosDelActo(fila: FilaDeBaja): Promise<PropiedadesDeBaja> {
  const propias = mapeadorDeBaja.aEntidad(fila).instantanea();
  const portadora = await filaPortadoraDeDocumentos(fila);
  if (!portadora) return propias;
  const { acta, denunciaArchivoId } = mapeadorDeBaja.aEntidad(portadora).instantanea();
  return { ...propias, acta, denunciaArchivoId };
}

/** Lecturas de las bajas y ventas; la seguridad por empresa (RLS) limita lo que se ve. */
export class ConsultasBajasDrizzle implements ConsultasBajas {
  async obtener(bajaId: string): Promise<BajaDto> {
    const dto = await this.armar(eq(bajas.id, bajaId));
    if (!dto) throw new RecursoNoEncontrado('La baja');
    return dto;
  }

  deActivo(activoId: string): Promise<BajaDto | null> {
    return this.armar(and(eq(bajas.activoId, activoId), eq(bajas.estado, 'vigente')));
  }

  private async armar(donde: SQL | undefined): Promise<BajaDto | null> {
    const [fila] = await transaccionEnCurso()
      .select({ baja: bajas, activo: activos, claseNombre: clases.nombre, incisoFiscal: clases.incisoFiscal })
      .from(bajas)
      .innerJoin(activos, eq(activos.id, bajas.activoId))
      .innerJoin(clases, eq(clases.id, activos.claseId))
      .where(donde);
    if (!fila) return null;
    const { activo, baja } = fila;
    const demas = await componentesDe(baja);
    return bajaADto(await conDocumentosDelActo(baja), {
      activo: {
        ...{ id: activo.id, codigo: activo.codigo, descripcion: activo.descripcion, cantidad: activo.cantidad },
        ...{ marca: activo.marca, modelo: activo.modelo, numeroDeSerie: activo.numeroDeSerie, placa: activo.placa },
        claseNombre: fila.claseNombre,
      },
      componentes: demas.map(({ padreId: _padre, ...resto }) => resto),
      hijos: demas.filter((otro) => otro.padreId === activo.id).length,
      delActo: await delActoDe(baja),
      incisoFiscal: fila.incisoFiscal,
      ...(await datosFiscalesEn(baja.fecha)),
      esDeTerceros: activo.tipoDeRegistro === 'de_terceros',
      esDeControl: activo.tipoDeRegistro === 'bien_de_control',
    });
  }
}
