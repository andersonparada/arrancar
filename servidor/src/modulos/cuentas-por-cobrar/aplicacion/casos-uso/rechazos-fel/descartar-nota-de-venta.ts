import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RECURSO_DE_NOTAS_DE_VENTA } from '../../apoyo/notas-de-venta/dependencias.js';
import { CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';
import {
  exigirAntesDeDescartar,
  exigirRechazoSinAtender,
  exigirVentaALaVista,
  type DependenciasDeDescartes,
} from '../../apoyo/rechazos-fel/dependencias.js';

export interface DescarteDeNota {
  ventaId: string;
  notaId: string;
  motivo: string;
}

/** «No la voy a repetir»: la nota que el certificador rechazó deja de pedir atención. No movió nada. */
export class DescartarNotaDeVenta extends CasoDeUsoConFuncion<DescarteDeNota, void> {
  readonly requisito = segunLaOperacion('Cierra una nota que nunca llegó a emitirse.');

  constructor(private readonly dependencias: DependenciasDeDescartes) {
    super(dependencias.guardia);
  }

  protected override antesDeAbrir = exigirAntesDeDescartar;

  /** @throws RecursoNoEncontrado, NoHayRechazoQueDescartar */
  protected async correr(operador: Operador, { ventaId, notaId, motivo }: DescarteDeNota): Promise<void> {
    await exigirVentaALaVista(this.dependencias, operador, ventaId);
    const { notas, facturasDeLasNotas, auditoria } = this.dependencias;
    const nota = await notas.porId(notaId);
    if (!nota || nota.ventaId !== ventaId) throw new RecursoNoEncontrado('La nota');
    exigirRechazoSinAtender(await facturasDeLasNotas.deLaNota(operador, notaId));
    await facturasDeLasNotas.cerrar(operador, notaId);
    const { clase, tipoDte, montoCentavos, rechazo } = nota;
    await auditoria.registrar({
      ...{ recurso: RECURSO_DE_NOTAS_DE_VENTA, registroId: notaId, accion: 'cerrar', motivo },
      anterior: { ventaId, clase, tipoDte, montoCentavos, rechazo },
    });
  }
}
