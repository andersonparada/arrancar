import type {
  CompraDelCosto,
  CostoDeEvento,
  HallazgoDeSalida,
} from '../../../../core/contratos/activos-fijos-puente.contratos.js';
import { ActivoCapitalizado, CostoAnulado } from '../../../dominio/eventos.js';
import type { Activo } from '../../../dominio/activo.js';
import { compraDeLaParte } from '../../../dominio/compra-del-costo.js';
import type { Costo } from '../../../dominio/costo.js';
import type { IncisoFiscal } from '../../../dominio/incisos-fiscales.js';
import type { LineaCapitalizable } from '../../../dominio/linea-capitalizable.js';
import { periodoDe } from './dependencias-de-costos.js';

/** Quién es el activo para quien escucha: su clase, su inciso fiscal y dónde está. */
export interface ContextoDelActivo {
  activo: Activo;
  incisoFiscal: IncisoFiscal;
}

function datosDelActivo({ activo, incisoFiscal }: ContextoDelActivo, hoy: string) {
  const { id, empresaId, claseId, localidadId, departamentoId } = activo.instantanea();
  return {
    empresaId: empresaId.valor,
    activoId: id.valor,
    claseId,
    incisoFiscal,
    localidadId,
    departamentoId,
    fecha: hoy,
    periodo: periodoDe(hoy),
  };
}

/** Las líneas de compra de los costos, con lo que ya tenían capitalizado antes de ellos. */
export type ComprasDeLosCostos = ReadonlyMap<string, LineaCapitalizable>;

const idRaiz = (costo: Costo): string => costo.instantanea().costoRaizId ?? costo.id.valor;

function costoDeEvento(costo: Costo, compra: CompraDelCosto | null): CostoDeEvento {
  const c = costo.instantanea();
  return {
    costoId: c.id.valor,
    fechaDelCosto: c.fecha,
    origen: c.origen,
    claseDeCosto: c.claseDeCosto,
    documentoDeCompraId: c.documentoDeCompraId,
    lineaDeDocumentoId: c.lineaDeDocumentoId,
    montoCentavos: c.montoCentavos,
    aplicaAlLibroFiscal: c.aplicaAlLibroFiscal,
    noEsEdificacion: c.noEsEdificacion,
    compra,
    conceptoDeGastoId: c.conceptoDeGastoId,
    contrapartida: c.contrapartida,
    clasificacionId: idRaiz(costo),
  };
}

/**
 * Los costos como los ve Contabilidad. `compras` trae las líneas leídas con su candado, **antes** de guardar estos
 * costos: el IVA no acreditable de cada parte sale por diferencia de acumulados, en el orden en que vienen.
 */
export function costosDeEvento(costos: readonly Costo[], compras: ComprasDeLosCostos = new Map()): CostoDeEvento[] {
  const acumulado = new Map<string, number>();
  return costos.map((costo) => {
    const { lineaDeDocumentoId, montoCentavos } = costo.instantanea();
    const linea = lineaDeDocumentoId ? compras.get(lineaDeDocumentoId) : undefined;
    if (!linea) return costoDeEvento(costo, null);
    const antes = acumulado.get(linea.lineaId) ?? linea.capitalizadoCentavos;
    acumulado.set(linea.lineaId, antes + montoCentavos);
    return costoDeEvento(costo, compraDeLaParte(linea, { antes, montoCentavos }));
  });
}

/** El evento de que un activo recibió costos (nuevo o existente). */
export function eventoDeCapitalizacion(
  contexto: ContextoDelActivo,
  costos: readonly CostoDeEvento[],
  { hoy, esReclasificacion = false }: { hoy: string; esReclasificacion?: boolean },
) {
  const { altaConjuntaId, estado, tipoDeRegistro, moduloDeOrigen, origenId } = contexto.activo.instantanea();
  return new ActivoCapitalizado({
    ...datosDelActivo(contexto, hoy),
    altaConjuntaId,
    enConstruccion: estado === 'en_construccion',
    tipoDeRegistro,
    moduloDeOrigen,
    origenId,
    esReclasificacion,
    costos: [...costos],
  });
}

/** Lo que acompaña a un costo anulado: su compra y el costo raíz, que dice dónde está la partida de su salida. */
export interface DatosDeLaAnulacion {
  hoy: string;
  /** La línea leída **después** de anular el costo. */
  linea?: LineaCapitalizable;
  /** El costo raíz, si el anulado nació de una reclasificación. */
  raiz?: Costo;
  esReclasificacion?: boolean;
}

/** El evento que registró el costo raíz: la mejora o, sin ella, la capitalización del activo. */
export function hallazgoDeLaSalida(raiz: Costo): HallazgoDeSalida {
  const { mejoraId, activoId } = raiz.instantanea();
  if (mejoraId) return { evento: 'activos-fijos.mejora_capitalizada', llave: 'mejoraId', valor: mejoraId };
  return { evento: 'activos-fijos.activo_capitalizado', llave: 'activoId', valor: activoId };
}

/** El evento de que se anuló un costo. */
export function eventoDeCostoAnulado(
  contexto: ContextoDelActivo,
  costo: Costo,
  { hoy, linea, raiz = costo, esReclasificacion = false }: DatosDeLaAnulacion,
) {
  const { id, fecha, origen, montoCentavos, conceptoDeGastoId, contrapartida } = costo.instantanea();
  const antes = linea ? linea.capitalizadoCentavos : 0;
  return new CostoAnulado({
    ...datosDelActivo(contexto, hoy),
    costoId: id.valor,
    fechaDelCosto: fecha,
    origen,
    montoCentavos,
    enConstruccion: contexto.activo.instantanea().estado === 'en_construccion',
    tipoDeRegistro: contexto.activo.instantanea().tipoDeRegistro,
    compra: linea ? compraDeLaParte(linea, { antes, montoCentavos }) : null,
    conceptoDeGastoId,
    contrapartida,
    clasificacionId: idRaiz(costo),
    esReclasificacion,
    salida: hallazgoDeLaSalida(raiz),
  });
}
