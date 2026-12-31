import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type {
  AvisoParaLaDeclaracion,
  CifrasParaLaDeclaracion,
} from '../../../../core/contratos/cifras-para-la-declaracion.contratos.js';
import type { RepositorioDeAceptacion } from '../../puertos/repositorio-de-aceptacion.js';

const avisoDe = (
  cantidad: number,
  codigo: AvisoParaLaDeclaracion['codigo'],
  mensaje: string,
): AvisoParaLaDeclaracion[] => (cantidad > 0 ? [{ codigo, mensaje: `${cantidad} ${mensaje}`, cantidad }] : []);

/**
 * Lo que la SAT no ha confirmado o rechazó del mes, para avisar antes de declarar. Sin nada pendiente no responde:
 * quien no factura con certificador no nota nada.
 */
export class ResponderPendientesDeLaSat {
  constructor(
    private readonly dependencias: { unidadDeTrabajo: UnidadDeTrabajo; aceptacion: RepositorioDeAceptacion },
  ) {}

  async ejecutar(operador: Operador, { periodo }: { periodo: string }): Promise<CifrasParaLaDeclaracion | null> {
    const { unidadDeTrabajo, aceptacion } = this.dependencias;
    const { sinConfirmar, rechazadas, notasEnTramite, notasSinDecidir } = await unidadDeTrabajo.ejecutar(operador, () =>
      aceptacion.pendientesDelMes(periodo.slice(0, 7)),
    );
    const avisos = [
      ...avisoDe(sinConfirmar, 'facturas_sin_confirmar', 'documento(s) del mes que la SAT todavía no confirma.'),
      ...avisoDe(rechazadas, 'facturas_rechazadas', 'factura(s) del mes que la SAT rechazó y no se han sustituido.'),
      ...avisoDe(
        notasEnTramite,
        'notas_en_tramite',
        'nota(s) del mes pedida(s) al certificador que todavía no terminan.',
      ),
      ...avisoDe(
        notasSinDecidir,
        'notas_rechazadas_sin_decidir',
        'nota(s) del mes que la SAT rechazó y nadie ha decidido.',
      ),
    ];
    return avisos.length ? { modulo: 'facturacion-fel', clave: 'aceptacion', cifras: [], avisos } : null;
  }
}
