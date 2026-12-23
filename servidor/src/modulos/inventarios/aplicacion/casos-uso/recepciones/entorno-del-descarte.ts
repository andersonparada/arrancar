import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CausaDeDescarteDeCompra } from '../../../../core/contratos/libro-de-compras-inventario.contratos.js';
import type { EntornoDeSaldosIniciales } from '../../../dominio/avisos-de-descarte.js';
import { causaDelDescarte } from '../../../dominio/descarte.js';
import { esNotaDeCredito, type LineaDeCompra } from '../../../dominio/linea-de-compra.js';
import type { DependenciasDeRecepciones } from './dependencias-de-recepciones.js';

/** La causa que queda, con lo que la empresa propone si no llega ninguna. */
export async function causaQueQueda(
  { cargaInicial, politicaDelDescarte }: DependenciasDeRecepciones,
  operador: Operador,
  { linea, pedida }: { linea: LineaDeCompra; pedida: CausaDeDescarteDeCompra | null },
): Promise<CausaDeDescarteDeCompra | null> {
  const { fechaDeInicio } = await cargaInicial.obtener(operador);
  const propuesta = await politicaDelDescarte.causaPropuesta(operador);
  return causaDelDescarte({ linea, fechaDeInicio }, { pedida, propuesta });
}

/** Las notas sin marca se avisan solo en una factura, con Contabilidad y el aviso encendido (A-3). */
async function notasSinMarca(
  { avisoDeNota, notas }: DependenciasDeRecepciones,
  operador: Operador,
  linea: LineaDeCompra,
) {
  if (esNotaDeCredito(linea) || !(await avisoDeNota.avisa(operador))) return [];
  return notas.de(linea.documentoId);
}

/** Lo que dicen los avisos de «Ya está en los saldos iniciales»; con otra causa no se lee nada. */
export async function entornoDeSaldosIniciales(
  dependencias: DependenciasDeRecepciones,
  operador: Operador,
  { linea, causa }: { linea: LineaDeCompra; causa: CausaDeDescarteDeCompra | null },
): Promise<EntornoDeSaldosIniciales | null> {
  const { cargaInicial, politicaDelDescarte, saldosIniciales } = dependencias;
  const { fechaDeInicio } = await cargaInicial.obtener(operador);
  if (causa !== 'saldos_iniciales' || fechaDeInicio === null) return null;
  return {
    plazo: { fechaDeInicio, meses: await politicaDelDescarte.mesesParaPreguntar(operador) },
    haySaldosIniciales: await saldosIniciales.haySaldosIniciales(),
    notas: await notasSinMarca(dependencias, operador, linea),
  };
}
