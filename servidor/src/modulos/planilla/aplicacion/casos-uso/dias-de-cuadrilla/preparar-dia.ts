import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { precioQueRige } from '../../../dominio/reglas-de-precio.js';
import type * as dto from '../../dto/dia-de-cuadrilla.dto.js';
import type { CuadrillaDeLaPropuesta } from '../../puertos/puertos-de-dias.js';
import type { DependenciasDeDias } from './dependencias-de-dias.js';
import { vienePresente } from './propuesta-del-dia.js';
import { cuadrillaDelDia } from './revisar-el-dia.js';

const DIA_EN_MILISEGUNDOS = 86_400_000;
const haceDias = (fecha: string, dias: number) =>
  new Date(Date.parse(fecha) - dias * DIA_EN_MILISEGUNDOS).toISOString().slice(0, 10);

export class PrepararDiaDeCuadrilla {
  constructor(private readonly dependencias: DependenciasDeDias) {}

  /**
   * Todo lo que la pantalla necesita en una sola petición: la gente y las labores propuestas, las formas que se pueden
   * elegir, si el día ya está anotado y la última semana. Sin precios ni cantidades.
   * @throws RecursoNoEncontrado, JornadaEnFechaFutura, FechaFueraDeLaCuadrilla…
   */
  ejecutar(operador: Operador, consulta: dto.ConsultaDeLaPantalla): Promise<dto.PantallaDelDiaDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const cuadrilla = await cuadrillaDelDia(this.dependencias, operador, consulta);
      const { localidadId, fecha, cuadrillaId } = consulta;
      const de = { cuadrillaId, localidadId, fecha, grupoDePagoId: cuadrilla.grupoDePagoId };
      const { consultas, propuesta } = this.dependencias;
      const anotado = await consultas.anotado(cuadrillaId, localidadId, fecha);
      return {
        cuadrilla: { id: cuadrillaId, nombre: cuadrilla.nombre },
        localidadId,
        fecha,
        diaId: anotado?.id ?? null,
        hayJornada: await consultas.hayJornada(cuadrillaId, localidadId, fecha),
        ...(await this.personas(de)),
        tarjetas: await propuesta.tarjetas(de),
        formas: await this.formas(consulta),
        semana: await this.semana(de),
      };
    });
  }

  private async personas(de: CuadrillaDeLaPropuesta): Promise<Pick<dto.PantallaDelDiaDto, 'personas' | 'omitidas'>> {
    const { consultas, propuesta } = this.dependencias;
    const propuestas = await propuesta.personas(de);
    const ids = propuestas.map(({ trabajadorId }) => trabajadorId);
    const nombres = await consultas.nombres(ids);
    const condiciones = await consultas.condiciones(ids, de.fecha);
    const registrado = await consultas.registrado(ids, de.fecha);
    const conNombre = propuestas
      .filter(({ trabajadorId }) => nombres.has(trabajadorId))
      .sort((a, b) => nombres.get(a.trabajadorId)!.nombre.localeCompare(nombres.get(b.trabajadorId)!.nombre, 'es'));
    const omitidas = conNombre.filter(({ contratado }) => !contratado);
    return {
      omitidas: omitidas.map(({ trabajadorId }) => nombres.get(trabajadorId)!.nombre),
      personas: conNombre
        .filter(({ contratado }) => contratado)
        .map((persona) => ({
          trabajadorId: persona.trabajadorId,
          ...nombres.get(persona.trabajadorId)!,
          presente: vienePresente(persona),
          prestado: persona.prestado,
          conSueldo: condiciones.get(persona.trabajadorId)?.tipoDePago === 'sueldo',
          yaAnotado: (registrado.get(persona.trabajadorId)?.dias ?? 0) / 10_000,
        })),
    };
  }

  private async formas({ localidadId, fecha }: dto.ConsultaDeLaPantalla): Promise<dto.FormaDeLaPantalla[]> {
    const { propuesta, precios } = this.dependencias;
    const formas = await propuesta.formas();
    const vigentes = await precios.vigentes(formas.map(({ formaDeLaborId }) => formaDeLaborId));
    return formas.map(({ usaJornalDeLaPersona, ...forma }) => {
      const destino = { formaDeLaborId: forma.formaDeLaborId, localidadId, fecha };
      return { ...forma, tienePrecio: usaJornalDeLaPersona || precioQueRige(vigentes, destino) !== null };
    });
  }

  private async semana(de: CuadrillaDeLaPropuesta): Promise<dto.PantallaDelDiaDto['semana']> {
    const anotados = await this.dependencias.propuesta.diasEntre(de, haceDias(de.fecha, 6));
    const porFecha = new Map(anotados.map(({ fecha, diaId }) => [fecha, diaId]));
    return Array.from({ length: 7 }, (_, i) => haceDias(de.fecha, 6 - i)).map((fecha) => ({
      fecha,
      diaId: porFecha.get(fecha) ?? null,
    }));
  }
}
