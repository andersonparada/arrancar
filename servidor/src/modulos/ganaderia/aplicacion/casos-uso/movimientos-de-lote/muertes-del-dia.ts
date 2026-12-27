import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { MovimientoInvalido } from '../../../dominio/errores-de-movimientos.js';
import type { Lote } from '../../../dominio/lote.js';
import { MovimientoDeLote, type PropiedadesDeMovimiento } from '../../../dominio/movimiento-de-lote.js';
import { exigirDentroDelTope } from '../../../dominio/tope-de-mortalidad.js';
import type { SolicitudDeMuertes } from '../../dto/movimiento-de-lote.dto.js';
import type { DependenciasDeMovimientos } from './dependencias-de-movimientos.js';
import type { RenglonEsperado } from './libro-del-lote.js';

const partes = ({ muertes, descartes }: SolicitudDeMuertes) =>
  [
    { renglon: 1, tipo: 'muerte' as const, cabezas: muertes },
    { renglon: 2, tipo: 'descarte' as const, cabezas: descartes },
  ].filter((parte) => parte.cabezas > 0);

/** @throws MovimientoInvalido si no hay ni una muerte ni un descarte. */
export function renglonesDeMuertes(loteId: string, solicitud: SolicitudDeMuertes): RenglonEsperado[] {
  const { fecha, categoria } = solicitud;
  const renglones = partes(solicitud).map(({ renglon, cabezas }) => ({ renglon, loteId, fecha, categoria, cabezas }));
  if (renglones.length === 0) throw new MovimientoInvalido('Anote al menos una muerte o un descarte.');
  return renglones;
}

interface MuertesPorAnotar {
  lote: Lote;
  /** El libro vigente del lote antes de esta captura. */
  libro: PropiedadesDeMovimiento[];
  solicitud: SolicitudDeMuertes & { categoria: string };
}

async function sinCausa(
  operador: Operador,
  { configuracion, movimientos }: DependenciasDeMovimientos,
  { lote, libro, solicitud }: MuertesPorAnotar,
): Promise<void> {
  const { fecha, categoria, muertes, descartes, claveDeCaptura } = solicitud;
  const { especie, localidadId } = lote.instantanea();
  const tope = await configuracion.topeDeMortalidad(operador, especie);
  exigirDentroDelTope(libro, { fecha, cabezas: muertes + descartes, tope });
  const comun = { loteId: lote.id.valor, localidadId, fecha, categoria, claveDeCaptura };
  await movimientos.agregar(
    partes(solicitud).map((parte) =>
      MovimientoDeLote.registrar(Identificador.desde(operador.empresaId), {
        ...comun,
        ...parte,
        pesoTotalKg: null,
        detalle: null,
      }),
    ),
  );
}

/** Los descartes van en su propia baja, con causa eutanasia: «descarte» no sirve para escapar del control. */
async function conCausa(
  operador: Operador,
  { salidas }: DependenciasDeMovimientos,
  { lote, solicitud }: MuertesPorAnotar,
): Promise<void> {
  const { fecha, categoria, causa, detalleDeCausa, claveDeCaptura } = solicitud;
  for (const { renglon, tipo, cabezas } of partes(solicitud)) {
    const esDescarte = tipo === 'descarte';
    await salidas.registrar(operador, {
      lote,
      categoria,
      cabezas,
      fecha,
      tipo: 'muerte',
      causa: esDescarte ? 'eutanasia' : causa,
      detalleDeCausa: esDescarte ? null : detalleDeCausa,
      claveDeCaptura,
      renglon,
    });
  }
}

export function anotarMuertes(
  operador: Operador,
  dependencias: DependenciasDeMovimientos,
  datos: MuertesPorAnotar,
): Promise<void> {
  const anotar = datos.solicitud.causa === null ? sinCausa : conCausa;
  return anotar(operador, dependencias, datos);
}
