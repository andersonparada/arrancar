import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DatosDeTrabajador } from '../../../dominio/datos-de-trabajador.js';
import type { PropiedadesDeTrabajador } from '../../../dominio/trabajador.js';
import { contextoDelTercero, revisarFichaNueva } from './ayudas-de-la-ficha.js';
import {
  fichaParaAuditar,
  relacionExistente,
  RECURSO_DE_TRABAJADORES,
  trabajadorExistente,
  type DependenciasDeTrabajadores,
} from './dependencias-de-trabajadores.js';

/** Lo que cambia una edición de la ficha: qué datos quedan y el motivo, si lo hay. */
export interface CambioDeFicha {
  trabajadorId: string;
  /** Recibe los datos de hoy y devuelve los que quedan. */
  cambios: (actual: DatosDeTrabajador) => DatosDeTrabajador;
  motivo?: string | null;
}

/** Los datos de la ficha tal como están, sin lo que no es de ella (la declaración, el estado, quién cambió la cuenta). */
export function datosDeLaFicha(propiedades: Readonly<PropiedadesDeTrabajador>): DatosDeTrabajador {
  const { id, empresaId, declaracionDeMayoria, cuentaCambiada, datosIncompletos, incompletoDesde, activo, ...datos } =
    propiedades;
  return datos;
}

/**
 * Cambia la ficha con las mismas reglas del alta, la guarda y deja en la auditoría el antes y el después (con la cuenta
 * enmascarada). Corre dentro de la unidad de trabajo del caso de uso que la llama.
 */
export async function cambiarFicha(
  dependencias: DependenciasDeTrabajadores,
  operador: Operador,
  { trabajadorId, cambios, motivo = null }: CambioDeFicha,
): Promise<void> {
  const trabajador = await trabajadorExistente(dependencias.trabajadores, trabajadorId);
  const antes = await fichaParaAuditar(dependencias, trabajadorId);
  const datos = cambios(datosDeLaFicha(trabajador.instantanea()));
  const tercero = await dependencias.terceros.obtener(datos.terceroId);
  await revisarCambio(dependencias, operador, { trabajadorId, datos });
  trabajador.cambiarDatos({
    datos,
    contexto: contextoDelTercero(tercero),
    hoy: await dependencias.reloj.hoy(operador),
    ahora: new Date(),
    usuarioId: operador.usuarioId,
  });
  await dependencias.trabajadores.guardar(trabajador);
  await auditarCambio(dependencias, { trabajadorId, antes: antes.trabajador, motivo });
}

async function auditarCambio(
  dependencias: DependenciasDeTrabajadores,
  { trabajadorId, antes, motivo }: { trabajadorId: string; antes: unknown; motivo: string | null },
): Promise<void> {
  const despues = await fichaParaAuditar(dependencias, trabajadorId);
  await dependencias.auditoria.registrar({
    recurso: RECURSO_DE_TRABAJADORES,
    registroId: trabajadorId,
    accion: 'corregir',
    anterior: { antes, despues: despues.trabajador },
    motivo,
  });
}

/** Las mismas revisiones del alta, con el inicio de la relación vigente. */
async function revisarCambio(
  dependencias: DependenciasDeTrabajadores,
  operador: Operador,
  { trabajadorId, datos }: { trabajadorId: string; datos: DatosDeTrabajador },
): Promise<void> {
  const relacion = await relacionExistente(dependencias.relaciones, trabajadorId);
  await revisarFichaNueva(dependencias, operador, {
    vecindad: { departamentoCodigo: datos.vecindadDepartamentoCodigo, municipioCodigo: datos.vecindadMunicipioCodigo },
    fechaDeNacimiento: datos.fechaDeNacimiento,
    fechaDeInicio: relacion.instantanea().fechaDeInicio,
    afiliadoIgss: datos.afiliadoIgss,
  });
}
