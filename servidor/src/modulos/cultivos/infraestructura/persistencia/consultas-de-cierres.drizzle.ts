import { desc, eq } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { AjusteDeRentaDto, CierreDeCicloDto, MetodoDelCierre } from '../../aplicacion/dto/cierre.dto.js';
import type { ConsultasDeCierres } from '../../aplicacion/puertos/cierres.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { unidades } from '../../../inventarios/infraestructura/persistencia/unidades.tablas.js';
import { contratos } from '../../../parcelas/infraestructura/persistencia/contratos.tablas.js';
import { ajustesDeRentaAlCerrar } from './ajustes-de-renta-al-cerrar.tablas.js';
import { cierresDeCiclo } from './cierres-de-ciclo.tablas.js';

type Fila = typeof cierresDeCiclo.$inferSelect;

const metodoDe = (fila: Fila): MetodoDelCierre => ({
  coproductoAparte: fila.coproductoAparte,
  subproductoAparte: fila.subproductoAparte,
  sinProduccionEsperada: fila.sinProduccionEsperada,
  origen: fila.origenDelMetodo,
});

function aDto(fila: Fila, ajustes: AjusteDeRentaDto[]): CierreDeCicloDto {
  return {
    id: fila.id,
    cicloId: fila.cicloId,
    fecha: fila.fecha,
    estado: fila.estado,
    costoReal: fila.costoReal,
    costoProvisional: fila.costoProvisional,
    perdidas: fila.perdidas,
    diferencia: fila.diferencia,
    ajustado: fila.ajustado,
    deterioro: fila.deterioro,
    absorbido: fila.absorbido,
    aResultados: fila.aResultados,
    documentosDeInventarioIds: [fila.documentoAdicionalId, fila.documentoDeRebajaId].filter(
      (id): id is string => id !== null,
    ),
    ajustesDeRenta: ajustes,
    preciosDeReferencia: fila.preciosDeReferencia,
    metodo: metodoDe(fila),
    fechaDeReversion: fila.fechaDeAnulacion,
    motivoDeReversion: fila.motivoDeAnulacion,
  };
}

async function ajustesDe(cierreId: string): Promise<AjusteDeRentaDto[]> {
  const filas = await transaccionEnCurso()
    .select({
      ajuste: ajustesDeRentaAlCerrar,
      numero: contratos.numero,
      arrendante: contratos.contraparte,
      articuloNombre: articulos.nombre,
      unidad: unidades.nombre,
    })
    .from(ajustesDeRentaAlCerrar)
    .innerJoin(contratos, eq(ajustesDeRentaAlCerrar.contratoId, contratos.id))
    .innerJoin(articulos, eq(ajustesDeRentaAlCerrar.articuloId, articulos.id))
    .innerJoin(unidades, eq(articulos.unidadBaseId, unidades.id))
    .where(eq(ajustesDeRentaAlCerrar.cierreId, cierreId));
  return filas.map(({ ajuste: fila, numero, articuloNombre, unidad, arrendante }) => ({
    ...{ contratoId: fila.contratoId, numeroDeContrato: numero, arrendante, articuloId: fila.articuloId },
    ...{ articuloNombre, unidad, mesDelUltimoDevengo: null, precioPropuesto: null, porcentaje: fila.porcentaje },
    sentido: Number(fila.cantidad) < 0 ? 'revertir' : 'devengar',
    cantidad: fila.cantidad,
    cantidadPropuesta: fila.cantidadPropuesta,
    valorUnitario: fila.valorUnitario,
    monto: fila.monto,
    ...{ motivo: fila.motivo, articuloDistinto: null },
  }));
}

/** Lee los cierres con la seguridad por empresa y localidad: los montos completos; el caso de uso los recorta. */
export class ConsultasDeCierresDrizzle implements ConsultasDeCierres {
  async deCiclo(cicloId: string): Promise<CierreDeCicloDto | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(cierresDeCiclo)
      .where(eq(cierresDeCiclo.cicloId, cicloId))
      .orderBy(desc(cierresDeCiclo.creadoEn))
      .limit(1);
    return fila ? aDto(fila, await ajustesDe(fila.id)) : null;
  }

  async obtener(cierreId: string): Promise<CierreDeCicloDto> {
    const [fila] = await transaccionEnCurso().select().from(cierresDeCiclo).where(eq(cierresDeCiclo.id, cierreId));
    if (!fila) throw new RecursoNoEncontrado('El cierre del ciclo');
    return aDto(fila, await ajustesDe(fila.id));
  }
}
