import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../core/compartido/aplicacion/reloj.js';
import {
  AVISO_LOCALIDAD_SIN_DEPARTAMENTO,
  AVISO_SALARIO_BAJO_EL_MINIMO,
  avisoDePeriodoDeLaCondicion,
  type AvisoDeCondicion,
} from '../dominio/avisos-de-condicion.js';
import { avisosDeInscripcion } from '../dominio/avisos-patronales.js';
import { bajoElMinimo, minimoEnCentavos } from '../dominio/avisos-de-puesto.js';
import type { DatosDeCondicion } from '../dominio/datos-de-condicion.js';
import { ParametroSinVigencia } from '../dominio/errores.js';
import type { Circunscripcion } from '../dominio/salario-minimo.js';
import type { VistaDelTrabajador } from './dto/trabajador.dto.js';
import type { LectorDeCifras } from './lector-de-cifras.js';
import type { ConsultaDeInscripcion, ConsultasDeUbicacion } from './puertos/puertos-de-la-ficha.js';

/**
 * Lo que conviene avisar al guardar una condición (no bloquea nada y no lleva cifras, D8 y §5.10): pago mensual del
 * trabajo manual, salario bajo el mínimo (solo para quien ve montos) y la empresa sin inscribirse en el IGSS.
 */
export class AvisosDeCondicion {
  constructor(
    private readonly dependencias: {
      cifras: Pick<LectorDeCifras, 'salarioMinimo' | 'circunscripcionDe'>;
      reloj: Reloj;
      ubicacion: ConsultasDeUbicacion;
      inscripcion: ConsultaDeInscripcion;
    },
  ) {}

  async de(
    operador: Operador,
    datos: DatosDeCondicion,
    vista: Pick<VistaDelTrabajador, 'verMontos'>,
  ): Promise<AvisoDeCondicion[]> {
    const { ubicacion, inscripcion } = this.dependencias;
    const grupo = await ubicacion.grupo(datos.grupoDePagoId);
    const avisos = [
      avisoDePeriodoDeLaCondicion(datos, grupo?.periodicidad ?? null),
      ...(vista.verMontos ? [await this.avisoDeSalario(operador, datos)] : []),
      ...avisosDeInscripcion(await inscripcion.estado()),
    ];
    return avisos.filter((aviso): aviso is AvisoDeCondicion => aviso !== null);
  }

  /** El mínimo de la actividad y la circunscripción de la localidad; sin departamento o sin cifra cargada no se adivina. */
  private async avisoDeSalario(operador: Operador, datos: DatosDeCondicion): Promise<AvisoDeCondicion | null> {
    if (datos.salarioBase === null) return null;
    const { ubicacion, reloj } = this.dependencias;
    const departamento = (await ubicacion.localidad(datos.localidadId))?.departamentoCodigo ?? null;
    if (departamento === null) return AVISO_LOCALIDAD_SIN_DEPARTAMENTO;
    const hoy = await reloj.hoy(operador);
    const circunscripcion = await this.dependencias.cifras.circunscripcionDe(departamento, hoy);
    if (circunscripcion === null) return null;
    return (await this.bajoElMinimo(datos, { circunscripcion: circunscripcion.circunscripcion, hoy }))
      ? AVISO_SALARIO_BAJO_EL_MINIMO
      : null;
  }

  private async bajoElMinimo(
    datos: DatosDeCondicion,
    { circunscripcion, hoy }: { circunscripcion: Circunscripcion; hoy: string },
  ): Promise<boolean> {
    try {
      const { diario, mensual } = await this.dependencias.cifras.salarioMinimo(datos.actividad, circunscripcion, hoy);
      return bajoElMinimo(datos, minimoEnCentavos(diario, mensual));
    } catch (error) {
      if (error instanceof ParametroSinVigencia) return false;
      throw error;
    }
  }
}
