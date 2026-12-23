import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { CLAVE_DE_CONCEPTO_POR_FORMA, type DatosDeForma } from '../../../dominio/datos-de-labor.js';
import { FormaDeLaborInvalida } from '../../../dominio/errores-de-labor.js';
import type { SolicitudDeForma } from '../../dto/labor.dto.js';
import type { ConceptoDeForma } from '../../puertos/puertos-de-labores.js';
import { conCultivos, type DependenciasDeLabores } from './dependencias-de-labores.js';

const FORMA_DE_CALCULO = { dia: 'por_dia', hora: 'por_hora', destajo: 'por_unidad' } as const;

interface FormaPedida {
  solicitud: SolicitudDeForma;
  actual: DatosDeForma | null;
}

function sirve(concepto: ConceptoDeForma, { forma }: SolicitudDeForma): boolean {
  return (
    concepto.activo &&
    concepto.tipo === 'ingreso' &&
    concepto.naturaleza === 'salario_ordinario' &&
    concepto.formaDeCalculo === FORMA_DE_CALCULO[forma]
  );
}

/** El elegido; sin elegir, el que ya tenía (si la forma no cambió); si no, ninguno: va el de ley. */
function conceptoPedido({ solicitud, actual }: FormaPedida): string | null {
  return solicitud.conceptoId ?? (actual?.forma === solicitud.forma ? actual.conceptoId : null);
}

async function conceptoDeLey(
  { conceptos, sembrar }: DependenciasDeLabores,
  operador: Operador,
  { forma }: SolicitudDeForma,
): Promise<ConceptoDeForma | null> {
  await sembrar.ejecutar(operador);
  return conceptos.porClave(CLAVE_DE_CONCEPTO_POR_FORMA[forma]);
}

/** El que la forma ya tenía no se vuelve a revisar: que lo inactiven no impide corregir lo demás. */
async function conceptoDe(
  dependencias: DependenciasDeLabores,
  operador: Operador,
  pedida: FormaPedida,
): Promise<string> {
  const id = conceptoPedido(pedida);
  if (id !== null && id === pedida.actual?.conceptoId && pedida.actual.forma === pedida.solicitud.forma) return id;
  const concepto = id
    ? await dependencias.conceptos.obtener(id)
    : await conceptoDeLey(dependencias, operador, pedida.solicitud);
  if (!concepto || !sirve(concepto, pedida.solicitud)) {
    throw new FormaDeLaborInvalida('Elija un concepto de salario ordinario, activo y de esa forma de pago.');
  }
  return concepto.id;
}

/** El área por unidad solo existe con Cultivos: sin él no se admite, y al editar no se borra la que ya tenía. */
async function areaPorUnidad(
  dependencias: DependenciasDeLabores,
  operador: Operador,
  { solicitud, actual }: FormaPedida,
): Promise<string | null> {
  if (await conCultivos(dependencias, operador)) return solicitud.m2PorUnidad;
  if (solicitud.m2PorUnidad !== null) throw new FormaDeLaborInvalida('La cantidad no sale de un área.');
  return solicitud.forma === 'destajo' ? (actual?.m2PorUnidad ?? null) : null;
}

export async function datosDeLaForma(
  dependencias: DependenciasDeLabores,
  operador: Operador,
  pedida: FormaPedida,
): Promise<DatosDeForma> {
  const { solicitud } = pedida;
  return {
    ...solicitud,
    usaJornalDeLaPersona: solicitud.usaJornalDeLaPersona ?? solicitud.forma !== 'destajo',
    m2PorUnidad: await areaPorUnidad(dependencias, operador, pedida),
    conceptoId: await conceptoDe(dependencias, operador, pedida),
  };
}
