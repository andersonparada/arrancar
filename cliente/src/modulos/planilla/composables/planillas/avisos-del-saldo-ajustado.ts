import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { AvisoDeRecibo, LineaDeRecibo } from '../../servicios/planillas.tipos';

/** Lo que el aviso necesita de la línea ajustada: lo ajustado, lo aplicado y el saldo que sigue vigente (CT art. 99). */
type LineaAjustada = Pick<LineaDeRecibo, 'monto' | 'montoAjustado' | 'pendienteNoDescontado'>;
type DatosDelAviso = Pick<AvisoDeRecibo, 'clase' | 'causa'>;

const OBJETO: Record<string, string> = {
  anticipo: 'anticipo de salario',
  deuda_con_el_patrono: 'deuda con el patrono',
  prestamo_de_tercero: 'préstamo de un tercero',
  otro_voluntario: 'descuento voluntario',
  cuota_sindical: 'descuento de cuota sindical',
};

const esDelPatrono = (clase: string | undefined): boolean => clase === 'anticipo' || clase === 'deuda_con_el_patrono';

const ACLARACION_DEL_TERCERO = 'es una obligación con ese tercero, no con el patrono';

/** Lo que pasa con el saldo vigente: se conserva para después, queda con el tercero o sigue como cuenta por cobrar. */
function destinoDelSaldo(aviso: DatosDelAviso, saldo: string): string {
  if (aviso.causa === 'conservado_por_la_empresa') {
    return `El saldo de ${saldo} se conserva para descontarse, en su caso, en una relación posterior.`;
  }
  if (!esDelPatrono(aviso.clase)) return `El saldo de ${saldo} queda con el tercero; ${ACLARACION_DEL_TERCERO}.`;
  return `El saldo de ${saldo} sigue vigente como cuenta por cobrar al trabajador y aparece en la constancia; no se condona.`;
}

const AVISO_AL_ACREEDOR = 'Si tiene convenio de descuento con el tercero, comuníquele la baja y el saldo no retenido.';

/** El tercero acreedor no recibe nada de Arrancar: se recuerda a la empresa que le comunique lo que no se retuvo. */
const recordatorioAlTercero = (clase: string | undefined): string =>
  esDelPatrono(clase) ? '' : ` ${AVISO_AL_ACREEDOR}`;

/** Por qué se redujo: lo que la ley permite tomar de un finiquito al patrono, o el límite de los descuentos de un tercero. */
function motivoDeLaReduccion(aviso: DatosDelAviso, aplicado: string): string {
  const { clase, causa } = aviso;
  if (causa === 'saldo_del_descuento') return `se redujo a ${aplicado}, que es el saldo vigente del descuento.`;
  if (!esDelPatrono(clase)) return `se redujo a ${aplicado} por el límite legal de los descuentos.`;
  return `se redujo a ${aplicado}, que es lo que la ley permite tomar de este finiquito: lo salarial después del IGSS, el ISR y los embargos; el aguinaldo y el Bono 14 solo con autorización; nunca la indemnización.`;
}

/**
 * El texto de un ajuste a mano que la ley obligó a reducir, con las tres cifras de la línea: lo ajustado, lo aplicado y el
 * saldo que sigue vigente (la misma cifra de la constancia). Sin la línea o sin permiso de ver montos, `null`.
 */
export function textoDelAjusteReducido(aviso: DatosDelAviso, linea: LineaAjustada | undefined): string | null {
  const objeto = OBJETO[aviso.clase ?? ''];
  if (objeto === undefined || linea === undefined) return null;
  const { monto, montoAjustado, pendienteNoDescontado } = linea;
  if (monto === null || montoAjustado === null || pendienteNoDescontado === null) return null;
  const inicio = `El ${objeto} ajustado a ${formatearMonto(montoAjustado)}`;
  const reduccion = motivoDeLaReduccion(aviso, formatearMonto(monto));
  if (aviso.causa === 'saldo_del_descuento') return `${inicio} ${reduccion}`;
  const destino = destinoDelSaldo(aviso, formatearMonto(pendienteNoDescontado));
  return `${inicio} ${reduccion} ${destino}${recordatorioAlTercero(aviso.clase)}`;
}

/** El texto del saldo que queda porque la empresa descontó menos que el saldo: informativo, no se condona. */
export function textoDelSaldoAjustado(aviso: DatosDelAviso, linea: LineaAjustada | undefined): string | null {
  const objeto = OBJETO[aviso.clase ?? ''];
  if (objeto === undefined || linea === undefined) return null;
  const { monto, pendienteNoDescontado } = linea;
  if (monto === null || pendienteNoDescontado === null) return null;
  const final = esDelPatrono(aviso.clase)
    ? 'sigue vigente y no se condona.'
    : `queda con el tercero, no con el patrono, y no se condona.`;
  return `Se descontaron ${formatearMonto(monto)} del ${objeto} por decisión de la empresa; el saldo de ${formatearMonto(pendienteNoDescontado)} ${final}${recordatorioAlTercero(aviso.clase)}`;
}
