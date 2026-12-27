import { AplicacionDeLaNotaObligatoria } from '../../../dominio/errores-de-notas.js';
import type { LineaDeCompra } from '../../../dominio/linea-de-compra.js';
import { netoDelFlete } from '../../../dominio/rebaja-de-flete.js';
import type { SobreDeLaNota } from '../../dto/por-recibir.dto.js';
import type { FleteRepartido } from '../../puertos/consultas-de-saldos-para-notas.js';
import type { DependenciasDeRecepciones } from './dependencias-de-recepciones.js';

type Lectura = Pick<DependenciasDeRecepciones, 'recepciones' | 'saldosParaNotas'>;

/** Los fletes de la factura de la nota que todavía tienen algo repartido por rebajar. */
export async function fletesPorRebajar({ saldosParaNotas }: Lectura, nota: LineaDeCompra): Promise<FleteRepartido[]> {
  if (!nota.documentoAfectadoId) return [];
  const fletes = await saldosParaNotas.fletesDeLaFactura(nota.documentoAfectadoId);
  return fletes.filter((flete) => netoDelFlete(flete.entradas) > 0n);
}

/**
 * Qué rebaja la nota cuando no se dice: se deduce si solo puede ser una cosa. El saldo inicial nunca se deduce, porque
 * hay que elegir sus renglones; sin nada que rebajar queda «recepciones», que lo dice con su error.
 * @throws AplicacionDeLaNotaObligatoria si puede ser más de una cosa.
 */
export async function deducirSobre(dependencias: Lectura, nota: LineaDeCompra): Promise<SobreDeLaNota> {
  const factura = nota.documentoAfectadoId;
  const entradas = factura ? await dependencias.recepciones.entradasDeLaFactura(factura) : [];
  const fletes = await fletesPorRebajar(dependencias, nota);
  const opciones: SobreDeLaNota[] = [
    ...(entradas.length ? [{ tipo: 'recepciones' } as const] : []),
    ...fletes.map(({ lineaId }) => ({ tipo: 'costo_adicional', lineaId }) as const),
  ];
  if (opciones.length + (nota.facturaEnSaldos ? 1 : 0) > 1 || (nota.facturaEnSaldos && !opciones.length))
    throw new AplicacionDeLaNotaObligatoria();
  return opciones[0] ?? { tipo: 'recepciones' };
}
