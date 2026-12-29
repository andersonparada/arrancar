import { createHash } from 'node:crypto';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Dibujo, DIBUJOS_POR_PARCELA } from '../../../dominio/dibujo/dibujo.js';
import {
  DibujoConFechaFutura,
  DibujoRepetidoConOtroContenido,
  ParcelaConDemasiadosDibujos,
} from '../../../dominio/dibujo/errores-de-dibujo.js';
import type { Parcela } from '../../../dominio/parcela.js';
import type { DibujosDeParcelaDto, SolicitudDeDibujo } from '../../dto/dibujo.dto.js';
import { parcelaExistente, type DependenciasDeParcelas } from '../parcelas/dependencias-de-parcelas.js';
import { dibujosDeParcela } from './dibujos-de-parcela.js';

interface Envio {
  parcelaId: string;
  solicitud: SolicitudDeDibujo;
}

const huellaDelEnvio = ({ parcelaId, solicitud }: Envio): string => {
  const { claveDeIdempotencia, ...contenido } = solicitud;
  return createHash('sha256')
    .update(JSON.stringify([parcelaId, contenido]))
    .digest('hex');
};

export class RegistrarDibujo {
  constructor(private readonly dependencias: DependenciasDeParcelas) {}

  /**
   * Guarda la forma sin tocar ninguna superficie. Repetir el envío con la misma clave devuelve lo ya guardado.
   * @throws RecursoNoEncontrado si la parcela no existe o el operador no la ve.
   * @throws DibujoRepetidoConOtroContenido, ParcelaConDemasiadosDibujos, DibujoConFechaFutura o un error de la forma.
   */
  ejecutar(operador: Operador, envio: Envio): Promise<DibujosDeParcelaDto> {
    const { unidadDeTrabajo, repositorio } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      // La parcela queda bloqueada: dos envíos a la vez se atienden uno después del otro.
      const parcela = await parcelaExistente(repositorio, envio.parcelaId);
      await this.guardarSiEsNuevo(operador, parcela, envio);
      return dibujosDeParcela(this.dependencias, operador, envio.parcelaId);
    });
  }

  private async exigirQueQuepa(operador: Operador, { parcelaId, solicitud }: Envio): Promise<void> {
    const { dibujos, reloj } = this.dependencias;
    if ((await dibujos.contar(parcelaId)) >= DIBUJOS_POR_PARCELA) {
      throw new ParcelaConDemasiadosDibujos(DIBUJOS_POR_PARCELA);
    }
    if (solicitud.hechoEl > (await reloj.hoy(operador))) throw new DibujoConFechaFutura();
  }

  private async guardarSiEsNuevo(operador: Operador, parcela: Parcela, envio: Envio): Promise<void> {
    const { dibujos } = this.dependencias;
    const { solicitud } = envio;
    const hash = huellaDelEnvio(envio);
    const previo = await dibujos.buscarPorClave(solicitud.claveDeIdempotencia);
    if (previo) {
      if (previo.instantanea().hashDelContenido !== hash) throw new DibujoRepetidoConOtroContenido();
      return;
    }
    await this.exigirQueQuepa(operador, envio);
    const enElPlano = !(await dibujos.hayEnElPlano(envio.parcelaId));
    const contexto = {
      empresaId: Identificador.desde<'Empresa'>(operador.empresaId),
      parcelaId: envio.parcelaId,
      localidadId: parcela.instantanea().localidadId,
      claveDeIdempotencia: solicitud.claveDeIdempotencia,
      hashDelContenido: hash,
      enElPlano,
    };
    await dibujos.agregar(Dibujo.registrar(contexto, solicitud));
  }
}
