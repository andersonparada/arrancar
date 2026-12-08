import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  ChequeraInvalida,
  type Chequera,
  type FormatoDeLaChequera,
  type PropiedadesDeChequera,
} from '../../../dominio/chequera.js';
import type { ChequeraConAvisoDeAjusteDto } from '../../dto/chequera.dto.js';
import {
  claveDeLaBaseActual,
  destinoDelFormato,
  type DestinoDelFormato,
} from '../../formatos-de-cheque/destino-del-formato.js';
import { AjustesNoCabenEnElFormato } from '../../formatos-de-cheque/errores-de-adopcion.js';
import { revisarAjusteFino } from '../../formatos-de-cheque/revisar-ajuste-fino.js';
import { elAjusteCabe } from '../../formatos-de-cheque/revisor-de-ajustes-finos.js';
import { chequeraExistente } from './dependencias-de-chequeras.js';
import type { DependenciasDelFormatoDeLaChequera } from './dependencias-del-formato-de-la-chequera.js';

interface AsignacionDeFormato extends FormatoDeLaChequera {
  chequeraId: string;
  /** El ajuste fino completo (solo posiciones); `{}` lo quita; sin él, el que tenía se conserva si sigue cabiendo. */
  ajuste?: Record<string, unknown>;
}

interface CambioDeFormato {
  chequera: Chequera;
  destino: DestinoDelFormato;
  ajuste: Record<string, unknown> | undefined;
}

/**
 * Elige cómo se imprimen los cheques de una chequera (un formato de la cuenta, una base directa o ninguno) y, si se pide,
 * su ajuste fino. Cambiar a otra base vacía el ajuste (se calculó contra otro papel) y lo dice; vaciar o quitar el ajuste
 * se audita porque borra un dato que costó calibrar.
 */
export class AsignarFormatoALaChequera {
  constructor(private readonly dependencias: DependenciasDelFormatoDeLaChequera) {}

  /**
   * @throws RecursoNoEncontrado si la chequera, el formato o la base no existen o no son de la empresa o de la cuenta.
   * @throws FormatoDeChequeInactivo si el formato está inactivo; PlantillaNoDisponible si soporte retiró la base.
   * @throws ChequeraInvalida si pide un formato y una plantilla; ChequeraDeAperturaSinFormato si es de la carga inicial.
   * @throws FormatoDeChequeInvalido o CampoFueraDelPapel si el ajuste no sirve; AjustesNoCabenEnElFormato si el que tenía ya no cabe.
   */
  ejecutar(
    operador: Operador,
    { chequeraId, ajuste, ...formato }: AsignacionDeFormato,
  ): Promise<ChequeraConAvisoDeAjusteDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const chequera = await chequeraExistente(repositorio, chequeraId);
      const antes = chequera.instantanea();
      const destino = await this.destinoDe(antes, formato);
      const vaciado = await this.cambiarFormato({ chequera, formato, destino });
      this.aplicarAjuste({ chequera, destino, ajuste });
      await repositorio.guardar(chequera);
      const quitado = vaciado || (ajuste !== undefined && Object.keys(ajuste).length === 0);
      if (quitado) await this.auditarQuitado(antes, vaciado);
      return { ...(await consultas.obtener(chequeraId)), ajusteFinoVaciado: vaciado };
    });
  }

  private destinoDe(actual: PropiedadesDeChequera, pedido: FormatoDeLaChequera): Promise<DestinoDelFormato> {
    const { plantillas, repositorioDeFormatos } = this.dependencias;
    return destinoDelFormato({ plantillas, formatos: repositorioDeFormatos }, { actual, pedido });
  }

  /** Asigna el formato; si cambia de base, el ajuste fino se vacía (se calculó contra otro papel). */
  private async cambiarFormato(cambio: Omit<CambioDeFormato, 'ajuste'> & { formato: FormatoDeLaChequera }) {
    const { chequera, formato, destino } = cambio;
    const claveAntes = await claveDeLaBaseActual(this.dependencias.repositorioDeFormatos, chequera.instantanea());
    chequera.asignarFormato(formato, destino.versionDePlantilla);
    const vaciado = chequera.tieneAjusteFino && claveAntes !== destino.clave;
    if (vaciado) chequera.vaciarAjusteFino();
    return vaciado;
  }

  /** Borrar un ajuste que costó calibrar deja rastro, con el ajuste y la prueba que tenía. */
  private async auditarQuitado(antes: PropiedadesDeChequera, vaciado: boolean): Promise<void> {
    if (Object.keys(antes.ajusteDeFormato).length === 0) return;
    const { serie, desde, hasta, ajusteDeFormato, huellaProbada, probadoPor, probadoEn } = antes;
    await this.dependencias.auditoria.registrar({
      recurso: 'bancos.chequeras',
      registroId: antes.id.valor,
      accion: 'quitar',
      anterior: { serie, desde, hasta, ajusteDeFormato, huellaProbada, probadoPor, probadoEn },
      motivo: vaciado
        ? 'Cambió la base del formato: el ajuste fino se calculó contra otro papel.'
        : 'Quitó todo el ajuste fino.',
    });
  }

  private aplicarAjuste({ chequera, destino, ajuste }: CambioDeFormato): void {
    const capas = destino.version && { base: destino.version.formato, ajustesDeCuenta: destino.ajustesDeLaCuenta };
    if (ajuste === undefined) {
      const actual = chequera.instantanea().ajusteDeFormato;
      if (capas && !elAjusteCabe(capas, actual)) {
        throw new AjustesNoCabenEnElFormato({ deLaEmpresa: [chequera.descripcion], deOtrasEmpresas: 0 });
      }
      return;
    }
    if (!capas) {
      if (Object.keys(ajuste).length > 0) throw new ChequeraInvalida('Elija un formato antes de ajustarlo.');
      return;
    }
    chequera.ajustarFormato(revisarAjusteFino(capas, ajuste));
  }
}
