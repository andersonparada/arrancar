import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { CondonacionRegistrada, OrigenDeCondonacion } from '../../../dominio/condonacion.js';
import { CondonacionRegistradaEnPlanilla } from '../../../dominio/eventos-de-descuento.js';
import type { DescuentoDto } from '../../dto/descuento.dto.js';
import type { NovedadesDeDescuentos, RepositorioDeCondonaciones } from '../../puertos/puertos-de-condonaciones.js';
import type { ConsultasDeDescuentos, PoliticasDeAnticipos } from '../../puertos/puertos-de-descuentos.js';
import { saldoCondonado, saldoDesconocido } from './condonacion.js';

/** Lo que registrar una condonación necesita: la tabla, las novedades del ingreso afecto, la política y los eventos. */
export interface DependenciasDeCondonacion {
  condonaciones: RepositorioDeCondonaciones;
  novedadesDeDescuentos: NovedadesDeDescuentos;
  politicas: Pick<PoliticasDeAnticipos, 'tratamientoDeCondonacion'>;
  reloj: Reloj;
  eventos: PublicadorEventos;
  consultas: Pick<ConsultasDeDescuentos, 'terceroDelTrabajador'>;
}

export interface CondonacionPorRegistrar {
  operador: Operador;
  /** El descuento como estaba antes de condonar. */
  antes: DescuentoDto;
  origen: OrigenDeCondonacion;
  motivo: string;
  /** Lo que se deja de cobrar si no es el saldo (bajar el monto total al corregir). */
  montoCentavos?: number;
}

/** Lo que se perdona: el monto dicho o el saldo; `null` si el saldo se desconoce; 0 si no hay nada que perdonar. */
function montoPerdonado({ antes, montoCentavos }: CondonacionPorRegistrar): number | null {
  if (montoCentavos !== undefined) return montoCentavos;
  return saldoDesconocido(antes) ? null : saldoCondonado(antes);
}

/**
 * La única puerta de toda condonación de un anticipo o una deuda con el patrono (A1, §37.15), dentro de la transacción de
 * quien termina, anula o corrige. Con `ingreso_afecto_en_planilla` pone el par de novedades (el ingreso afecto a IGSS e
 * ISR y el descuento que lo cancela) para la próxima planilla; con `solo_avisar`, o sin saber el saldo, queda un pendiente
 * visible en Contabilidad. Siempre publica `planilla.condonacion_registrada`. Sin nada que perdonar no hace nada.
 */
export async function registrarCondonacion(
  dependencias: DependenciasDeCondonacion,
  datos: CondonacionPorRegistrar,
): Promise<void> {
  const montoCentavos = montoPerdonado(datos);
  if (montoCentavos === 0) return;
  const { operador, antes, origen, motivo } = datos;
  const esPorDanos = antes.subtipoDeDeuda === 'danos';
  const base = {
    id: Identificador.nuevo().valor,
    descuentoId: antes.id,
    origen,
    motivo,
    montoCentavos,
    fecha: await dependencias.reloj.hoy(operador),
    tratamiento: await dependencias.politicas.tratamientoDeCondonacion(operador, esPorDanos),
  };
  const condonacion = { ...base, novedadId: await ponerElIngresoAfecto(dependencias, { ...datos, condonacion: base }) };
  const { trabajadorId, localidadId, grupoDePagoId } = antes;
  const ubicacion = { trabajadorId, localidadId, grupoDePagoId, empresaId: operador.empresaId };
  await dependencias.condonaciones.agregar(condonacion, ubicacion);
  if (condonacion.novedadId !== null) await dependencias.novedadesDeDescuentos.ubicar(operador, trabajadorId);
  await informar(dependencias, { operador, antes, condonacion });
}

/** El par de novedades del ingreso afecto. @returns la del ingreso, o `null` si el tratamiento no la genera. */
async function ponerElIngresoAfecto(
  dependencias: DependenciasDeCondonacion,
  datos: CondonacionPorRegistrar & { condonacion: Omit<CondonacionRegistrada, 'novedadId'> },
): Promise<string | null> {
  const { operador, antes, condonacion } = datos;
  const { id, montoCentavos, tratamiento } = condonacion;
  if (tratamiento !== 'ingreso_afecto_en_planilla' || montoCentavos === null) return null;
  const [ingreso] = await dependencias.novedadesDeDescuentos.agregar(operador, {
    descuento: antes,
    documentoId: id,
    montoCentavos,
    conceptos: ['condonacion_de_deuda', 'condonacion_aplicada'],
  });
  return ingreso!;
}

async function informar(
  { consultas, eventos }: DependenciasDeCondonacion,
  datos: { operador: Operador; antes: DescuentoDto; condonacion: CondonacionRegistrada },
): Promise<void> {
  const { operador, antes, condonacion } = datos;
  const terceroId = await consultas.terceroDelTrabajador(antes.trabajadorId);
  if (terceroId === null) throw new RecursoNoEncontrado('El trabajador');
  const { montoCentavos } = condonacion;
  await eventos.publicar([
    new CondonacionRegistradaEnPlanilla({
      empresaId: operador.empresaId,
      descuentoId: antes.id,
      condonacionId: condonacion.id,
      clase: antes.clase === 'anticipo' ? 'anticipo' : 'deuda_con_el_patrono',
      subtipo: antes.subtipoDeDeuda,
      terceroId,
      fecha: condonacion.fecha,
      montoCentavos: montoCentavos ?? 0,
      tratamiento: montoCentavos === null ? 'solo_avisar' : condonacion.tratamiento,
      origen: condonacion.origen,
    }),
  ]);
}
