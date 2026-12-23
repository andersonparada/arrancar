import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { FormaDeLaborInactiva, FormaNoLlevaPrecio } from '../../../dominio/errores-de-labor.js';
import type { FormaDeLabor } from '../../../dominio/forma-de-labor.js';
import { revisarPrecioNuevo } from '../../../dominio/reglas-de-precio.js';
import type { PrecioConAvisos, SolicitudDePrecio } from '../../dto/labor.dto.js';
import { laborExistente } from '../labores/dependencias-de-labores.js';
import { avisosDelPrecioNuevo } from './avisos-del-precio-nuevo.js';
import { RECURSO_DE_PRECIOS, type DependenciasDePrecios } from './dependencias-de-precios.js';
import { precioDeReferencia } from './precio-de-referencia.js';

export class AgregarPrecioDeLabor {
  constructor(private readonly dependencias: DependenciasDePrecios) {}

  /**
   * Pone el precio desde una fecha, general o de una finca. La forma queda tomada mientras se revisa: dos cambios a la
   * vez se miden uno contra el otro. Un precio no se corrige: se anula o se abre otra vigencia.
   * @throws RecursoNoEncontrado si la forma o la finca no existen o no se ven.
   * @throws FormaNoLlevaPrecio, FormaDeLaborInactiva, RecursoDuplicado o las reglas de rebaja.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDePrecio): Promise<PrecioConAvisos> {
    const { unidadDeTrabajo, precios } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const forma = await this.formaConPrecio(solicitud.formaDeLaborId);
      await this.exigirLocalidad(solicitud.localidadId);
      const labor = await laborExistente(this.dependencias, forma.instantanea().laborId.valor);
      const { esRebaja, referencia } = await this.revisar(operador, forma, solicitud);
      const id = Identificador.nuevo().valor;
      await precios.agregar({
        ...solicitud,
        id,
        empresaId: operador.empresaId,
        motivo: esRebaja ? solicitud.motivo : null,
        acuerdoFirmadoEn: esRebaja ? solicitud.acuerdoFirmadoEn : null,
      });
      await this.auditar(id, { solicitud, precioAnterior: referencia });
      const avisos = await avisosDelPrecioNuevo(this.dependencias, operador, { labor, forma, solicitud, esRebaja });
      return { precio: await precios.obtener(id), avisos };
    });
  }

  private async formaConPrecio(formaId: string): Promise<FormaDeLabor> {
    const forma = await this.dependencias.labores.bloquearForma(Identificador.desde(formaId));
    if (!forma) throw new RecursoNoEncontrado('La forma de pago');
    const { usaJornalDeLaPersona, activo } = forma.instantanea();
    if (usaJornalDeLaPersona) throw new FormaNoLlevaPrecio();
    if (!activo) throw new FormaDeLaborInactiva();
    return forma;
  }

  private async exigirLocalidad(localidadId: string | null): Promise<void> {
    if (localidadId === null) return;
    const visibles = await this.dependencias.localidades.visibles();
    if (!visibles.some((l) => l.id === localidadId)) throw new RecursoNoEncontrado('La localidad');
  }

  private async revisar(operador: Operador, forma: FormaDeLabor, solicitud: SolicitudDePrecio) {
    const { precios, uso, reloj } = this.dependencias;
    const { formaDeLaborId, localidadId, vigenteDesde } = solicitud;
    const destino = { formaDeLaborId, localidadId, fecha: vigenteDesde };
    const referencia = await precioDeReferencia(this.dependencias, forma, destino);
    const { esRebaja } = revisarPrecioNuevo(solicitud, {
      hoy: await reloj.hoy(operador),
      referencia,
      ultimoDiaConPrecio: await uso.ultimoDiaConPrecio(formaDeLaborId, localidadId),
      mismos: (await precios.vigentes([formaDeLaborId])).filter((p) => p.localidadId === localidadId),
    });
    return { esRebaja, referencia };
  }

  private auditar(id: string, datos: { solicitud: SolicitudDePrecio; precioAnterior: string | null }): Promise<void> {
    const { precio, ...resto } = datos.solicitud;
    return this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_PRECIOS,
      registroId: id,
      accion: 'crear',
      motivo: resto.motivo,
      anterior: { ...resto, precioAnterior: datos.precioAnterior, precioNuevo: precio, renglones: 0 },
    });
  }
}
