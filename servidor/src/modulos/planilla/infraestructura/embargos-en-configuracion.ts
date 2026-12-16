import { configuracion } from '../../core/configuracion/contexto.js';
import { DESTINO_INSTALACION, type DestinoConfiguracion } from '../../core/configuracion/dominio/destino.js';
import type { ReglasDeEmbargo } from '../dominio/calculo/entrada.js';

/**
 * Elige entre lo que la empresa quiere y lo que la instalación permite: si la elección de la empresa no está en la lista,
 * rige la de la instalación y se avisa en el recibo (§23.3).
 */
async function elegida<Valor extends string>(
  destino: DestinoConfiguracion,
  clave: { valor: string; permitidas: string },
): Promise<{ valor: Valor; fueraDeLoPermitido: boolean }> {
  const { lector } = configuracion;
  const pedida = await lector.obtener<Valor>(`planilla.embargos.${clave.valor}`, destino);
  const permitidas = await lector.obtener<Valor[]>(`planilla.embargos.${clave.permitidas}`, DESTINO_INSTALACION);
  if (permitidas.includes(pedida)) return { valor: pedida, fueraDeLoPermitido: false };
  const deLaInstalacion = await lector.obtener<Valor>(`planilla.embargos.${clave.valor}`, DESTINO_INSTALACION);
  return { valor: deLaInstalacion, fueraDeLoPermitido: true };
}

/** La base y la combinación de los embargos que rigen para la empresa, con su tope de instalación. */
export async function reglasDeEmbargoDe(destino: DestinoConfiguracion): Promise<ReglasDeEmbargo> {
  const base = await elegida<ReglasDeEmbargo['base']>(destino, { valor: 'base', permitidas: 'bases_permitidas' });
  const combinacion = await elegida<ReglasDeEmbargo['combinacion']>(destino, {
    valor: 'combinacion',
    permitidas: 'combinaciones_permitidas',
  });
  return {
    base: base.valor,
    combinacion: combinacion.valor,
    fueraDeLoPermitido: base.fueraDeLoPermitido || combinacion.fueraDeLoPermitido,
  };
}
