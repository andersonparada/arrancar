import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { avisosDeAlcance, type AvisoDeLabor } from '../../../dominio/avisos-de-precio.js';
import { FormaDeLaborInactiva, FormaNoLlevaPrecio } from '../../../dominio/errores-de-labor.js';
import type { FormaDeLabor } from '../../../dominio/forma-de-labor.js';
import type { PrecioVigente } from '../../../dominio/reglas-de-precio.js';
import type { RelatoDePrecios } from '../../../dominio/relato-de-precios.js';
import { revisarPrecioNuevo, type RevisionDelPrecio } from '../../../dominio/revision-de-precio.js';
import type { PrecioConAvisos, SolicitudDePrecio, VistaDeLabores } from '../../dto/labor.dto.js';
import { avisosDelPrecioNuevo } from './avisos-del-precio-nuevo.js';
import { bloquearFormaDePrecio } from './bloquear-forma-de-precio.js';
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
function constancia({ solicitud, revision }: PrecioRevisado) {
  const { precio, ...resto } = solicitud;
  const { referencia, generalesQueNoLeAplican } = revision;
  return {
    ...resto,
    precioAnterior: referencia?.precio ?? null,
    precioAnteriorDesde: referencia?.vigenteDesde ?? null,
    precioAnteriorEsGeneral: referencia ? referencia.localidadId === null : null,
    generalesQueNoLeAplican: generalesQueNoLeAplican.map((g) => ({ precio: g.precio, vigenteDesde: g.vigenteDesde })),
    precioNuevo: precio,
    renglones: 0,
  };
}

export class AgregarPrecioDeLabor {
  constructor(private readonly dependencias: DependenciasDePrecios) {}

  /**
   * Pone el precio desde una fecha, general o de una finca. La labor y la forma quedan tomadas mientras se revisa: dos
   * cambios a la vez se miden uno contra el otro. Un precio no se corrige: se anula o se abre otra vigencia.
   * @throws RecursoNoEncontrado si la forma o la finca no existen o no se ven.
   * @throws FormaNoLlevaPrecio, FormaDeLaborInactiva, RecursoDuplicado o las reglas de rebaja.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDePrecio, vista: VistaDeLabores): Promise<PrecioConAvisos> {
    const { unidadDeTrabajo, precios } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { labor, forma } = await bloquearFormaDePrecio(this.dependencias, solicitud.formaDeLaborId);
      exigirConPrecio(forma);
      await exigirLocalidadVisible(this.dependencias, solicitud.localidadId, 'La localidad');
      const revisado = await this.revisar(operador, forma, { solicitud, vista });
      await this.guardar(operador, revisado);
      const { esRebaja } = revisado.revision;
      const puesto = { labor, forma, solicitud, esRebaja };
      const avisos: AvisoDeLabor[] = [
        ...(await avisosDelPrecioNuevo(this.dependencias, operador, puesto)),
        ...avisosDeAlcance(revisado.relato, { nuevo: revisado.nuevo, ...revisado.revision }),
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
    const revision = revisarPrecioNuevo(nuevo, {
      ...(await preciosQueSeMiden(this.dependencias, forma, await reloj.hoy(operador))),
      ultimoDiaConPrecio: await uso.ultimoDiaConPrecio(nuevo.formaDeLaborId, nuevo.localidadId),
      relato,
    });
    return { solicitud, nuevo, revision, relato };
  }

  private async guardar(operador: Operador, revisado: PrecioRevisado): Promise<void> {
    const { precios, auditoria } = this.dependencias;
    const { solicitud, nuevo, revision } = revisado;
    const motivo = revision.esRebaja ? solicitud.motivo : null;
    await precios.agregar({
      ...solicitud,
      id: nuevo.id,
      empresaId: operador.empresaId,
      motivo,
      acuerdoFirmadoEn: revision.esRebaja ? solicitud.acuerdoFirmadoEn : null,
    });
    await auditoria.registrar({
      recurso: RECURSO_DE_PRECIOS,
      registroId: nuevo.id,
      accion: 'crear',
      motivo: solicitud.motivo,
      anterior: constancia(revisado),
    });
  }
}
