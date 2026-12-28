import { sumarDias } from '../../../../core/calendario/dominio/fecha-iso.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { CambioQueDescuadraElUsoCedido } from '../../../dominio/errores-de-contrato.js';
import { UsosTraslapados } from '../../../dominio/errores-de-uso.js';
import type { ParcelaDelContrato } from '../../../dominio/datos-de-contrato.js';
import type { Contrato } from '../../../dominio/contrato.js';
import type { UsoDto } from '../../dto/uso.dto.js';
import { parcelaExistente } from '../parcelas/dependencias-de-parcelas.js';
import { cerrarElPeriodo, publicarCambioDeUso } from '../usos/cambios-de-uso.js';
import type { AbrirUso } from '../usos/abrir-uso.js';
import type { DependenciasDeContratos } from './dependencias-de-contratos.js';

/**
 * Abre el uso `cedida_a_terceros` en cada parcela del contrato otorgado, desde su inicio. Cierra el uso vigente la
 * víspera, como cualquier apertura.
 * @throws UsosTraslapados si en alguna parcela hay un uso posterior al inicio que choca.
 */
export async function abrirElUsoCedido(
  abrir: AbrirUso,
  operador: Operador,
  { contrato, parcelas }: { contrato: Contrato; parcelas: ParcelaDelContrato[] },
): Promise<void> {
  const { numero, fechaDeInicio } = contrato.instantanea();
  const solicitud = {
    uso: 'cedida_a_terceros' as const,
    detalle: null,
    desde: fechaDeInicio,
    hasta: null,
    licenciaInab: null,
    observaciones: `Contrato de tenencia ${numero}`,
  };
  for (const { parcelaId } of parcelas) {
    const apertura = { parcelaId, solicitud, contratoId: contrato.id.valor };
    await abrir.ejecutar(operador, apertura).catch(nombrandoLaSalida);
  }
}

/** En el formulario del contrato el traslape se resuelve sin tocar la parcela: apagando el interruptor. */
function nombrandoLaSalida(error: unknown): never {
  if (!(error instanceof UsosTraslapados)) throw error;
  throw new UsosTraslapados(
    'Una de las parcelas ya tiene un uso desde el inicio del contrato o después. Apague «Marcar las parcelas como ' +
      'cedidas a terceros» para guardar el contrato sin cambiar su uso, o corrija antes ese uso en la pestaña «Usos» ' +
      'de la parcela.',
  );
}

/** Los períodos de uso que abrió el contrato (vacío si no era otorgado o no se pidió abrirlo). */
export function usosDelContrato(dependencias: DependenciasDeContratos, contratoId: string): Promise<UsoDto[]> {
  return dependencias.consultasDeUsos.delContrato(contratoId);
}

/**
 * Al editar, las parcelas y el inicio no pueden cambiar mientras el contrato tenga usos cedidos abiertos por él: el uso
 * de la parcela que sale quedaría trabado (`uso_de_un_contrato`) y la que entra no lo recibiría.
 * @throws CambioQueDescuadraElUsoCedido si cambian las parcelas o la fecha de inicio.
 */
export async function exigirUsosCedidosSinCambio(
  dependencias: DependenciasDeContratos,
  {
    contratoId,
    fechaDeInicio,
    parcelas,
  }: { contratoId: string; fechaDeInicio: string; parcelas: ParcelaDelContrato[] },
): Promise<void> {
  const usos = await usosDelContrato(dependencias, contratoId);
  if (usos.length === 0) return;
  const nuevas = new Set(parcelas.map(({ parcelaId }) => parcelaId));
  const igualesLasParcelas = usos.length === nuevas.size && usos.every(({ parcelaId }) => nuevas.has(parcelaId));
  const igualElInicio = usos.every(({ desde }) => desde === fechaDeInicio);
  if (!igualesLasParcelas || !igualElInicio) throw new CambioQueDescuadraElUsoCedido();
}

/** Al terminar el contrato, cierra en esa fecha los usos cedidos que siguen vigentes (los módulos de rubro pueden objetar). */
export async function cerrarLosUsosDelContrato(
  dependencias: DependenciasDeContratos,
  operador: Operador,
  { contratoId, hasta }: { contratoId: string; hasta: string },
): Promise<void> {
  for (const uso of await usosDelContrato(dependencias, contratoId)) {
    if (uso.hasta !== null) continue;
    const fecha = hasta < uso.desde ? uso.desde : hasta;
    const parcela = await parcelaExistente(dependencias.repositorio, uso.parcelaId);
    await cerrarElPeriodo(dependencias, operador, { uso, hasta: fecha, preguntar: true });
    const cambio = { usoAnterior: uso.uso, usoNuevo: null, desde: sumarDias(fecha, 1) };
    await publicarCambioDeUso(dependencias, operador, { parcela, cambio });
  }
}

/** Al anular o eliminar el contrato, quita los usos cedidos que abrió (registrados por error con él). */
export async function quitarLosUsosDelContrato(
  dependencias: DependenciasDeContratos,
  operador: Operador,
  contratoId: string,
): Promise<void> {
  for (const uso of await usosDelContrato(dependencias, contratoId)) {
    const parcela = await parcelaExistente(dependencias.repositorio, uso.parcelaId);
    if (!(await quitarUnUso(dependencias, operador, uso))) continue;
    const cambio = { usoAnterior: uso.uso, usoNuevo: null, desde: uso.desde };
    await publicarCambioDeUso(dependencias, operador, { parcela, cambio });
  }
}

/** Pregunta a los módulos de rubro si es el vigente, lo elimina y lo deja en la auditoría como estaba. */
async function quitarUnUso(dependencias: DependenciasDeContratos, operador: Operador, uso: UsoDto): Promise<boolean> {
  if (uso.hasta === null) {
    const hasta = sumarDias(uso.desde, -1);
    await dependencias.avisos.porCerrarUso(operador, { parcelaId: uso.parcelaId, usoId: uso.id, uso: uso.uso, hasta });
  }
  const entidad = await dependencias.usos.buscar(Identificador.desde(uso.id));
  if (!entidad) return false;
  await dependencias.usos.eliminar(entidad);
  const auditoria = { recurso: 'parcelas.usos', registroId: uso.id, accion: 'eliminar' as const, anterior: uso };
  await dependencias.auditoria.registrar(auditoria);
  return true;
}
