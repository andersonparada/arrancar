import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  BoletaRepetida,
  ConceptoDeGastoNoDisponible,
  EfectivoGuardadoInsuficiente,
  MesDeSalidaCerrado,
  SalidaAlBancoConBancos,
  type PagoEnOtroModulo,
} from '../../../dominio/salidas/errores-de-salidas.js';
import { exigirFechaDeSalida } from '../../../dominio/salidas/reglas-de-salida.js';
import { numeroDeSalida, type ContenidoDeSalida } from '../../../dominio/salidas/salida-de-valores.js';
import type { DependenciasDeSalidas } from './dependencias-de-salidas.js';

export interface SalidaPorRevisar {
  contenido: ContenidoDeSalida;
  fecha: string;
  hoy: string;
}

function loQuePaga({ destino, anticipoDePlanillaId }: ContenidoDeSalida): PagoEnOtroModulo | undefined {
  if (destino === 'proveedor') return 'proveedor';
  if (destino !== 'planilla') return undefined;
  return anticipoDePlanillaId ? 'anticipo' : 'pago';
}

/** La fecha no cae en lo ya contado ni en un mes cerrado, y ese día y los siguientes alcanza el efectivo. */
async function exigirFechaYSaldo(
  { conteos, periodos, dinero }: DependenciasDeSalidas,
  operador: Operador,
  { contenido, fecha, hoy }: SalidaPorRevisar,
): Promise<void> {
  const ultimoConteo = await conteos.fechaDelUltimo();
  const pagoQueSeHace = loQuePaga(contenido);
  exigirFechaDeSalida({ fecha, hoy, ultimoConteo, motivo: contenido.motivo, pagoQueSeHace });
  if (!(await periodos.estadoDe(operador, fecha)).abierta) throw new MesDeSalidaCerrado(pagoQueSeHace);
  if (contenido.efectivoCentavos > (await dinero.menorSaldo(fecha, hoy))) throw new EfectivoGuardadoInsuficiente();
}

async function exigirBoletaLibre(
  { bancos, salidas }: DependenciasDeSalidas,
  operador: Operador,
  { destino, cuenta, boleta }: ContenidoDeSalida,
): Promise<void> {
  if (destino !== 'banco') return;
  if (await bancos.estaActivo(operador)) throw new SalidaAlBancoConBancos();
  const repetida = await salidas.conLaBoleta(cuenta!, boleta!);
  if (repetida) throw new BoletaRepetida(numeroDeSalida(repetida));
}

/**
 * Todo lo que se revisa contra la base, ya con el candado del dinero puesto. La comparación con el saldo va de última:
 * un pedido que falla por otra cosa responde igual quepa o no el monto, y así no sirve para averiguar cuánto hay.
 * @returns el nombre del concepto del gasto, o nulo.
 */
export async function revisarLaSalida(
  dependencias: DependenciasDeSalidas,
  operador: Operador,
  salida: SalidaPorRevisar,
): Promise<string | null> {
  const { contenido } = salida;
  await exigirBoletaLibre(dependencias, operador, contenido);
  const concepto = await nombreDelConcepto(dependencias, contenido.conceptoId);
  await exigirFechaYSaldo(dependencias, operador, salida);
  return concepto;
}

async function nombreDelConcepto({ conceptos }: DependenciasDeSalidas, conceptoId: string | null) {
  if (conceptoId === null) return null;
  const concepto = await conceptos.buscar(conceptoId);
  if (!concepto) throw new RecursoNoEncontrado('El concepto');
  if (!concepto.admiteGastos) throw new ConceptoDeGastoNoDisponible();
  return concepto.nombre;
}
