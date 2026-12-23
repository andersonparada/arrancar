import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Costo, CostoId } from '../../../dominio/costo.js';
import { SalidaSinNadaQueCompletar } from '../../../dominio/errores-de-salida.js';
import type { CostoDto } from '../../dto/costo.dto.js';
import { exigirConceptoOfrecido } from '../bandeja/situacion-de-salida.js';
import { eventoDeConceptoCompletado } from '../bandeja/eventos-de-salidas.js';
import type { DependenciasDeCostos } from './dependencias-de-costos.js';
import { hallazgoDeLaSalida } from './eventos-de-costos.js';

interface Pedido {
  costoId: string;
  conceptoDeGastoId: string;
}

export class CompletarConceptoDeCosto {
  constructor(private readonly dependencias: DependenciasDeCostos) {}

  /**
   * Dice a qué gasto va un costo vigente de un bien de control que no lo tiene y publica
   * `concepto_de_gasto_completado`.
   * @throws RecursoNoEncontrado, SalidaSinNadaQueCompletar o ConceptoDeGastoNoValido.
   */
  ejecutar(operador: Operador, pedido: Pedido): Promise<CostoDto> {
    const { unidadDeTrabajo, consultasDeCostos, conceptos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const costo = await this.costoDeControl(pedido.costoId);
      const anterior = await consultasDeCostos.obtener(pedido.costoId);
      await exigirConceptoOfrecido(conceptos, pedido.conceptoDeGastoId);
      costo.completarConcepto(pedido.conceptoDeGastoId);
      await this.guardar(costo, anterior);
      await this.publicar(operador, costo);
      return consultasDeCostos.obtener(pedido.costoId);
    });
  }

  private async costoDeControl(costoId: string): Promise<Costo> {
    const { costos, repositorio } = this.dependencias;
    const costo = await costos.buscar(Identificador.desde(costoId) as CostoId);
    if (!costo) throw new RecursoNoEncontrado('El costo');
    const [activo] = await repositorio.buscarBloqueando([costo.instantanea().activoId]);
    if (activo?.instantanea().tipoDeRegistro !== 'bien_de_control') throw new SalidaSinNadaQueCompletar();
    return costo;
  }

  private async guardar(costo: Costo, anterior: CostoDto): Promise<void> {
    const { costos, auditoria } = this.dependencias;
    await costos.guardar(costo);
    await auditoria.registrar({
      recurso: 'activos-fijos.costos',
      registroId: costo.id.valor,
      accion: 'corregir',
      anterior,
    });
  }

  private async publicar(operador: Operador, costo: Costo): Promise<void> {
    const { publicadorEventos, reloj, costos } = this.dependencias;
    const { conceptoDeGastoId, costoRaizId } = costo.instantanea();
    const raiz = costoRaizId ? await costos.buscar(Identificador.desde(costoRaizId) as CostoId) : null;
    await publicadorEventos.publicar([
      eventoDeConceptoCompletado({
        empresaId: operador.empresaId,
        fecha: await reloj.hoy(operador),
        conceptoDeGastoId: conceptoDeGastoId!,
        salidaId: costoRaizId ?? costo.id.valor,
        tipo: 'costo',
        salida: hallazgoDeLaSalida(raiz ?? costo),
      }),
    ]);
  }
}
