import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AceptacionResuelta } from '../../../../core/contratos/facturacion-fel-aceptacion.contratos.js';
import { esDeDebito } from '../../../dominio/nota-rechazada-por-la-sat.js';
import {
  origenDelRecurso,
  RECURSOS_DE_LAS_NOTAS,
  type DependenciasDeNotasRechazadas,
} from '../../apoyo/notas-rechazadas/dependencias.js';
import { CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';

const MOTIVO = 'La SAT rechazó la nota: deja de rebajar el IVA.';

/**
 * La SAT rechazó una nota ya registrada: queda anotada para que alguien decida y, si es de crédito y su mes no está
 * declarado, deja de rebajar el IVA ahora mismo. Lo del cliente y la mercadería no cambian.
 */
export class AnotarRechazoDeNota extends CasoDeUsoConFuncion<AceptacionResuelta, void> {
  readonly requisito = segunLaOperacion('Anota el rechazo de la SAT sobre una nota ya registrada.');

  constructor(private readonly dependencias: DependenciasDeNotasRechazadas) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador, aviso: AceptacionResuelta): Promise<void> {
    const origen = origenDelRecurso(aviso.recurso);
    if (!origen || aviso.aceptacion !== 'rechazada') return;
    const { lecturas, certificaciones, rechazadas, auditoria } = this.dependencias;
    const nota = await lecturas.certificacionDe(aviso.solicitudId);
    if (!nota) return;
    await certificaciones.rechazarPorLaSat(aviso.solicitudId);
    const id = await rechazadas.crear({
      ...{ empresaId: operador.empresaId, origen, origenId: aviso.documentoId, tipoDte: nota.tipoDte },
      ...{ solicitudId: aviso.solicitudId, certificacionId: nota.id, documentoDeLibroId: nota.documentoDeLibroId },
    });
    if (!id) return;
    if (!esDeDebito(nota.tipoDte)) await this.dejarDeRebajar(operador, id, nota.documentoDeLibroId);
    await auditoria.registrar({
      ...{ recurso: RECURSOS_DE_LAS_NOTAS[origen], registroId: aviso.documentoId, accion: 'corregir' },
      ...{ motivo: 'La SAT rechazó la nota.', anterior: nota },
    });
  }

  private async dejarDeRebajar(operador: Operador, id: string, documentoId: string): Promise<void> {
    const { ordenes, rechazadas, ahora } = this.dependencias;
    const { hecho, avisos } = await ordenes.dejarSinEfecto(operador, { documentoId, motivo: MOTIVO });
    // Nadie mira este aviso de la SAT: lo que quede por revisar se guarda para quien decida.
    if (hecho) await rechazadas.anotar(id, { sinRebajarEn: ahora(), avisos });
  }
}
