import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { avisosDeAlcance, type AvisoDeLabor } from '../../../dominio/avisos-de-precio.js';
import { FormaDeLaborInactiva, FormaNoLlevaPrecio } from '../../../dominio/errores-de-labor.js';
import type { FormaDeLabor } from '../../../dominio/forma-de-labor.js';
import type { PrecioVigente } from '../../../dominio/reglas-de-precio.js';
import type { RelatoDePrecios } from '../../../dominio/relato-de-precios.js';
import { revisarPrecioNuevo, vigenciaSiguiente, type RevisionDelPrecio } from '../../../dominio/revision-de-precio.js';
import type { PrecioConAvisos, SolicitudDePrecio, VistaDeLabores } from '../../dto/labor.dto.js';
import { avisosDelPrecioNuevo } from './avisos-del-precio-nuevo.js';
import { bloquearFormaDePrecio } from './bloquear-forma-de-precio.js';
import type { Completado } from './completar-pendientes.js';
import { RECURSO_DE_PRECIOS, type DependenciasDePrecios } from './dependencias-de-precios.js';
import { exigirLocalidadVisible } from './exigir-localidad-visible.js';
import { preciosQueSeMiden, relatoDePrecios } from './precios-que-se-miden.js';
import { precioALaVista } from './precio-a-la-vista.js';

interface PrecioRevisado {
  solicitud: SolicitudDePrecio;
  nuevo: PrecioVigente;
  revision: RevisionDelPrecio;
  relato: RelatoDePrecios;
}

function exigirConPrecio(forma: FormaDeLabor): void {
  const { usaJornalDeLaPersona, activo } = forma.instantanea();
  if (usaJornalDeLaPersona) throw new FormaNoLlevaPrecio();
  if (!activo) throw new FormaDeLaborInactiva();
}

/** La constancia guarda el precio con el que de verdad se comparó y, aparte, los generales que no le llegan. */
function constancia({ solicitud, revision }: PrecioRevisado, renglones: number) {
  const { precio, ...resto } = solicitud;
  const { referencia, generalesQueNoLeAplican } = revision;
  return {
    ...resto,
    precioAnterior: referencia?.precio ?? null,
    precioAnteriorDesde: referencia?.vigenteDesde ?? null,
    precioAnteriorEsGeneral: referencia ? referencia.localidadId === null : null,
    generalesQueNoLeAplican: generalesQueNoLeAplican.map((g) => ({ precio: g.precio, vigenteDesde: g.vigenteDesde })),
    precioNuevo: precio,
    renglones,
  };
}

/** Lo que se completó en los días, y cuántos quedan donde quien pone el precio no ve (sin decir dónde). */
function avisosDeLoCompletado({ renglones, sinVer, enPlanillaCerrada }: Completado): AvisoDeLabor[] {
  const avisos: AvisoDeLabor[] = [];
  if (renglones > 0) {
    const mensaje = `Se completaron ${renglones} anotaciones de días que esperaban este precio.`;
    avisos.push({ codigo: 'pendientes_completados', mensaje });
  }
  if (enPlanillaCerrada) {
    const mensaje = 'Algunas son de una planilla ya cerrada: se pagarán aparte, en otra planilla.';
    avisos.push({ codigo: 'se_pagara_aparte', mensaje });
  }
  if (sinVer > 0) {
    const mensaje = `Quedan ${sinVer} anotaciones sin precio que usted no ve: pida que lo ponga alguien con acceso.`;
    avisos.push({ codigo: 'pendientes_fuera_de_alcance', mensaje });
  }
  return avisos;
}

export class AgregarPrecioDeLabor {
  constructor(private readonly dependencias: DependenciasDePrecios) {}

  /**
   * Pone el precio desde una fecha, general o de una finca. La labor y la forma quedan tomadas mientras se revisa: dos
   * cambios a la vez se miden uno contra el otro. Un precio no se corrige: se anula o se abre otra vigencia. Lo que los
   * días dejaron esperando ese precio se completa en la misma transacción.
   * @throws RecursoNoEncontrado si la forma o la finca no existen o no se ven.
   * @throws FormaNoLlevaPrecio, FormaDeLaborInactiva, RecursoDuplicado o las reglas de rebaja.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDePrecio, vista: VistaDeLabores): Promise<PrecioConAvisos> {
    const { unidadDeTrabajo, precios } = this.dependencias;
    const { pendientes } = this.dependencias;
    const esperan = { formaDeLaborId: solicitud.formaDeLaborId, desde: solicitud.vigenteDesde };
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await pendientes.tomarDias(esperan);
      const { labor, forma } = await bloquearFormaDePrecio(this.dependencias, solicitud.formaDeLaborId);
      exigirConPrecio(forma);
      await exigirLocalidadVisible(this.dependencias, solicitud.localidadId, 'La localidad');
      const revisado = await this.revisar(operador, forma, { solicitud, vista });
      await this.guardar(operador, revisado);
      const completado = await pendientes.completar(operador, esperan);
      await this.auditar(revisado, completado.renglones);
      const { esRebaja } = revisado.revision;
      const puesto = { labor, forma, solicitud, esRebaja };
      const avisos: AvisoDeLabor[] = [
        ...(await avisosDelPrecioNuevo(this.dependencias, operador, puesto)),
        ...avisosDeAlcance(revisado.relato, { nuevo: revisado.nuevo, ...revisado.revision }),
        ...avisosDeLoCompletado(completado),
      ];
      return { precio: precioALaVista(await precios.obtener(revisado.nuevo.id), vista), avisos };
    });
  }

  private async revisar(
    operador: Operador,
    forma: FormaDeLabor,
    { solicitud, vista }: { solicitud: SolicitudDePrecio; vista: VistaDeLabores },
  ): Promise<PrecioRevisado> {
    const { uso, reloj } = this.dependencias;
    const nuevo = { ...solicitud, id: Identificador.nuevo().valor };
    const relato = await relatoDePrecios(this.dependencias, vista);
    const seMiden = await preciosQueSeMiden(this.dependencias, forma, await reloj.hoy(operador));
    const revision = revisarPrecioNuevo(nuevo, {
      ...seMiden,
      ultimoDiaConPrecio: await uso.ultimoDiaConPrecio(nuevo, vigenciaSiguiente(nuevo, seMiden.propios)),
      relato,
    });
    return { solicitud, nuevo, revision, relato };
  }

  private async guardar(operador: Operador, revisado: PrecioRevisado): Promise<void> {
    const { solicitud, nuevo, revision } = revisado;
    const motivo = revision.esRebaja ? solicitud.motivo : null;
    await this.dependencias.precios.agregar({
      ...solicitud,
      id: nuevo.id,
      empresaId: operador.empresaId,
      motivo,
      acuerdoFirmadoEn: revision.esRebaja ? solicitud.acuerdoFirmadoEn : null,
    });
  }

  /** La constancia del precio y, si completó algo de los días, la de cuántos renglones. */
  private async auditar(revisado: PrecioRevisado, renglones: number): Promise<void> {
    const { auditoria } = this.dependencias;
    const { solicitud, nuevo } = revisado;
    const registro = { recurso: RECURSO_DE_PRECIOS, registroId: nuevo.id, motivo: solicitud.motivo };
    const anterior = constancia(revisado, renglones);
    await auditoria.registrar({ ...registro, accion: 'crear', anterior });
    if (renglones > 0) await auditoria.registrar({ ...registro, accion: 'corregir', anterior });
  }
}
