import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { LitrosDeLecheEnEvento } from '../../../../core/contratos/ganaderia.contratos.js';
import { LecheCorregida, LecheRegistrada } from '../../../dominio/eventos.js';
import type { OrdenoDto } from '../../dto/leche.dto.js';
import type { DependenciasDeOrdenos } from './dependencias-de-leche.js';

type Publicador = Pick<DependenciasDeOrdenos, 'publicadorDeEventos'>;

const litrosDe = (ordeno: OrdenoDto): LitrosDeLecheEnEvento => ({
  total: ordeno.litrosTotales,
  entregada: ordeno.litrosEntregados,
  aTerneros: ordeno.litrosATerneros,
  consumoInterno: ordeno.litrosConsumoInterno,
  descartada: ordeno.litrosDescartados,
  merma: ordeno.litrosMerma,
});

/** Anuncia el ordeño dentro de la unidad de trabajo: si se deshace, el evento tampoco queda. */
export function publicarLecheRegistrada({ publicadorDeEventos }: Publicador, operador: Operador, ordeno: OrdenoDto) {
  const { id, localidadId, fecha, especie } = ordeno;
  const evento = new LecheRegistrada({
    empresaId: operador.empresaId,
    localidadId,
    fecha,
    ordenoId: id,
    especie,
    litros: litrosDe(ordeno),
  });
  return publicadorDeEventos.publicar([evento]);
}

/** Anuncia que el ordeño cambió (`nuevo` es `null` si se eliminó): compensa lo anunciado antes. */
export function publicarLecheCorregida(
  { publicadorDeEventos }: Publicador,
  operador: Operador,
  cambio: { anterior: OrdenoDto; nuevo: OrdenoDto | null },
) {
  const { anterior, nuevo } = cambio;
  const evento = new LecheCorregida({
    empresaId: operador.empresaId,
    localidadId: anterior.localidadId,
    fecha: nuevo?.fecha ?? anterior.fecha,
    ordenoId: anterior.id,
    anterior: { ...litrosDe(anterior), fecha: anterior.fecha, especie: anterior.especie },
    nuevo: nuevo && { ...litrosDe(nuevo), especie: nuevo.especie },
  });
  return publicadorDeEventos.publicar([evento]);
}
