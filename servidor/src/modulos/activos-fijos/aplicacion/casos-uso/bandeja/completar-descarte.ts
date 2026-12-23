import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { causaValida, conceptoDeLaSalida } from '../../../dominio/clasificacion-de-salida.js';
import type { CausaDeDescarte } from '../../../dominio/descarte.js';
import { DescarteNoVigente } from '../../../dominio/errores-de-costo.js';
import { SalidaSinNadaQueCompletar } from '../../../dominio/errores-de-salida.js';
import type { DescarteDto } from '../../dto/bandeja.dto.js';
import type { LineaConReferencia } from '../../puertos/lineas-del-libro.js';
import type { ClasificacionDeDescarte, DescarteDeLinea } from '../../puertos/repositorio-descartes.js';
import type { DependenciasDeBandeja } from './dependencias-de-bandeja.js';
import { lineaParaAuditoria } from './descartar-linea.js';
import { eventoDeConceptoCompletado, eventoDeDescarte } from './eventos-de-salidas.js';
import { exigirConceptoOfrecido, situacionDe } from './situacion-de-salida.js';

export interface CompletarPedido {
  descarteId: string;
  causa?: CausaDeDescarte | null;
  conceptoDeGastoId?: string | null;
}

interface Completado {
  descarte: DescarteDeLinea;
  linea: LineaConReferencia;
  clasificacion: ClasificacionDeDescarte;
}

/** Lo que ya llegó a Contabilidad solo admite ponerle el concepto que le faltaba. */
function exigirAlgoQueCompletar(descarte: DescarteDeLinea, conceptoDeGastoId: string | null): void {
  if (descarte.eventoPublicado && (descarte.conceptoDeGastoId || !conceptoDeGastoId))
    throw new SalidaSinNadaQueCompletar();
}

export class CompletarDescarte {
  constructor(private readonly dependencias: DependenciasDeBandeja) {}

  /**
   * Dice la causa o el concepto que le falta a un descarte; no cambia lo ya puesto. Si su salida nunca llegó a
   * Contabilidad publica `linea_descartada` (con cuándo se descartó de verdad); si ya llegó, `concepto_de_gasto_completado`.
   * @throws DescarteNoVigente si no existe o ya se devolvió.
   * @throws SalidaSinNadaQueCompletar, CausaDeDescarteRequerida, ConceptoDeGastoRequerido o ConceptoDeGastoNoValido.
   */
  ejecutar(operador: Operador, pedido: CompletarPedido): Promise<DescarteDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const { descarte, linea } = await this.leer(pedido.descarteId);
      const clasificacion = await this.clasificar(operador, { descarte, linea }, pedido);
      await this.guardar({ descarte, linea, clasificacion });
      await this.publicar(operador, { descarte, linea, clasificacion });
      return { lineaId: linea.lineaId, avisos: [] };
    });
  }

  private async leer(descarteId: string) {
    const { costos, lineas, descartes } = this.dependencias;
    const encontrado = await descartes.porId(descarteId);
    if (encontrado) await costos.bloquearLineas([encontrado.lineaId]);
    const descarte = encontrado && (await descartes.porId(descarteId));
    const [linea] = descarte ? await lineas.buscar([descarte.lineaId]) : [];
    if (!descarte?.vigente || !linea) throw new DescarteNoVigente('La línea no está descartada.');
    return { descarte, linea };
  }

  private async clasificar(
    operador: Operador,
    { descarte, linea }: Omit<Completado, 'clasificacion'>,
    pedido: CompletarPedido,
  ): Promise<ClasificacionDeDescarte> {
    const situacion = await situacionDe(this.dependencias, operador, linea);
    const causa = descarte.causa ?? causaValida(situacion, pedido.causa ?? null);
    const elegido = descarte.conceptoDeGastoId ?? pedido.conceptoDeGastoId ?? null;
    const conceptoDeGastoId = conceptoDeLaSalida(situacion, { causa, conceptoDeGastoId: elegido });
    exigirAlgoQueCompletar(descarte, conceptoDeGastoId);
    if (conceptoDeGastoId && !descarte.conceptoDeGastoId)
      await exigirConceptoOfrecido(this.dependencias.conceptos, conceptoDeGastoId);
    return { causa, conceptoDeGastoId };
  }

  private async guardar({ descarte, linea, clasificacion }: Completado): Promise<void> {
    const { descartes, auditoria, conceptos } = this.dependencias;
    const nombre = (id: string | null) => (id ? conceptos.nombre(id) : Promise.resolve(null));
    await descartes.completar(descarte.id, clasificacion);
    await auditoria.registrar({
      recurso: 'activos-fijos.bandeja',
      registroId: linea.lineaId,
      accion: 'corregir',
      anterior: {
        ...lineaParaAuditoria(linea),
        causa: descarte.causa,
        conceptoDeGasto: await nombre(descarte.conceptoDeGastoId),
      },
      motivo: descarte.motivo,
    });
  }

  private async publicar(operador: Operador, { descarte, linea, clasificacion }: Completado): Promise<void> {
    const { publicadorEventos, reloj } = this.dependencias;
    const { empresaId } = operador;
    const fecha = await reloj.hoy(operador);
    const salida = { empresaId, fecha, descarteId: descarte.id };
    const evento = descarte.eventoPublicado
      ? eventoDeConceptoCompletado({
          empresaId,
          fecha,
          conceptoDeGastoId: clasificacion.conceptoDeGastoId!,
          salidaId: descarte.id,
          tipo: 'descarte',
          salida: { evento: 'activos-fijos.linea_descartada', llave: 'descarteId', valor: descarte.id },
        })
      : eventoDeDescarte({ ...salida, linea }, clasificacion, descarte.descartadaEn);
    await publicadorEventos.publicar([evento]);
  }
}
