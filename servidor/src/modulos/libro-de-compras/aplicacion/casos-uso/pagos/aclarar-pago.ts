import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { PagoNoAclarable } from '../../../dominio/errores-de-pagos.js';
import type { FormaDeAclarar } from '../../../dominio/pago-de-documento.js';
import type { DatosDelPago } from '../../../dominio/solicitud-de-pago.js';
import type { RepositorioDePagos } from '../../puertos/puertos-de-pagos.js';
import type { AnotadorDePagos, PagoAnotado } from './anotador-de-pagos.js';
import type { EfectivoDelPago } from './efectivo-del-pago.js';
import { exigirMotivo, pagoVigenteBloqueado } from './pago-vigente.js';
import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  pagos: RepositorioDePagos;
  anotador: AnotadorDePagos;
  auditoria: Auditoria;
  efectivo: EfectivoDelPago;
}

export interface PeticionDeAclarar {
  pagoId: string;
  forma: FormaDeAclarar;
  datos: Pick<DatosDelPago, 'movimientoBancarioId' | 'medioDelTercero' | 'observacion'>;
  /** Obligatorio con «Mi contador ya hizo la partida». */
  motivo: string | null;
}

/** Dice con qué se pagó lo que quedó en «No sé todavía», sin tocar la partida original. */
export class AclararPago {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws PagoNoAclarable, FaltaElMotivoDelPago. */
  ejecutar(operador: Operador, peticion: PeticionDeAclarar): Promise<PagoAnotado> {
    const { unidadDeTrabajo, pagos, anotador, auditoria, efectivo } = this.dependencias;
    const porElContador = peticion.forma === 'contador';
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const motivo = porElContador ? exigirMotivo(peticion.motivo) : (peticion.motivo ?? 'Aclarado');
      const original = await pagoVigenteBloqueado(pagos, peticion.pagoId);
      if (original.forma !== 'por_aclarar') throw new PagoNoAclarable();
      if (peticion.forma === 'efectivo') await efectivo.tomarTurno(operador);
      await pagos.anular(original.id, { anuladoPor: operador.usuarioId, motivo });
      const rastro = { recurso: 'libro-de-compras.pagos', registroId: original.id, anterior: original, motivo };
      await auditoria.registrar({ ...rastro, accion: 'corregir' });
      const { monto, retencionNoPracticada, tratoDeLaRetencion, sentido, documentoId } = original;
      const forma = peticion.forma === 'contador' ? 'por_aclarar' : peticion.forma;
      return anotador.anotar(operador, {
        ...{ documentoId, sentido, corrigeAId: original.id },
        datos: { ...peticion.datos, forma, fecha: original.fecha, sinRetener: [], tratoDeLaRetencion: null },
        aclaracion: {
          monto: { monto, retencionNoPracticada, tratoDeLaRetencion },
          porElContador,
          fechaOriginal: original.fecha,
        },
      });
    });
  }
}
